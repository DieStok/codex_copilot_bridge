# ccb — Codex Copilot Bridge

I wanted to make a small utility that could switch between Copilot backend and the normal Codex backend. [codex-copilot-bridge](https://github.com/xjin6/codex-copilot-bridge) did it already, but only works on Windows and Mac. This is a simple command-line tool that helps you switch.

It runs a local proxy that intercepts Codex API calls and forwards them to the GitHub Copilot API using your Copilot subscription. When you want to go back to using OpenAI directly, one command restores everything.

## How it works

1. You authenticate with GitHub (device flow — works fully headless, just open the URL on your phone)
2. A local proxy on `localhost:18921` exchanges your GitHub token for short-lived Copilot API tokens and forwards requests to `api.githubcopilot.com`
3. Your `~/.codex/config.toml` gets rewritten to point at the proxy — and restored when you switch back

## Requirements

- **Node.js** (v18+)
- **curl**, **jq**
- **GitHub Copilot subscription** (Pro, Pro+, Business, or Enterprise)
- **OpenAI Codex CLI** installed

On an HPC cluster you can usually get these via `conda install -c conda-forge nodejs jq curl` or `module load`.

## Install

```bash
git clone https://github.com/YOUR_USER/ccb.git
cd ccb
./install.sh
```

This copies `ccb` and the proxy script to `~/.local/bin/`. If that directory isn't in your `PATH`, the installer will tell you what to add.

To remove everything: `./uninstall.sh`

## Usage

```bash
# Authenticate (one-time) — shows a URL+code, open it on any device
ccb login

# Switch Codex to use your Copilot quota
ccb on

# Use Codex as normal — requests go through Copilot
codex "refactor the auth module"

# Switch back to OpenAI direct
ccb off
```

### Login options

If you're on a headless server (HPC, remote VS Code, SSH), the default device flow works great — it prints a URL and code you enter on your phone or laptop browser.

There are also two shortcuts:

```bash
# If you have the GitHub CLI installed and authenticated
ccb login --gh

# If you have a GitHub token handy (PAT, OAuth token, etc.)
ccb login --token ghp_abc123...
```

### All commands

| Command | What it does |
|---------|-------------|
| `ccb login` | Authenticate with GitHub |
| `ccb on` | Back up Codex config, start proxy, switch to Copilot |
| `ccb off` | Stop proxy, restore original Codex config |
| `ccb status` | Show current state (auth, proxy, config mode) |
| `ccb logout` | Remove saved token and restore config |

### Switching back and forth

The whole point is fast switching:

```bash
ccb on    # Codex quota ran out? Use Copilot.
# ... work ...
ccb off   # Quota refreshed? Switch back.
```

`ccb on` creates `.ccb-bak` backups of your existing config files.
`ccb off` restores them exactly as they were.

## Files

```
ccb              Main CLI script (bash)
proxy.js         Local proxy server (Node.js, zero npm dependencies)
install.sh       Copies ccb + proxy to ~/.local/bin
uninstall.sh     Removes everything, restores config
```

### Data stored at runtime

| Path | Contents |
|------|----------|
| `~/.local/share/ccb/session.json` | GitHub OAuth token (mode 600) |
| `~/.local/share/ccb/proxy.pid` | PID of background proxy |
| `~/.local/share/ccb/proxy.log` | Proxy stdout/stderr |
| `~/.codex/config.toml.ccb-bak` | Backup of original Codex config |
| `~/.codex/auth.json.ccb-bak` | Backup of original Codex auth |

## Notes

- The proxy refreshes Copilot tokens automatically (they expire every ~30 min)
- Each proxied request consumes a Copilot premium request from your quota
- The GitHub OAuth client ID used (`Iv1.b507a08c87ecfe98`) is the same one the official Copilot VS Code extension uses
- No npm install needed — the proxy is a single file with zero dependencies

## License

MIT
