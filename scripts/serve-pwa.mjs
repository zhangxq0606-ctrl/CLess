// 局域网 PWA 预览服务（托管 app/dist/build/h5 并提供与线上 _worker.js 同协议的 /api/chat 透明转发）
import http from "node:http";
import { readFileSync, statSync, existsSync } from "node:fs";
import { extname, join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = join(ROOT, "app", "dist", "build", "h5");
const PORT = Number(process.env.PORT || 4173);
const MAX_BODY_BYTES = 256 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};

function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

// 与线上 _worker.js 的 ALLOWED_TARGET_HOSTS 白名单保持一致（新增服务商时两处同步）
const ALLOWED_TARGET_HOSTS = new Set([
  "api.deepseek.com",
  "api.openai.com",
  "api.moonshot.cn",
  "api.moonshot.ai",
  "open.bigmodel.cn",
  "dashscope.aliyuncs.com",
  "ark.cn-beijing.volces.com",
  "api.siliconflow.cn",
  "api.lingyiwanwu.com",
  "openrouter.ai",
  "api.together.xyz",
  "api.fireworks.ai",
  "api.mistral.ai",
  "api.x.ai",
]);

function validateTargetUrl(raw) {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (isPrivateHost(u.hostname)) return null;
  if (!/\/chat\/completions$/i.test(u.pathname)) return null;
  if (!ALLOWED_TARGET_HOSTS.has(String(u.hostname).toLowerCase())) return null;
  return u.toString();
}

async function handleApiChat(req, res) {
  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Method Not Allowed" }));
    return;
  }
  const target = validateTargetUrl(req.headers["x-cless-target"]);
  if (!target) {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Invalid X-CLess-Target (must be HTTPS /chat/completions)" }));
    return;
  }
  const auth = req.headers["authorization"];
  if (!auth || !/^Bearer\s+\S+/i.test(auth)) {
    res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Missing Authorization header" }));
    return;
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Payload too large" }));
      return;
    }
    chunks.push(chunk);
  }
  const bodyBuf = Buffer.concat(chunks);

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth,
      },
      body: bodyBuf,
    });
    const text = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(text);
  } catch (err) {
    res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: `Upstream fetch failed: ${String(err?.message || err).slice(0, 120)}` }));
  }
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname).replace(/^\/+/, "");
  if (!rel || rel.endsWith("/")) rel += "index.html";
  const candidate = resolve(DIST_DIR, rel);
  if (!candidate.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  let filePath = candidate;
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(DIST_DIR, "index.html");
  }
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end("Build H5 first: cd app && npm run build:h5");
    return;
  }
  const ext = extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" || ext === ".js" && rel === "sw.js" ? "no-cache" : "public, max-age=300",
  });
  res.end(readFileSync(filePath));
}

function getLanIps() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const item of list || []) {
      if (item.family === "IPv4" && !item.internal) out.push(item.address);
    }
  }
  return out;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/api/chat") {
    handleApiChat(req, res);
    return;
  }
  serveStatic(req, res, url.pathname);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`CLess PWA preview ready:`);
  console.log(`  Local: http://localhost:${PORT}/`);
  for (const ip of getLanIps()) {
    console.log(`  LAN:   http://${ip}:${PORT}/`);
  }
});
