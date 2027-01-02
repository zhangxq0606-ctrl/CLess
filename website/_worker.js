// CLess Cloudflare Pages Worker（复用 PodDesk 同域下载转发模式 + 增补安全受限的 PWA /api/chat 跨域透传）
const REPO = "zhangxq0606-ctrl/CLess";
const DL_RE = /^\/dl\/(v\d+\.\d+\.\d+)\/(CLess_(\d+\.\d+\.\d+)\.apk|SHA256SUMS\.txt)$/;
const ALLOWED_ORIGINS = new Set([
  "https://cless.bitpirate.cn",
  "https://cless.captainxq.me",
  "https://cless.pages.dev",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);
const MAX_CHAT_BODY_BYTES = 256 * 1024;
const MAX_CHAT_MESSAGES = 64;
const MAX_TARGET_URL_LENGTH = 512;
const UPSTREAM_TIMEOUT_MS = 120_000;

// ---------- 目标端点白名单 ----------
// PWA 端 /api/chat 仅放行主流 OpenAI 兼容服务商的 /chat/completions 端点，
// 收窄「任意公网中继」滥用面；新增服务商时在此追加 host 即可（端口默认 443）。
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

// ---------- KV 全局限流 ----------
// 部署前需在 Cloudflare 后台创建 KV namespace 并在 Pages 项目设置中绑定为 CHAT_RATE_KV。
// 未绑定 KV 时自动降级为单 isolate 内存限流（行为与历史版本一致，不炸线上）。
const KV_RATE_WINDOW_MS = 60_000;
const KV_RATE_MAX_REQUESTS = 60;
const KV_RETRY_MAX = 2;

// 单 isolate 内存限流（KV 降级兜底；零外部绑定、零日志、不留存密钥与对话内容）
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_INFLIGHT_PER_IP = 6;
const MAX_RATE_TRACKED_IPS = 2048;
const rateBuckets = new Map();
const inflightByIp = new Map();

// ---------- Turnstile 扩展点（暂未启用） ----------
// 后续接入人机校验时：在 Pages 项目配置 TURNSTILE_SECRET_KEY binding，并在
// handleApiChat 入口（Origin 校验通过后）校验请求头 X-CLess-Turnstile-Token；
// PWA 端按需加载 widget 后把 token 塞进同一请求头即可，Worker 端校验逻辑见 verifyTurnstileToken。
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function jsonError(error, status, extraHeaders = {}) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function normalizeHost(hostname) {
  const lower = String(hostname || "").toLowerCase().replace(/\.+$/, "");
  return lower.startsWith("[") && lower.endsWith("]") ? lower.slice(1, -1) : lower;
}

function isPrivateIpv4(host) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateHost(host) {
  const h = normalizeHost(host);
  if (!h) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".arpa") ||
    !h.includes(".") && !h.includes(":")
  ) {
    return true;
  }
  if (isPrivateIpv4(h)) return true;
  if (h.includes(":")) {
    // 拦截 IPv6 回环、未指定、链路本地、ULA、组播与 IPv4 映射地址
    if (h === "::" || h === "::1" || /^(fe[89ab]|fc|fd|ff)/i.test(h) || h.includes("::ffff:")) {
      return true;
    }
    return true; // OpenAI 兼容端点应使用公网 HTTPS 域名，禁止裸 IPv6
  }
  return false;
}

function validateChatTarget(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed.length > MAX_TARGET_URL_LENGTH) return null;
  let u;
  try { u = new URL(trimmed); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (u.username || u.password) return null;
  if (isPrivateHost(u.hostname)) return null;
  if (!/\/chat\/completions$/i.test(u.pathname)) return null;
  // 端点白名单：仅放行主流 OpenAI 兼容服务商的已知公网域名
  const host = normalizeHost(u.hostname);
  if (!ALLOWED_TARGET_HOSTS.has(host)) return null;
  return u.toString();
}

function isAllowedOriginValue(origin, selfOrigin) {
  if (!origin) return false;
  if (origin === selfOrigin || ALLOWED_ORIGINS.has(origin)) return true;
  // 允许 Cloudflare Pages 预览分支域名（*.cless.pages.dev）
  try {
    const u = new URL(origin);
    if (u.protocol === "https:" && u.hostname.endsWith(".cless.pages.dev")) return true;
  } catch {
    /* 非法 Origin 格式直接判定为不允许 */
  }
  return false;
}

function isAllowedChatCaller(request, selfOrigin) {
  const origin = request.headers.get("Origin");
  if (origin) {
    return { ok: isAllowedOriginValue(origin, selfOrigin), corsOrigin: origin };
  }
  // CORS 预检必须携带合法 Origin
  if (request.method === "OPTIONS") {
    return { ok: false, corsOrigin: "" };
  }
  // 浏览器同源 POST 若极端环境未带 Origin，回退核验 Referer 或 Sec-Fetch-Site
  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return { ok: isAllowedOriginValue(refOrigin, selfOrigin), corsOrigin: "" };
    } catch {
      return { ok: false, corsOrigin: "" };
    }
  }
  const secFetchSite = (request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  if (secFetchSite === "same-origin") {
    return { ok: true, corsOrigin: "" };
  }
  return { ok: false, corsOrigin: "" };
}

function getClientIp(request) {
  // Cloudflare 边缘恒注入 CF-Connecting-IP，缺失时按未知处理（不信任可伪造的转发头）
  const cfIp = request.headers.get("CF-Connecting-IP");
  return cfIp ? cfIp.trim() : "unknown";
}

// ---------- KV 全局限流（跨 isolate 计数） ----------
// key: rl:<ip>:<窗口起始秒>，value: 计数；TTL 略大于窗口自动清理。
// KV 写入存在秒级传播延迟，全局限流是「尽力而为」的收敛而非精确配额；
// 内存 Map 并发计数仍在，双重兜底。部署需绑定 KV namespace 为 CHAT_RATE_KV。
async function consumeKvRateQuota(kv, ip, now = Date.now()) {
  if (!kv || typeof kv.put !== "function") return null; // 未绑定 KV → 交回内存限流
  const windowStart = Math.floor(now / KV_RATE_WINDOW_MS);
  const key = `rl:${ip}:${windowStart}`;
  for (let attempt = 0; attempt <= KV_RETRY_MAX; attempt++) {
    let count = 0;
    try {
      const raw = await kv.get(key);
      count = raw ? Number(raw) || 0 : 0;
    } catch {
      return null; // KV 读取故障 → 降级内存限流，不打挂用户请求
    }
    if (count >= KV_RATE_MAX_REQUESTS) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((KV_RATE_WINDOW_MS - (now - windowStart * KV_RATE_WINDOW_MS)) / 1000)) };
    }
    try {
      await kv.put(key, String(count + 1), { expirationTtl: Math.ceil(KV_RATE_WINDOW_MS / 1000) + 30 });
      return { allowed: true, retryAfterSec: 0 };
    } catch {
      if (attempt === KV_RETRY_MAX) return null; // KV 写入持续故障 → 降级内存限流
    }
  }
  return null;
}

// ---------- Turnstile 扩展点（暂未启用，仅当 Worker 配置了 secret 时生效） ----------
async function verifyTurnstileToken(request, env) {
  const secret = env?.TURNSTILE_SECRET_KEY;
  if (!secret) return { enforced: false, ok: true }; // 未配置 → 行为与历史版本一致
  const token = request.headers.get("X-CLess-Turnstile-Token") || "";
  if (!token) return { enforced: true, ok: false };
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }).toString(),
    });
    const data = await res.json().catch(() => null);
    return { enforced: true, ok: Boolean(data && data.success) };
  } catch {
    return { enforced: true, ok: false };
  }
}

function pruneExpiredBuckets(now) {
  for (const [k, entry] of rateBuckets) {
    if (now >= entry.resetAt) rateBuckets.delete(k);
  }
  while (rateBuckets.size >= MAX_RATE_TRACKED_IPS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (!oldestKey) break;
    rateBuckets.delete(oldestKey);
  }
}

function consumeRateQuota(ip, now = Date.now()) {
  const current = rateBuckets.get(ip);
  if (!current || now >= current.resetAt) {
    if (rateBuckets.size >= MAX_RATE_TRACKED_IPS) pruneExpiredBuckets(now);
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

async function readBodyWithLimit(request, maxBytes) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => { /* 超限中止读取，忽略流取消异常 */ });
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function handleApiChat(request, selfOrigin, env) {
  const caller = isAllowedChatCaller(request, selfOrigin);
  if (!caller.ok) {
    return jsonError("Forbidden origin", 403, { Vary: "Origin" });
  }
  const corsHeaders = caller.corsOrigin
    ? { "Access-Control-Allow-Origin": caller.corsOrigin, Vary: "Origin" }
    : { Vary: "Origin" };

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CLess-Target, X-CLess-Turnstile-Token",
        "Access-Control-Max-Age": "86400",
      },
    });
  }
  if (request.method !== "POST") {
    return jsonError("Method Not Allowed", 405, corsHeaders);
  }

  // Turnstile 人机校验：仅当 Worker 配置了 TURNSTILE_SECRET_KEY 时强制，未配置行为不变
  const turnstile = await verifyTurnstileToken(request, env);
  if (turnstile.enforced && !turnstile.ok) {
    return jsonError("Turnstile verification failed", 403, corsHeaders);
  }

  const contentType = (request.headers.get("Content-Type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return jsonError("Unsupported Media Type (expected application/json)", 415, corsHeaders);
  }

  const target = validateChatTarget(request.headers.get("X-CLess-Target"));
  if (!target) {
    return jsonError("Invalid X-CLess-Target (must be public HTTPS /chat/completions)", 400, corsHeaders);
  }
  const auth = request.headers.get("Authorization");
  if (!auth || !/^Bearer\s+\S+/i.test(auth)) {
    return jsonError("Missing Authorization header", 401, corsHeaders);
  }

  const contentLen = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLen) && contentLen > MAX_CHAT_BODY_BYTES) {
    return jsonError("Payload too large", 413, corsHeaders);
  }

  const clientIp = getClientIp(request);
  // 全局 KV 限流优先（跨 isolate），未绑定 KV 或 KV 故障时降级单 isolate 内存限流
  let quota = await consumeKvRateQuota(env?.CHAT_RATE_KV, clientIp);
  if (!quota) {
    quota = consumeRateQuota(clientIp);
  }
  if (!quota.allowed) {
    return jsonError("Too many requests, please retry later", 429, {
      ...corsHeaders,
      "Retry-After": String(quota.retryAfterSec),
    });
  }
  const activeCount = inflightByIp.get(clientIp) || 0;
  if (activeCount >= MAX_INFLIGHT_PER_IP) {
    return jsonError("Too many concurrent requests", 429, {
      ...corsHeaders,
      "Retry-After": "5",
    });
  }

  const bodyBytes = await readBodyWithLimit(request, MAX_CHAT_BODY_BYTES);
  if (bodyBytes === null) {
    return jsonError("Payload too large", 413, corsHeaders);
  }
  if (bodyBytes.byteLength === 0) {
    return jsonError("Empty request body", 400, corsHeaders);
  }

  // 轻量校验 JSON 请求结构（不记录、不持久化任何请求体与密钥）
  try {
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.messages) || parsed.messages.length === 0 || parsed.messages.length > MAX_CHAT_MESSAGES) {
      return jsonError("Invalid chat completion payload", 400, corsHeaders);
    }
  } catch {
    return jsonError("Invalid JSON body", 400, corsHeaders);
  }

  inflightByIp.set(clientIp, activeCount + 1);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth,
      },
      body: bodyBytes,
      redirect: "manual",
      signal: controller.signal,
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      return jsonError("Upstream redirect rejected", 502, corsHeaders);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return jsonError("Upstream AI endpoint unreachable", 502, corsHeaders);
  } finally {
    clearTimeout(timer);
    const cur = inflightByIp.get(clientIp) || 1;
    if (cur <= 1) inflightByIp.delete(clientIp);
    else inflightByIp.set(clientIp, cur - 1);
  }
}

function contentTypeFor(file) {
  if (file === "SHA256SUMS.txt") return "text/plain; charset=utf-8";
  if (file.endsWith(".apk")) return "application/vnd.android.package-archive";
  return "application/octet-stream";
}

async function handleLatestJson(selfOrigin) {
  const apiUrl = `https://api.github.com/repos/${REPO}/releases?per_page=5`;
  let upstream;
  try {
    upstream = await fetch(apiUrl, {
      headers: {
        "User-Agent": "CLess-Update-Check/1.0",
        Accept: "application/vnd.github+json",
      },
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": 300, "404": 60 },
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Upstream GitHub API unreachable" }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (!upstream.ok) {
    return new Response(JSON.stringify({ error: `GitHub API ${upstream.status}` }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  let list = [];
  try {
    list = await upstream.json();
  } catch {
    return jsonError("Invalid GitHub API response", 502);
  }
  const published = Array.isArray(list) ? list.filter((r) => r && !r.draft) : [];
  const latest = published[0] || null;
  if (!latest) {
    return new Response(JSON.stringify({
      version: null,
      releasesUrl: `https://github.com/${REPO}/releases`,
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=120",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  const tag = String(latest.tag_name || "").trim();
  const ver = tag.replace(/^v/i, "");
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const apk = assets.find((a) => a && typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk")) || null;
  const apkName = apk ? apk.name : `CLess_${ver}.apk`;
  const githubUrl = apk?.browser_download_url || `https://github.com/${REPO}/releases/download/${tag}/${apkName}`;
  const origin = selfOrigin || "https://cless.bitpirate.cn";
  const payload = {
    version: ver,
    tag,
    title: latest.name || `CLess ${tag}`,
    publishedAt: latest.published_at || "",
    notes: String(latest.body || "").slice(0, 3000),
    apkFileName: apkName,
    assetSize: apk?.size || 0,
    apkUrl: `${origin}/dl/${tag}/${apkName}`,
    githubUrl,
    releasesUrl: latest.html_url || `https://github.com/${REPO}/releases`,
  };
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

async function handleDownload(request, pathname, selfOrigin) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  if (pathname === "/dl/latest.json") {
    return handleLatestJson(selfOrigin);
  }
  const match = pathname.match(DL_RE);
  if (!match) {
    return new Response("Not Found", { status: 404 });
  }
  const [, tag, file, fileVer] = match;
  if (fileVer && `v${fileVer}` !== tag) {
    return new Response("Not Found", { status: 404 });
  }

  const upstreamUrl = `https://github.com/${REPO}/releases/download/${tag}/${file}`;
  const reqHeaders = new Headers({ "User-Agent": "CLess-Website-Download/1.0" });
  const range = request.headers.get("range");
  if (range) reqHeaders.set("Range", range);

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers: reqHeaders,
      redirect: "follow",
      cf: {
        cacheEverything: !range,
        cacheTtlByStatus: { "200-299": 86400, "404": 60 },
      },
    });
  } catch {
    return new Response("Upstream fetch failed", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (!upstream.ok && upstream.status !== 206) {
    return new Response(
      upstream.status === 404 ? "Release asset not found or not published yet" : "Upstream error",
      { status: upstream.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } }
    );
  }

  const resHeaders = new Headers();
  for (const key of ["content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const val = upstream.headers.get(key);
    if (val) resHeaders.set(key, val);
  }
  resHeaders.set("Content-Type", contentTypeFor(file));
  resHeaders.set("Content-Disposition", `attachment; filename="${file}"`);
  resHeaders.set("Cache-Control", "public, max-age=86400");
  resHeaders.set("X-CLess-Source", "cf-pages-dl");

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  });
}

export default {
  async fetch(request, env) {
    let url;
    try {
      url = new URL(request.url);
    } catch {
      return jsonError("Bad Request", 400);
    }
    if (url.pathname === "/api/chat") {
      return handleApiChat(request, url.origin, env);
    }
    if (url.pathname.startsWith("/api/")) {
      return jsonError("Not Found", 404);
    }
    if (url.pathname.startsWith("/dl/")) {
      return handleDownload(request, url.pathname, url.origin);
    }
    return env.ASSETS.fetch(request);
  },
};
