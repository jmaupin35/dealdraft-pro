#!/usr/bin/env bash
# Run on the Hostinger VPS after deploying code changes.
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/dealdraft}"
PM2_NAME="${PM2_NAME:-dealdraft}"

echo "=== 1. Verify EXT_SUPABASE_* env vars (no placeholders) ==="
grep -E '^EXT_SUPABASE_|^APP_ORIGIN=' "$APP_DIR/.env" | sed 's/=.*/=***/'

if grep -q 'your-project-ref\|your-supabase-anon-key' "$APP_DIR/.env" 2>/dev/null; then
  echo "ERROR: .env still contains placeholder Supabase values"
  exit 1
fi

if ! grep -q '^APP_ORIGIN=https://dealdraft.pro' "$APP_DIR/.env" 2>/dev/null; then
  echo "WARN: APP_ORIGIN not set to https://dealdraft.pro — add it to .env"
fi

echo ""
echo "=== 2. Test nginx config ==="
sudo nginx -t

echo ""
echo "=== 3. Restart app ==="
cd "$APP_DIR"
pm2 restart "$PM2_NAME"

echo ""
echo "=== 4. Smoke test server function (CSRF with Origin header) ==="
# Hash changes per build — update after deploy from browser Network tab if needed
SFN_HASH="${SFN_HASH:-0bbf255010dcfde004cf6c1b6b95a03031e812361280e3dc10beae547e41491d}"
HTTP_CODE=$(curl -s -o /tmp/dd-sfn.json -w '%{http_code}' \
  -H "Origin: https://dealdraft.pro" \
  -H "Referer: https://dealdraft.pro/" \
  "https://dealdraft.pro/_serverFn/${SFN_HASH}")

echo "HTTP $HTTP_CODE"
head -c 200 /tmp/dd-sfn.json
echo ""

if [ "$HTTP_CODE" != "200" ]; then
  echo "ERROR: expected 200 from getPublicConfig server function"
  exit 1
fi

echo "OK"
