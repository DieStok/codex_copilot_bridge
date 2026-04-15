#!/usr/bin/env bash
# install.sh — Install ccb (Codex Copilot Bridge) to ~/.local/bin
set -euo pipefail

INSTALL_DIR="${HOME}/.local/bin"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

RED='\033[0;31m'; GREEN='\033[0;32m'; CYAN='\033[0;36m'
BOLD='\033[1m'; DIM='\033[2m'; RESET='\033[0m'

echo ""
echo -e "${BOLD}  Codex Copilot Bridge — Installer${RESET}"
echo -e "  ──────────────────────────────────"
echo ""

# Check dependencies
missing=()
for cmd in curl jq node; do
  command -v "$cmd" &>/dev/null || missing+=("$cmd")
done

if (( ${#missing[@]} > 0 )); then
  echo -e "${RED}✖${RESET} Missing required tools: ${BOLD}${missing[*]}${RESET}"
  echo -e "  Install them first, e.g.:"
  echo -e "    ${DIM}conda install -c conda-forge ${missing[*]}${RESET}"
  echo -e "    ${DIM}module load ${missing[*]}${RESET}"
  echo ""
  exit 1
fi

echo -e "  ${DIM}Node $(node --version) found${RESET}"

# Create install dir
mkdir -p "$INSTALL_DIR"

# Copy files
cp "$SCRIPT_DIR/ccb" "$INSTALL_DIR/ccb"
cp "$SCRIPT_DIR/proxy.js" "$INSTALL_DIR/ccb-proxy.js"
chmod +x "$INSTALL_DIR/ccb"

# Patch ccb to find proxy.js next to itself (in case it was looking
# relative to BASH_SOURCE — we make it explicit after install)
sed -i "s|\"\\$script_dir/proxy.js\"|\"$INSTALL_DIR/ccb-proxy.js\"|g" "$INSTALL_DIR/ccb"

echo -e "${GREEN}✔${RESET} Installed to ${BOLD}$INSTALL_DIR/ccb${RESET}"

# Check if $INSTALL_DIR is in PATH
if [[ ":$PATH:" != *":$INSTALL_DIR:"* ]]; then
  echo ""
  echo -e "${CYAN}▸${RESET} ${BOLD}$INSTALL_DIR${RESET} is not in your PATH."
  echo -e "  Add it by appending this to your ~/.bashrc or ~/.zshrc:"
  echo ""
  echo -e "    ${DIM}export PATH=\"\$HOME/.local/bin:\$PATH\"${RESET}"
  echo ""
  echo -e "  Then restart your shell or run: ${DIM}source ~/.bashrc${RESET}"
fi

echo ""
echo -e "${BOLD}  Quickstart:${RESET}"
echo -e "    ccb login     ${DIM}# authenticate with GitHub (one-time)${RESET}"
echo -e "    ccb on        ${DIM}# switch Codex → Copilot + start proxy${RESET}"
echo -e "    codex         ${DIM}# use normally — requests go via Copilot${RESET}"
echo -e "    ccb off       ${DIM}# switch back to OpenAI direct${RESET}"
echo ""
