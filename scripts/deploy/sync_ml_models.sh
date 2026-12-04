#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HOST="${1:?Cách dùng: sync_ml_models.sh <user@host>}"
MODEL="${MODEL:-multilingual-e5-base/zs-v1}"
REMOTE_ROOT="${REMOTE_ROOT:-/srv/procv}"
SSH_CMD=(ssh)
[[ -z "${SSH_KEY:-}" ]] || SSH_CMD+=(-i "$SSH_KEY")

[[ -d "$ROOT/ml/models/$MODEL" ]] || { echo "Không thấy ml/models/$MODEL" >&2; exit 1; }

"${SSH_CMD[@]}" "$HOST" "mkdir -p '$REMOTE_ROOT/ml/models/$MODEL'"
rsync -az --delete --progress -e "${SSH_CMD[*]}" \
  "$ROOT/ml/models/$MODEL/" "$HOST:$REMOTE_ROOT/ml/models/$MODEL/"
"${SSH_CMD[@]}" "$HOST" "chmod -R a+rX '$REMOTE_ROOT/ml/models'"
echo "Đã đồng bộ $MODEL. Trên VPS: scripts/deploy/compose.sh restart ml-worker"
