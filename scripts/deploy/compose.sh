#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

for env_file in backend/.env frontend/.env; do
  if [[ ! -f "$ROOT/$env_file" ]]; then
    echo "Thiếu $env_file — xem docs/06-deployment/huong-dan-deployment.md" >&2
    exit 1
  fi
done

files=(-f "$ROOT/docker-compose.prod.yml")
# Ghi đè theo cỡ máy, chỉ có trên VPS (gitignore), ví dụ symlink tới
# deploy/compose.8gb.yml — xem mục "VPS 8 GB" trong huong-dan-deployment.md.
if [[ -e "$ROOT/deploy/compose.local.yml" ]]; then
  files+=(-f "$ROOT/deploy/compose.local.yml")
fi

exec docker compose \
  --project-directory "$ROOT" \
  --env-file "$ROOT/backend/.env" \
  --env-file "$ROOT/frontend/.env" \
  "${files[@]}" \
  "$@"
