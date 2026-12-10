#!/usr/bin/env bash
# Cài PostgreSQL + tạo DB CoffeePOS trên VPS Ubuntu/Debian. Chạy bằng root, chạy lại nhiều lần vẫn an toàn.
#   bash /tmp/coffeepos-db/setup-vps.sh
# PostgreSQL chỉ lắng nghe 127.0.0.1 — kết nối từ máy dev qua SSH tunnel, KHÔNG mở cổng 5432 ra Internet.
set -euo pipefail

DB_NAME="coffeepos"
DB_USER="coffeepos_app"
HERE="$(cd "$(dirname "$0")" && pwd)"
CRED_FILE="/root/coffeepos-db.env"

command -v apt-get >/dev/null || { echo "Script này chỉ hỗ trợ Ubuntu/Debian (apt)."; exit 1; }

echo "==> Cài PostgreSQL"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y postgresql postgresql-contrib openssl
systemctl enable --now postgresql

# Mật khẩu: giữ mật khẩu cũ nếu đã chạy trước đó, nếu chưa thì sinh ngẫu nhiên.
if [ -f "$CRED_FILE" ]; then
  # shellcheck disable=SC1090
  . "$CRED_FILE"
else
  DB_PASS="$(openssl rand -base64 32 | tr -dc 'A-Za-z0-9' | cut -c1-28)"
fi

echo "==> Tạo role $DB_USER và database $DB_NAME"
sudo -u postgres psql -v ON_ERROR_STOP=1 -v u="$DB_USER" -v p="$DB_PASS" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'u', :'p')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'u') \gexec
SELECT format('ALTER ROLE %I PASSWORD %L', :'u', :'p') \gexec
SQL

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
  sudo -u postgres createdb -O "$DB_USER" -E UTF8 -T template0 "$DB_NAME"
fi

export PGPASSWORD="$DB_PASS"
PSQL=(psql -v ON_ERROR_STOP=1 -h 127.0.0.1 -U "$DB_USER" -d "$DB_NAME")

if [ "$("${PSQL[@]}" -tAc "SELECT to_regclass('public.orders') IS NOT NULL")" = "t" ]; then
  echo "==> Schema đã tồn tại, bỏ qua schema.sql và seed.sql"
else
  echo "==> Tạo schema + dữ liệu mẫu"
  "${PSQL[@]}" -f "$HERE/schema.sql"
  "${PSQL[@]}" -f "$HERE/seed.sql"
fi

umask 077
cat > "$CRED_FILE" <<EOF
DB_NAME=$DB_NAME
DB_USER=$DB_USER
DB_PASS=$DB_PASS
EOF

echo
echo "==> Kiểm tra"
"${PSQL[@]}" -c "SELECT version();" -c "SELECT c.name AS danh_muc, count(p.*) AS so_mon FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.name ORDER BY 1;"
echo "listen_addresses = $(sudo -u postgres psql -tAc 'SHOW listen_addresses')"
echo
echo "XONG. Thông tin đăng nhập DB lưu tại $CRED_FILE (chmod 600):"
echo "  host=127.0.0.1 port=5432 db=$DB_NAME user=$DB_USER password=$DB_PASS"
