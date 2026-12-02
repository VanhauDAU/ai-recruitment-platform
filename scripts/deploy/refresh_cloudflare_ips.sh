#!/usr/bin/env bash
# Sinh lại frontend/docker/nginx/snippets/cloudflare-realip.conf từ danh sách IP
# chính thức của Cloudflare. Chạy trên máy dev (cần mạng), soát diff rồi commit;
# image web phải build lại mới có hiệu lực. CI không chạy script này.
#   scripts/deploy/refresh_cloudflare_ips.sh
#
# Dải IPv4 còn nằm trong tường lửa của scripts/deploy/bootstrap_vps.sh (chain
# PROCV-CLOUDFLARE): script báo nếu hai nơi lệch để sửa tay rồi chạy lại bootstrap.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SNIPPET="$ROOT/frontend/docker/nginx/snippets/cloudflare-realip.conf"
BOOTSTRAP="$ROOT/scripts/deploy/bootstrap_vps.sh"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fetch() {
  curl -fsS --proto '=https' --tlsv1.2 --max-time 20 --retry 2 "$1" -o "$2"
}
fetch https://www.cloudflare.com/ips-v4 "$tmp/v4"
fetch https://www.cloudflare.com/ips-v6 "$tmp/v6"

# Chỉ nhận dòng đúng dạng CIDR: phản hồi lạ (trang lỗi, captcha) không lọt vào nginx.
validate() {
  local file="$1" pattern="$2" min="$3" count
  sed -i.bak -e 's/\r$//' -e '/^[[:space:]]*$/d' "$file"
  if grep -Evq "$pattern" "$file"; then
    echo "refresh_cloudflare_ips: $file có dòng không phải CIDR, dừng." >&2
    exit 1
  fi
  # grep -c '' đếm cả dòng cuối không có ký tự xuống dòng (danh sách của Cloudflare).
  count="$(grep -c '' "$file")"
  if ((count < min)); then
    echo "refresh_cloudflare_ips: chỉ có $count dải trong $file, dừng." >&2
    exit 1
  fi
}
validate "$tmp/v4" '^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$' 5
validate "$tmp/v6" '^[0-9a-f:]+/[0-9]{1,3}$' 2

{
  cat <<'HEADER'
# IP client thật khi đi qua Cloudflare. Chỉ tin CF-Connecting-IP từ dải IP của
# Cloudflare; request gọi thẳng vào IP VPS giữ nguyên địa chỉ nguồn.
# Nguồn: https://www.cloudflare.com/ips-v4 và https://www.cloudflare.com/ips-v6
# Sinh bằng scripts/deploy/refresh_cloudflare_ips.sh — không sửa tay.
HEADER
  for list in "$tmp/v4" "$tmp/v6"; do
    while read -r cidr || [[ -n "$cidr" ]]; do
      printf 'set_real_ip_from %s;\n' "$cidr"
    done <"$list"
  done
  echo 'real_ip_header CF-Connecting-IP;'
} >"$tmp/snippet"

if cmp -s "$tmp/snippet" "$SNIPPET"; then
  echo "cloudflare-realip.conf đã khớp danh sách hiện tại."
else
  cp "$tmp/snippet" "$SNIPPET"
  echo "Đã cập nhật $SNIPPET — soát git diff, commit rồi build lại image web."
fi

# Dải IPv4 trong tường lửa của bootstrap (vòng `for cidr in ...; do`).
bootstrap_v4="$(sed -n '/^for cidr in /,/; do$/p' "$BOOTSTRAP" \
  | grep -Eo '[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}' | sort)"
if [[ "$bootstrap_v4" != "$(grep -o '.*' "$tmp/v4" | sort)" ]]; then
  echo "Cảnh báo: dải IPv4 trong scripts/deploy/bootstrap_vps.sh (tường lửa) khác danh sách" >&2
  echo "của Cloudflare. Sửa vòng 'for cidr in' ở đó rồi chạy lại bootstrap trên VPS." >&2
  exit 2
fi
