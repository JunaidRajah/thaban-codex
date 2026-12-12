#!/bin/bash
cd "$(dirname "$0")" || exit 1

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if command -v node >/dev/null 2>&1; then
  echo "Starting Thaban DM Codex at http://localhost:3000 ..."
  (sleep 1 && open "http://localhost:3000") &
  node server.js
else
  echo "Node.js was not found on this Mac. Opening standalone codex directly in your browser..."
  open "public/index.html"
fi

