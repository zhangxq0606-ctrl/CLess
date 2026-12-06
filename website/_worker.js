// CLess Cloudflare Pages Worker（复用 PodDesk 同域下载转发模式 + 增补安全受限的 PWA /api/chat 跨域透传）
const REPO = "zhangxq0606-ctrl/CLess";
const DL_RE = /^\/dl\/(v\d+\.\d+\.\d+)\/(CLess_(\d+\.\d+\.\d+)\.apk|SHA256SUMS\.txt)$/;
const ALLOWED_ORIGINS = new Set([
  "https://cless.captainxq.me",
  "https://cless.pages.dev",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);
const MAX_CHAT_BODY_BYTES = 256 * 1024;

function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

function validateChatTarget(raw) {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (isPrivateHost(u.hostname)) return null;
  if (!/\/chat\/completions$/i.test(u.pathname)) return null;
  return u.toString();
}

function isAllowedOrigin(request, selfOrigin) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // 同源无 Origin 放行
  if (origin === selfOrigin || ALLOWED_ORIGINS.has(origin)) return true;
  // 允许 Cloudflare Pages 预览分支域名（*.cless.pages.dev）
  try {
    const u = new URL(origin);
    if (u.protocol === "https:" && u.hostname.endsWith(".cless.pages.dev")) return true;
  } catch {}
  return false;
}

async function handleApiChat(request, selfOrigin) {
  if (!isAllowedOrigin(request, selfOrigin)) {
    return new Response(JSON.stringify({ error: "Forbidden origin" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": request.headers.get("Origin") || selfOrigin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CLess-Target",
        "Access-Control-Max-Age": "86400",
      },
    });
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const target = validateChatTarget(request.headers.get("X-CLess-Target"));
  if (!target) {
    return new Response(JSON.stringify({ error: "Invalid X-CLess-Target (must be HTTPS /chat/completions)" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const auth = request.headers.get("Authorization");
  if (!auth || !/^Bearer\s+\S+/i.test(auth)) {
    return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
      status: 401,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const contentLen = Number(request.headers.get("Content-Length") || 0);
  if (contentLen > MAX_CHAT_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Payload too large" }), {
      status: 413,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const bodyBuf = await request.arrayBuffer();
  if (bodyBuf.byteLength > MAX_CHAT_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Payload too large" }), {
      status: 413,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth,
      },
      body: bodyBuf,
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Upstream AI endpoint unreachable" }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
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
  try { list = await upstream.json(); } catch {}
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
  const origin = selfOrigin || "https://cless.captainxq.me";
  const payload = {
    version: ver,
    tag,
    title: latest.name || `CLess ${tag}`,
    publishedAt: latest.published_at || "",
    notes: String(latest.body || "").slice(0, 3000),
    apkFileName: apkName,
    assetSize: apk?.size || 0,
    apkUrl: `${origin}/dl/${tag}/${apkName}`,
    mirrorUrl: `https://ghfast.top/${githubUrl}`,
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
    const url = new URL(request.url);
    if (url.pathname === "/api/chat") {
      return handleApiChat(request, url.origin);
    }
    if (url.pathname.startsWith("/dl/")) {
      return handleDownload(request, url.pathname, url.origin);
    }
    return env.ASSETS.fetch(request);
  },
};
