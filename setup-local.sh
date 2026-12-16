#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ "$(uname -sm)" != "Darwin arm64" ]; then echo "This launcher targets Apple silicon Macs."; exit 1; fi
mkdir -p local/mini
if [ ! -e .venv/bin/python ]; then python3 -m venv .venv; fi
.venv/bin/python -c 'import server' 2>/dev/null || .venv/bin/python -m pip install -r requirements.txt
if [ ! -e local/hvenv/.ready ]; then
  if command -v uv >/dev/null; then
    uv venv local/hvenv --python "$(which python3)" --allow-existing
    uv pip install --python local/hvenv/bin/python -r engine/requirements.txt
  else
    python3 -m venv local/hvenv
    local/hvenv/bin/python -m pip install -r engine/requirements.txt
  fi
  touch local/hvenv/.ready
fi
[ -d engine/node_modules/@electric-sql/pglite-socket ] || (cd engine && npm ci --no-audit --no-fund)
function download_pact_file {
  [ ! -f "$2" ] || return 0
  curl -fLSs --retry 3 "$1" -o "$2.part"
  expected=$(awk -v file="$2" '$2==file {print $1}' engine/sha256.txt)
  echo "$expected  $2.part" | shasum -a 256 -c -
  mv "$2.part" "$2"
}
if [ ! -x local/llama-b13370/llama-server ]; then
  download_pact_file https://github.com/ggml-org/llama.cpp/releases/download/b13370/llama-b13370-bin-macos-arm64.tar.gz local/llama.tar.gz
  tar xzf local/llama.tar.gz -C local
fi
download_pact_file https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q8_0.gguf local/Qwen.gguf
for f in config.json tokenizer_config.json tokenizer.json special_tokens_map.json vocab.txt onnx/model.onnx; do
  download_pact_file "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/$f" "local/mini/${f##*/}"
done
if [ ! -f dist/index.html ]; then npm ci; npm run build; fi
