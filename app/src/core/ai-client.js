// AI HTTP 协议与跨域路由适配层（零 Vue/存储依赖，支持 App 直连、PWA 同域转发与 response_format 降级重试）
import { extractJsonObject } from "./ai-context.js";

// 已知禁止浏览器 CORS 跨域直连的官方域名（网页端直接走同域 /api/chat 透明转发，减少一次无效预检）
export const KNOWN_NO_CORS_HOSTS = new Set(["api.deepseek.com"]);

export function normalizeApiBase(raw) {
  return String(raw || "https://api.deepseek.com").trim().replace(/\/+$/, "");
}

export function buildChatUrl(apiBase) {
  const base = normalizeApiBase(apiBase);
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

export function isBrowserPwaEnv() {
  return typeof plus === "undefined" && typeof window !== "undefined" && /^https?:$/i.test(window.location?.protocol || "");
}

export function shouldPreferSameOriginProxy(targetUrl, isPwa = isBrowserPwaEnv()) {
  if (!isPwa) return false;
  try {
    const host = new URL(targetUrl).hostname.toLowerCase();
    return KNOWN_NO_CORS_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function sendUniJsonPost(url, header, body, timeout = 60000) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: "POST",
      header,
      data: body,
      timeout,
      success: (res) => {
        if (res.statusCode !== 200) {
          const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data || "");
          const err = new Error(`API ${res.statusCode}: ${detail.slice(0, 140)}`);
          err.status = res.statusCode;
          reject(err);
          return;
        }
        resolve(res.data);
      },
      fail: (err) => {
        const rawMsg = String(err?.errMsg || "未知错误");
        const isTimeout = /timeout/i.test(rawMsg);
        const e = new Error(isTimeout ? "请求超时，请检查网络或稍后重试" : `网络请求失败：${rawMsg}`);
        e.isNetworkFail = !isTimeout;
        reject(e);
      },
    });
  });
}

export async function requestChatCompletion(cfg, body, timeout = 60000, deps = {}) {
  const send = deps.send || sendUniJsonPost;
  const isPwa = deps.isPwa !== undefined ? deps.isPwa : isBrowserPwaEnv();
  const targetUrl = buildChatUrl(cfg.apiBase);
  const directHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  const proxyHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
    "X-CLess-Target": targetUrl,
  };

  // App 端永远 100% 直连，不经任何转发
  if (!isPwa) {
    return await send(targetUrl, directHeaders, body, timeout);
  }

  // 网页 / iPhone PWA 端：已知禁 CORS 接口优先同域透传；其余先直连、遇浏览器跨域拦截再自动切同域透传
  if (shouldPreferSameOriginProxy(targetUrl, isPwa)) {
    try {
      return await send("/api/chat", proxyHeaders, body, timeout);
    } catch (proxyErr) {
      if (proxyErr?.status === 400) {
        throw new Error("当前转发服务仅支持主流 AI 服务商的接口，请在设置页改用受支持的接口地址，或通过安卓 App 直连使用");
      }
      if (proxyErr?.status === 404 || proxyErr?.status === 405) {
        throw new Error("当前网页环境未启用跨域转发服务，请通过官方网址或安卓 App 使用 AI 改课");
      }
      throw proxyErr;
    }
  }

  try {
    return await send(targetUrl, directHeaders, body, timeout);
  } catch (err) {
    if (!err?.isNetworkFail) throw err;
    try {
      return await send("/api/chat", proxyHeaders, body, timeout);
    } catch (proxyErr) {
      if (proxyErr?.status === 400) {
        throw new Error("该 AI 接口不在网页转发服务的支持列表内，请在设置页改用主流服务商接口，或通过安卓 App 直连使用");
      }
      if (proxyErr?.status === 404 || proxyErr?.status === 405) {
        throw new Error("该 AI 接口不支持网页直接跨域访问，请通过官方网址或安卓 App 使用");
      }
      throw proxyErr;
    }
  }
}

// 兼容不支持 response_format 的第三方中转/开源模型：400/422 报错时自动剥离该字段重发一次
export async function requestJsonChatCompletion(cfg, body, timeout = 60000, deps = {}) {
  let data;
  try {
    data = await requestChatCompletion(cfg, { ...body, response_format: { type: "json_object" } }, timeout, deps);
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    const rejectJsonMode = (err?.status === 400 || err?.status === 422) &&
      (/response_format|json_object|unsupported|invalid|unknown|not support|不支持|参数错误/.test(msg));
    if (!rejectJsonMode) throw err;
    data = await requestChatCompletion(cfg, body, timeout, deps);
  }
  if (typeof data === "string") {
    const raw = data.trim();
    if (!raw) {
      const err = new Error("AI 接口返回空响应");
      err.code = "EMPTY_AI_RESPONSE";
      throw err;
    }
    try {
      data = JSON.parse(raw);
    } catch {
      const err = new Error(`AI 接口返回非 JSON 内容：${raw.slice(0, 120)}`);
      err.code = "INVALID_AI_RESPONSE";
      throw err;
    }
  }
  if (data && data.error) {
    const detail = typeof data.error === "string" ? data.error : (data.error.message || JSON.stringify(data.error));
    throw new Error("AI 接口返回错误：" + String(detail).slice(0, 140));
  }
  const msgObj = data?.choices?.[0]?.message;
  const content = typeof msgObj?.content === "string"
    ? msgObj.content
    : Array.isArray(msgObj?.content)
      ? msgObj.content.map(p => (typeof p === "string" ? p : p?.text || "")).join("\n")
      : "";
  return extractJsonObject(content);
}
