#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -c 'import fastapi, socksio, httpx, pypdf, dotenv, multipart, uvicorn' 2>/dev/null || .venv/bin/python -m pip install -r requirements.txt
if [ ! -f dist/index.html ]; then npm ci; npm run build; fi
site=http://127.0.0.1:8733
function open_pact_cloud {
  if [ -z "${PACT_HEADLESS:-}" ] && [ "$(uname)" = Darwin ]; then
    open -a "Brave Browser" "$site" || open "$site"
  fi
}
running=$(curl -fs --max-time 2 "$site/api/services" || true)
if echo "$running" | grep -q '"cloud":true'; then
  if ! echo "$running" | grep -q '"release":2'; then
    echo "Stop the old PACT server with Control+C in its original window, then launch again."
    exit 1
  fi
  open_pact_cloud
  exit 0
fi
.venv/bin/python cloud.py &
app=$!
trap 'kill -TERM "$app" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM
for i in {1..45}; do
  if curl -fs --max-time 2 "$site/api/services" | grep -q '"cloud":true'; then
    echo "PACT is running at $site. Keep this window open. Control+C stops the app."
    open_pact_cloud
    wait "$app"
    exit 0
  fi
  if ! kill -0 "$app" 2>/dev/null; then exit 1; fi
  sleep 1
done
echo "Could not start PACT. Check the messages above."
exit 1
