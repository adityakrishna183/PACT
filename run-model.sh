#!/bin/bash
set -eu
cd "$(dirname "$0")"
exec local/llama-b13370/llama-server --host 127.0.0.1 --port 8741 -m local/Qwen.gguf --device none -ngl 0 --fit off -t 4 -c 8192 -np 1 --alias qwen3 --jinja --chat-template-kwargs '{"enable_thinking":false}' --no-webui
