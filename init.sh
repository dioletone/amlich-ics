#!/usr/bin/env sh
# Local bootstrap for agents and humans: run the checks, then serve the site. Read AGENTS.md first.
set -e
cd "$(dirname "$0")"
node --version
node --test "tests/**/*.test.mjs"
echo "Serving on http://localhost:${PORT:-8000} (Ctrl-C to stop)"
exec python3 -m http.server "${PORT:-8000}"
