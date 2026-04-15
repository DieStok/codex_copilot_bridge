#!/usr/bin/env node
// proxy.js — Copilot API proxy for Codex CLI
// Reads GH_TOKEN from env, exchanges it for Copilot tokens, proxies requests.
// Zero npm dependencies.

const http = require("http");
const https = require("https");

const GH_TOKEN = process.env.GH_TOKEN;
if (!GH_TOKEN) {
  console.error("[proxy] GH_TOKEN not set");
  process.exit(1);
}

const PROXY_PORT = parseInt(process.env.CCB_PORT || "18921", 10);
const COPILOT_API = "api.githubcopilot.com";

let copilotToken = null;
let copilotTokenExpiry = 0;
let refreshing = null; // dedup concurrent refreshes

// ─── HTTPS helper ─────────────────────────────────────────────────────────
function httpsRequest(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const raw = Buffer.concat(chunks).toString();
        try {
          resolve({ status: res.statusCode, body: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode, body: raw });
        }
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

// ─── Copilot token management ─────────────────────────────────────────────
async function refreshCopilotToken() {
  const res = await httpsRequest({
    hostname: "api.github.com",
    path: "/copilot_internal/v2/token",
    method: "GET",
    headers: {
      Authorization: `token ${GH_TOKEN}`,
      "User-Agent": "GitHubCopilotChat/0.38.2",
      "Editor-Version": "vscode/1.110.1",
      "Editor-Plugin-Version": "copilot-chat/0.38.2",
    },
  });

  if (res.status === 401 || res.status === 403) {
    console.error(`[proxy] GitHub token revoked or unauthorized (${res.status})`);
    console.error("[proxy] Run: ccb logout && ccb login");
    process.exit(1);
  }
  if (res.status !== 200) {
    throw new Error(`Copilot token error: ${res.status} ${JSON.stringify(res.body)}`);
  }

  copilotToken = res.body.token;
  copilotTokenExpiry = res.body.expires_at;
  console.log(
    `[proxy] Copilot token refreshed, expires ${new Date(copilotTokenExpiry * 1000).toLocaleTimeString()}`
  );
  return copilotToken;
}

async function ensureCopilotToken() {
  if (copilotToken && Date.now() / 1000 < copilotTokenExpiry - 60) {
    return copilotToken;
  }
  // Dedup: if a refresh is already in-flight, wait for it
  if (refreshing) return refreshing;
  refreshing = refreshCopilotToken().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// ─── Proxy server ─────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  // Collect body
  const bodyChunks = [];
  for await (const chunk of req) bodyChunks.push(chunk);
  const bodyBuf = Buffer.concat(bodyChunks);

  try {
    const token = await ensureCopilotToken();

    // Ensure path starts with /v1
    let upstreamPath = req.url;
    if (!upstreamPath.startsWith("/v1")) {
      upstreamPath = `/v1${upstreamPath}`;
    }

    const upstream = https.request(
      {
        hostname: COPILOT_API,
        path: upstreamPath,
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Editor-Version": "vscode/1.110.1",
          "Editor-Plugin-Version": "copilot-chat/0.38.2",
          "User-Agent": "GitHubCopilotChat/0.38.2",
          "Copilot-Integration-Id": "vscode-chat",
          "X-GitHub-Api-Version": "2025-10-01",
        },
      },
      (upstreamRes) => {
        console.log(`[proxy] ${req.method} ${upstreamPath} → ${upstreamRes.statusCode}`);
        res.writeHead(upstreamRes.statusCode, upstreamRes.headers);
        upstreamRes.pipe(res);
      }
    );

    upstream.on("error", (e) => {
      console.error(`[proxy] upstream error: ${e.message}`);
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    });

    if (bodyBuf.length) upstream.write(bodyBuf);
    upstream.end();
  } catch (e) {
    console.error(`[proxy] error: ${e.message}`);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  }
});

// ─── Graceful shutdown ────────────────────────────────────────────────────
function shutdown() {
  console.log("[proxy] Shutting down");
  server.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// ─── Start ────────────────────────────────────────────────────────────────
(async () => {
  // Pre-fetch a token so we fail fast if creds are bad
  try {
    await ensureCopilotToken();
  } catch (e) {
    console.error(`[proxy] Failed initial token fetch: ${e.message}`);
    process.exit(1);
  }

  server.listen(PROXY_PORT, "127.0.0.1", () => {
    console.log(`[proxy] Listening on http://127.0.0.1:${PROXY_PORT}`);
  });
})();
