# CI/CD với GitHub Actions

Workflow: [.github/workflows/ci-cd.yml](../.github/workflows/ci-cd.yml)

| Sự kiện | Việc chạy |
|---|---|
| Pull request | Server: `typecheck`, `test`, `build` · Web: `lint`, `typecheck`, `build` (standalone) |
| Push vào `main` / chạy tay (*Run workflow*) | Như trên, rồi **deploy** lên VPS |

## Kiến trúc trên VPS

```
Internet :8080 ─► nginx ─► 127.0.0.1:3100  coffeepos-web (Next.js standalone)
                                 │  /api/* (rewrite)
                                 ▼
                         127.0.0.1:4100  coffeepos-api (Express) ─► PostgreSQL 127.0.0.1:5432
```

- VPS hiện tại: cổng 80 đã có app khác (Docker `caulong-web`) nên CoffeePOS dùng **cổng 8080** → http://160.30.44.17:8080.
- Mã chạy ở `/opt/coffeepos/releases/<commit-sha>`, `/opt/coffeepos/current` là symlink tới bản đang chạy; giữ 5 bản gần nhất.
- Service chạy bằng user hệ thống `coffeepos` (không có shell). GitHub Actions SSH vào bằng user `deploy`, chỉ được `sudo systemctl restart coffeepos-api|coffeepos-web`.
- Biến môi trường API: `/etc/coffeepos/api.env` (root:deploy, 640) — tạo trên VPS, **không** nằm trong repo hay GitHub.
- Migration: mọi file `db/migrations/*.sql` chạy mỗi lần deploy, nên phải viết idempotent (`IF NOT EXISTS`…).

## Các bước deploy (deploy/remote-deploy.sh)

1. Giải nén bản build vào `releases/<sha>`, `npm ci --omit=dev` cho server.
2. Chạy migration.
3. Đổi symlink `current`, restart 2 service.
4. Kiểm tra `/api/health` và `/login` trong 60 giây; lỗi thì **tự quay về bản trước** và job báo đỏ.

## Thiết lập lần đầu

### 1. Tạo SSH key riêng cho GitHub Actions (trên máy cá nhân)

```bash
ssh-keygen -t ed25519 -N "" -C "github-actions-coffeepos" -f ~/.ssh/coffeepos_deploy
```

### 2. Chuẩn bị VPS (root, chạy 1 lần; chạy lại vẫn an toàn)

```bash
scp -i ~/.ssh/coffeepos_vps deploy/setup-server.sh root@<VPS_IP>:/root/
ssh -i ~/.ssh/coffeepos_vps root@<VPS_IP> \
  "DEPLOY_PUBKEY='$(cat ~/.ssh/coffeepos_deploy.pub)' SERVER_NAME=_ LISTEN_PORT=8080 bash /root/setup-server.sh"
```

Script cài Node.js 24 + nginx, tạo user `coffeepos`/`deploy`, `/etc/coffeepos/api.env` (lấy mật khẩu DB từ `/root/coffeepos-db.env`, sinh `JWT_SECRET`), systemd unit, sudoers, site nginx ở cổng `LISTEN_PORT` (mặc định 80) và mở cổng đó trên ufw nếu ufw đang bật.

### 3. Khai báo trên GitHub

*Settings → Environments → New environment* tên **`production`** (có thể bật *Required reviewers* để duyệt tay trước khi deploy), rồi thêm:

| Loại | Tên | Giá trị |
|---|---|---|
| Secret | `VPS_HOST` | IP hoặc domain của VPS |
| Secret | `VPS_USER` | `deploy` |
| Secret | `VPS_SSH_KEY` | Nội dung file `~/.ssh/coffeepos_deploy` (private key) |
| Secret | `VPS_KNOWN_HOSTS` | Dòng `<VPS_IP> <loại-key> <key>` lấy từ `/etc/ssh/ssh_host_*_key.pub` trên VPS (VPS này chỉ có RSA; `ssh-keyscan` bị chặn). Đối chiếu fingerprint với known_hosts máy cá nhân |
| Variable | `APP_URL` | `http://<VPS_IP>:8080` (link hiện ở trang Actions) |

Hoặc bằng `gh`:

```bash
gh secret set VPS_HOST --env production --body "<VPS_IP>"
gh secret set VPS_USER --env production --body "deploy"
gh secret set VPS_SSH_KEY --env production < ~/.ssh/coffeepos_deploy
ssh -i ~/.ssh/coffeepos_vps root@<VPS_IP> 'cat /etc/ssh/ssh_host_rsa_key.pub' \
  | awk '{print "<VPS_IP> "$1" "$2}' | gh secret set VPS_KNOWN_HOSTS --env production
gh variable set APP_URL --env production --body "http://<VPS_IP>:8080"
```

### 4. Deploy

Merge vào `main`, hoặc *Actions → CI/CD → Run workflow* trên nhánh `main`.

## HTTPS

Cookie đăng nhập đang để `COOKIE_SECURE=false` vì truy cập bằng HTTP. Khi có domain:

```bash
apt-get install -y certbot python3-certbot-nginx
SERVER_NAME=pos.example.com LISTEN_PORT=8080 COOKIE_SECURE=true DEPLOY_PUBKEY='...' bash /root/setup-server.sh
certbot --nginx -d pos.example.com
systemctl restart coffeepos-api
```

## Vận hành

```bash
journalctl -u coffeepos-api -f          # log API
journalctl -u coffeepos-web -f          # log web
ls -lt /opt/coffeepos/releases          # các bản đã deploy
```

Quay về bản cũ bằng tay (user `deploy`):

```bash
ln -sfn /opt/coffeepos/releases/<sha> /opt/coffeepos/current.tmp && mv -Tf /opt/coffeepos/current.tmp /opt/coffeepos/current
sudo /usr/bin/systemctl restart coffeepos-api && sudo /usr/bin/systemctl restart coffeepos-web
```

Lưu ý: migration không tự đảo ngược khi quay về bản cũ.
