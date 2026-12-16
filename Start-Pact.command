#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
export PACT_LOCAL_AI=1
export HINDSIGHT_BANK=pact-demo
site=http://127.0.0.1:8732
if curl -fs "$site/api/services" | grep -q '"local":true'; then
  if [ -z "${PACT_HEADLESS:-}" ]; then open "$site"; fi
  exit 0
fi
echo "Preparing PACT. First-time setup downloads local AI models."
bash setup-local.sh
for port in 8741 8753 8754 8732; do
   if nc -z 127.0.0.1 "$port" 2>/dev/null; then echo "Port $port is busy. Stop the other session first."; exit 1; fi
done
function stop_pact {
 trap - EXIT INT TERM
 for id in ${app:-} ${memory:-} ${model:-} ${db:-}; do
   kill -TERM "$id" 2>/dev/null || true
   wait "$id" 2>/dev/null || true
 done
}
trap stop_pact EXIT
trap 'exit 0' INT TERM
function wait_for_pact {
 for i in {1..120}; do
   if curl -fs --max-time 2 "http://127.0.0.1:$1/$2" >/dev/null; then return 0; fi
   if ! kill -0 "$3" 2>/dev/null; then break; fi
   sleep 1
 done
 echo "Service on $1 failed. See local/*.log"; exit 1
}
node engine/database.mjs >local/db.log 2>&1 & db=$!
bash run-model.sh >local/model.log 2>&1 & model=$!
wait_for_pact 8741 health "$model"
echo "Qwen loaded. Starting Hindsight."
bash run-memory.sh >local/memory.log 2>&1 & memory=$!
wait_for_pact 8754 health "$memory"
.venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8732 >local/pact.log 2>&1 & app=$!
wait_for_pact 8732 api/services "$app"
echo "PACT is running at $site. Keep this window open. Control+C stops all services."
if [ -z "${PACT_HEADLESS:-}" ]; then open "$site"; fi
wait "$app"
