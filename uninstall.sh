#!/usr/bin/env bash
# uninstall.sh — Remove ccb and restore any modified Codex config
set -euo pipefail

INSTALL_DIR="${HOME}/.local/bin"
CCB_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/ccb"
CODEX_DIR="$HOME/.codex"

RED='\033[0;31m'; GREEN='\033[0;32m'; BOLD='\033[1m'; RESET='\033[0m'

echo ""
echo -e "${BOLD}  Codex Copilot Bridge — Uninstaller${RESET}"
echo ""

# Stop proxy if running
if [[ -f "$CCB_DIR/proxy.pid" ]]; then
  pid=$(cat "$CCB_DIR/proxy.pid")
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null
    echo -e "${GREEN}✔${RESET} Stopped proxy (PID $pid)"
  fi
fi

# Restore Codex config
if [[ -f "$CODEX_DIR/auth.json.ccb-bak" ]]; then
  mv "$CODEX_DIR/auth.json.ccb-bak" "$CODEX_DIR/auth.json"
  echo -e "${GREEN}✔${RESET} Restored auth.json"
fi
if [[ -f "$CODEX_DIR/config.toml.ccb-bak" ]]; then
  mv "$CODEX_DIR/config.toml.ccb-bak" "$CODEX_DIR/config.toml"
  echo -e "${GREEN}✔${RESET} Restored config.toml"
fi

# Remove installed files
rm -f "$INSTALL_DIR/ccb" "$INSTALL_DIR/ccb-proxy.js"
echo -e "${GREEN}✔${RESET} Removed $INSTALL_DIR/ccb"

# Remove data dir
rm -rf "$CCB_DIR"
echo -e "${GREEN}✔${RESET} Removed $CCB_DIR"

echo ""
echo -e "Done. Codex is back to its original configuration."
echo ""
