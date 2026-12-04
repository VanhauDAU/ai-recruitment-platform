#!/usr/bin/env bash

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/backend"

COMMITTED="$ROOT/docs/04-api/openapi.yaml"
read -r -a run <<<"${BACKEND_RUN:-python}"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

if ! "${run[@]}" manage.py spectacular --validate --fail-on-warn >"$tmp/schema.yaml" 2>"$tmp/log.txt"; then
  echo "✗ drf-spectacular báo lỗi/cảnh báo — thêm @extend_schema, type hint hoặc ENUM_NAME_OVERRIDES:"
  grep -E '(Error|Warning)' "$tmp/log.txt" | sort -u | head -30 | sed 's/^/    /'
  exit 1
fi

if ! diff -q "$tmp/schema.yaml" "$COMMITTED" >/dev/null; then
  echo "✗ docs/04-api/openapi.yaml lệch so với code. Sinh lại và commit:"
  echo "    (cd backend && python manage.py spectacular --file ../docs/04-api/openapi.yaml)"
  diff -u "$COMMITTED" "$tmp/schema.yaml" | head -40 | sed 's/^/    /'
  exit 1
fi
echo "✓ OpenAPI sạch (0 lỗi, 0 cảnh báo) và khớp docs/04-api/openapi.yaml."
