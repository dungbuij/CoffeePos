#!/usr/bin/env bash
# Chạy trên VPS dưới user "deploy" (GitHub Actions gọi qua SSH):
#   bash /tmp/remote-deploy.sh <release-id> <tarball>
# Giải nén release mới → cài dependency server → chạy migration → đổi symlink "current"
# → restart service → kiểm tra sức khoẻ; hỏng thì quay về bản trước.
set -euo pipefail

RELEASE_ID="${1:?thiếu release id}"
TARBALL="${2:?thiếu đường dẫn tarball}"
APP_DIR=/opt/coffeepos
RELEASES="$APP_DIR/releases"
CURRENT="$APP_DIR/current"
ENV_FILE=/etc/coffeepos/api.env
KEEP=5

log() { printf '[deploy %s] %s\n' "$(date +%H:%M:%S)" "$*"; }

[[ "$RELEASE_ID" =~ ^[0-9a-f]{7,40}$ ]] || { echo "release id không hợp lệ: $RELEASE_ID" >&2; exit 1; }
TARGET="$RELEASES/$RELEASE_ID"

log "Giải nén $RELEASE_ID"
rm -rf "$TARGET.tmp"
mkdir -p "$TARGET.tmp"
tar -xzf "$TARBALL" -C "$TARGET.tmp"
rm -rf "$TARGET"
mv "$TARGET.tmp" "$TARGET"
rm -f "$TARBALL" /tmp/remote-deploy.sh

log "Cài dependency production cho server"
(cd "$TARGET/server" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --no-update-notifier --loglevel=error)

# Next.js cần ghi cache lúc chạy; service chạy bằng user coffeepos (deploy thuộc nhóm coffeepos).
mkdir -p "$TARGET/web/.next/cache"
chgrp -R coffeepos "$TARGET/web/.next/cache"
chmod -R 2775 "$TARGET/web/.next/cache"

log "Chạy migration DB"
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a
shopt -s nullglob
for f in "$TARGET"/db/migrations/*.sql; do
  log "  $(basename "$f")"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
shopt -u nullglob

PREVIOUS="$(readlink -f "$CURRENT" 2>/dev/null || true)"

switch_to() {
  ln -sfn "$1" "$CURRENT.tmp"
  mv -Tf "$CURRENT.tmp" "$CURRENT"
  sudo /usr/bin/systemctl restart coffeepos-api
  sudo /usr/bin/systemctl restart coffeepos-web
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fs -o /dev/null http://127.0.0.1:4100/api/health && curl -fs -o /dev/null http://127.0.0.1:3100/login; then
      return 0
    fi
    sleep 2
  done
  return 1
}

log "Chuyển sang bản mới và restart service"
switch_to "$TARGET"

if healthy; then
  log "OK: API và web đều phản hồi"
else
  log "LỖI: bản mới không phản hồi sau 60 giây"
  journalctl -u coffeepos-api -u coffeepos-web -n 40 --no-pager 2>/dev/null || true
  if [[ -n "$PREVIOUS" && -d "$PREVIOUS" && "$PREVIOUS" != "$TARGET" ]]; then
    log "Quay về bản trước: $(basename "$PREVIOUS")"
    switch_to "$PREVIOUS"
    healthy && log "Đã quay về bản trước" || log "Bản trước cũng không phản hồi, cần xử lý tay"
  fi
  exit 1
fi

log "Dọn release cũ, giữ $KEEP bản gần nhất"
ACTIVE="$(readlink -f "$CURRENT")"
ls -1dt "$RELEASES"/*/ 2>/dev/null | sed 's#/$##' | tail -n +$((KEEP + 1)) | while read -r old; do
  [[ "$old" == "$ACTIVE" ]] || rm -rf "$old"
done

log "Deploy xong: $RELEASE_ID"
