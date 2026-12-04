#!/usr/bin/env bash
set -euo pipefail
# shellcheck source=scripts/deploy/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in
  "") ;;
  -h | --help)
    usage
    exit 0
    ;;
  *) die "Tham số lạ: $1 (xem --help)" ;;
esac

umask 077
mkdir -p "$BACKUP_DIR"
acquire_lock files
rotate_log "$BACKUP_DIR/backup-files.log"
exec > >(tee -a "$BACKUP_DIR/backup-files.log") 2>&1

HC_URL="$(env_get HC_BACKUP_FILES_URL)"
on_exit() {
  local rc=$?
  ((rc == 0)) || {
    log "Sao lưu file THẤT BẠI (mã $rc)"
    hc_ping "$HC_URL" fail "backup_files.sh thất bại (mã $rc) trên $(hostname)"
  }
}
trap on_exit EXIT
trap 'exit 130' INT TERM HUP

command -v rclone >/dev/null || die "Thiếu rclone: sudo apt-get install -y rclone"
DEST="$(env_get BACKUP_FILES_REMOTE)"
[[ -n "$DEST" ]] || die "Chưa đặt BACKUP_FILES_REMOTE (ví dụ r2-backup-files:procv-backups-files)."
PUBLIC_DEST="$(env_get BACKUP_PUBLIC_FILES_REMOTE)"
set_private_remote
[[ -z "$PUBLIC_DEST" ]] || set_public_remote
hc_ping "$HC_URL" start

copy_bucket() {
  log "==> Sao lưu ${1#*:} → $2"
  rclone copy "$1" "$2" \
    --ignore-existing --metadata --s3-no-check-bucket --fast-list \
    --transfers 8 --checkers 16 \
    --stats 10m --stats-one-line --stats-log-level NOTICE
}

failed=()
copy_bucket "$PRIVATE_REMOTE" "$DEST" || failed+=(private)
public_note="media công khai: xong"
if [[ -n "$PUBLIC_DEST" ]]; then
  copy_bucket "$PUBLIC_REMOTE" "$PUBLIC_DEST" || failed+=(public)
else
  public_note="media công khai: BỎ QUA (chưa đặt BACKUP_PUBLIC_FILES_REMOTE)"
  log "Cảnh báo: chưa đặt BACKUP_PUBLIC_FILES_REMOTE, bỏ qua sao lưu media công khai." >&2
fi
((${#failed[@]} == 0)) || die "Sao lưu lỗi ở bucket: ${failed[*]}."
log "==> Xong ($public_note)"
hc_ping "$HC_URL" "" "backup_files.sh xong trên $(hostname); $public_note"
