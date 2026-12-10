#!/usr/bin/env bash
# Chuẩn bị VPS (Ubuntu/Debian) để GitHub Actions deploy CoffeePOS. Chạy bằng root, chạy lại nhiều lần vẫn an toàn:
#   DEPLOY_PUBKEY="ssh-ed25519 AAAA... github-actions" SERVER_NAME=_ LISTEN_PORT=80 bash setup-server.sh
# Yêu cầu: PostgreSQL + /root/coffeepos-db.env đã có (từ db/setup-vps.sh).
set -euo pipefail

NODE_MAJOR=24
SERVER_NAME="${SERVER_NAME:-_}"          # domain nếu có, "_" = nhận mọi host (truy cập bằng IP)
LISTEN_PORT="${LISTEN_PORT:-80}"         # đổi nếu cổng 80 đã có app khác dùng
COOKIE_SECURE="${COOKIE_SECURE:-false}"  # đổi thành true sau khi bật HTTPS
APP_DIR=/opt/coffeepos
CONF_DIR=/etc/coffeepos
DB_ENV=/root/coffeepos-db.env

[[ $EUID -eq 0 ]] || { echo "Chạy bằng root" >&2; exit 1; }
[[ -n "${DEPLOY_PUBKEY:-}" ]] || { echo "Thiếu DEPLOY_PUBKEY (public key của GitHub Actions)" >&2; exit 1; }
[[ -f "$DB_ENV" ]] || { echo "Không thấy $DB_ENV — chạy db/setup-vps.sh trước" >&2; exit 1; }

echo "==> Gói hệ thống: Node.js $NODE_MAJOR, nginx"
if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" != "$NODE_MAJOR" ]]; then
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
  apt-get update -qq
  apt-get install -y -qq nodejs
fi
if ! command -v nginx >/dev/null; then
  # Không cho nginx tự khởi động lúc cài: site mặc định nghe cổng 80, có thể đang bị app khác chiếm làm apt báo lỗi.
  printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d && chmod +x /usr/sbin/policy-rc.d
  trap 'rm -f /usr/sbin/policy-rc.d' EXIT
  apt-get update -qq
  apt-get install -y -qq nginx
  rm -f /usr/sbin/policy-rc.d
fi
node -v

echo "==> User: coffeepos (chạy app), deploy (GitHub Actions)"
id coffeepos >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin coffeepos
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG coffeepos deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
AUTH=/home/deploy/.ssh/authorized_keys
touch "$AUTH"
grep -qxF "$DEPLOY_PUBKEY" "$AUTH" || echo "$DEPLOY_PUBKEY" >> "$AUTH"
chown deploy:deploy "$AUTH" && chmod 600 "$AUTH"

echo "==> Thư mục ứng dụng"
install -d -m 755 -o deploy -g coffeepos "$APP_DIR" "$APP_DIR/releases"

echo "==> Biến môi trường API ($CONF_DIR/api.env)"
install -d -m 750 -o root -g deploy "$CONF_DIR"
# shellcheck disable=SC1090
. "$DB_ENV"
JWT_SECRET="$(grep -s '^JWT_SECRET=' "$CONF_DIR/api.env" | cut -d= -f2- || true)"
[[ -n "$JWT_SECRET" ]] || JWT_SECRET="$(openssl rand -hex 32)"   # giữ nguyên khi chạy lại để không đá mọi phiên
# Mật khẩu có thể chứa ký tự đặc biệt: mã hoá cho URL và bỏ cả ! ' ( ) * để file vừa đọc được bằng systemd vừa source được bằng bash.
DB_PASS_ENC="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]).replace(/[!'"'"'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()))' "$DB_PASS")"
umask 027
cat > "$CONF_DIR/api.env" <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=4100
DATABASE_URL=postgresql://${DB_USER:-coffeepos_app}:${DB_PASS_ENC}@127.0.0.1:5432/${DB_NAME:-coffeepos}
JWT_SECRET=$JWT_SECRET
COOKIE_SECURE=$COOKIE_SECURE
EOF
umask 022
chown root:deploy "$CONF_DIR/api.env" && chmod 640 "$CONF_DIR/api.env"

echo "==> systemd services"
cat > /etc/systemd/system/coffeepos-api.service <<'EOF'
[Unit]
Description=CoffeePOS API (Express)
After=network.target postgresql.service

[Service]
User=coffeepos
Group=coffeepos
WorkingDirectory=/opt/coffeepos/current/server
EnvironmentFile=/etc/coffeepos/api.env
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/coffeepos-web.service <<'EOF'
[Unit]
Description=CoffeePOS Web (Next.js standalone)
After=network.target coffeepos-api.service

[Service]
User=coffeepos
Group=coffeepos
WorkingDirectory=/opt/coffeepos/current/web
Environment=NODE_ENV=production
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3100
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable coffeepos-api coffeepos-web >/dev/null

echo "==> sudo cho deploy: chỉ được restart 2 service này"
cat > /etc/sudoers.d/coffeepos-deploy <<'EOF'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart coffeepos-api, /usr/bin/systemctl restart coffeepos-web
EOF
chmod 440 /etc/sudoers.d/coffeepos-deploy
visudo -cf /etc/sudoers.d/coffeepos-deploy

echo "==> nginx (cổng $LISTEN_PORT → web 127.0.0.1:3100)"
cat > /etc/nginx/sites-available/coffeepos <<EOF
server {
    listen $LISTEN_PORT;
    listen [::]:$LISTEN_PORT;
    server_name $SERVER_NAME;
    client_max_body_size 1m;
    server_tokens off;

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF
ln -sfn /etc/nginx/sites-available/coffeepos /etc/nginx/sites-enabled/coffeepos
# Trang mặc định của Ubuntu nghe cổng 80 → tắt để không tranh cổng với app khác.
[[ -L /etc/nginx/sites-enabled/default ]] && rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx >/dev/null
systemctl reload nginx 2>/dev/null || systemctl restart nginx

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  echo "==> ufw: mở cổng $LISTEN_PORT"
  ufw allow "$LISTEN_PORT/tcp" >/dev/null
fi

echo
echo "Xong. Lần deploy đầu tiên từ GitHub Actions sẽ tạo $APP_DIR/current và khởi động service."
echo "Sau khi có domain + HTTPS: chạy lại với SERVER_NAME=<domain> COOKIE_SECURE=true."
