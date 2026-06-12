#!/usr/bin/env bash
#
# start.sh — install dependencies and launch the Land Scanner dev server.
#
# Usage:
#   ./scripts/start.sh
#
# Honors the same env vars as the app (VITE_MCP_BASE, VITE_USE_MOCK). If no
# .env exists, one is created from .env.example so the app runs out of the box.

set -euo pipefail

# Resolve the project root (parent of this script's directory), so the script
# works regardless of the directory it's invoked from.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

echo "==> Land Scanner — starting in $PROJECT_ROOT"

# Check Node is available.
if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed or not on PATH." >&2
  echo "Install Node 18+ from https://nodejs.org and try again." >&2
  exit 1
fi
echo "==> Node $(node --version)"

# Seed .env from the example if absent.
if [[ ! -f .env && -f .env.example ]]; then
  echo "==> No .env found; creating one from .env.example"
  cp .env.example .env
fi

# Install dependencies only when needed (no node_modules, or lockfile changed).
if [[ ! -d node_modules ]]; then
  echo "==> Installing dependencies (npm install)"
  npm install
elif [[ package-lock.json -nt node_modules ]]; then
  echo "==> Lockfile changed; reinstalling dependencies"
  npm install
else
  echo "==> Dependencies already installed; skipping npm install"
fi

# Launch the dev server (replaces this process so Ctrl-C stops Vite cleanly).
echo "==> Starting dev server (npm run dev)"
exec npm run dev
