// AI 解析服务：调大模型把自然语言转成结构化调整指令、临时事项、撤销或查课答复
import {
  getEffectiveAiConfig,
  getSettingsSnapshot,
  loadBases,
  loadAdjustments,
} from "./timetable.js";
import { buildAiScheduleContext, extractJsonObject } from "../core/ai-context.js";
import { buildAiMessages, runAiTurn, evaluateAiInstruction } from "../core/ai-orchestrator.js";

function normalizeApiBase(raw) {
  return String(raw || "https://api.deepseek.com").trim().replace(/\/+$/, "");
}

function buildChatUrl(apiBase) {
  const base = normalizeApiBase(apiBase);
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

function isBrowserPwaEnv() {
  return typeof plus === "undefined" && typeof window !== "undefined" && /^https?:$/i.test(window.location?.protocol || "");
}

// 已知禁止浏览器 CORS 跨域直连的官方域名（网页端直接走同域 /api/chat 透明转发，减少一次无效预检）
const KNOWN_NO_CORS_HOSTS = new Set(["api.deepseek.com"]);

function shouldPreferSameOriginProxy(targetUrl) {
  if (!isBrowserPwaEnv()) return false;
  try {
    const host = new URL(targetUrl).hostname.toLowerCase();
    return KNOWN_NO_CORS_HOSTS.has(host);
  } catch {
    return false;
  }
}

function sendRawRequest(url, header, body, timeout = 60000) {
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

export async function requestChat(cfg, body, timeout = 60000) {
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
  if (!isBrowserPwaEnv()) {
    return await sendRawRequest(targetUrl, directHeaders, body, timeout);
  }

  // 网页 / iPhone PWA 端：已知禁 CORS 接口优先同域透传；其余先直连、遇浏览器跨域拦截再自动切同域透传
  if (shouldPreferSameOriginProxy(targetUrl)) {
    try {
      return await sendRawRequest("/api/chat", proxyHeaders, body, timeout);
    } catch (proxyErr) {
      if (proxyErr?.status === 404 || proxyErr?.status === 405) {
        throw new Error("当前网页环境未启用跨域转发服务，请通过官方网址或安卓 App 使用 AI 改课");
      }
      throw proxyErr;
    }
  }

  try {
    return await sendRawRequest(targetUrl, directHeaders, body, timeout);
  } catch (err) {
    if (!err?.isNetworkFail) throw err;
    try {
      return await sendRawRequest("/api/chat", proxyHeaders, body, timeout);
    } catch (proxyErr) {
      if (proxyErr?.status === 404 || proxyErr?.status === 405) {
        throw new Error("该 AI 接口不支持网页直接跨域访问，请通过官方网址或安卓 App 使用");
      }
      throw proxyErr;
    }
  }
}

// 兼容不支持 response_format 的第三方中转/开源模型：400/422 报错时自动剥离该字段重发一次
export async function requestJsonChat(cfg, body, timeout = 60000) {
  let data;
  try {
    data = await requestChat(cfg, { ...body, response_format: { type: "json_object" } }, timeout);
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    const rejectJsonMode = (err?.status === 400 || err?.status === 422) &&
      (/response_format|json_object|unsupported|invalid|unknown|not support|不支持|参数错误/.test(msg));
    if (!rejectJsonMode) throw err;
    data = await requestChat(cfg, body, timeout);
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

export function requireAiConfig() {
  const cfg = getEffectiveAiConfig();
  if (!cfg.apiKey) {
    const err = new Error("未配置 AI 密钥，请先在设置页填写 API Key");
    err.code = "NO_API_KEY";
    throw err;
  }
  return cfg;
}

// 兼容旧签名：parsePhrase(phrase, currentWeek, extra) — extra 支持传 history 实现真多轮对话
export async function parsePhrase(phrase, currentWeek, extra = null) {
  const cfg = requireAiConfig();
  const settings = extra?.settings || getSettingsSnapshot();
  const bases = extra?.bases || loadBases();
  const adjustments = extra?.adjustments || loadAdjustments();
  const contextText = buildAiScheduleContext(bases, adjustments, settings, currentWeek, extra?.todayStr);
  const messages = buildAiMessages(contextText, phrase, extra?.history || []);

  return await requestJsonChat(cfg, {
    model: cfg.model,
    messages,
    temperature: 0,
  });
}

// 统一编排入口（供页面薄接入：自动处理真多轮追问、二次定位、跨周冲突预演、撤销与确认文案）
export async function runScheduleAi(phrase, viewWeek, extra = null) {
  const cfg = requireAiConfig();
  const state = {
    settings: extra?.settings || getSettingsSnapshot(),
    bases: extra?.bases || loadBases(),
    adjustments: extra?.adjustments || loadAdjustments(),
    viewWeek,
  };
  return await runAiTurn({
    phrase,
    history: extra?.history || [],
    state,
    todayStr: extra?.todayStr,
    pickedTargetId: extra?.pickedTargetId || null,
    pickedSwapId: extra?.pickedSwapId || null,
    callModel: (messages) => requestJsonChat(cfg, {
      model: cfg.model,
      messages,
      temperature: 0,
    }),
  });
}

export { evaluateAiInstruction };

export async function testAiConnection(overrideCfg = null) {
  const baseCfg = getEffectiveAiConfig();
  const cfg = overrideCfg
    ? {
        apiKey: String(overrideCfg.apiKey || "").trim() || baseCfg.apiKey,
        apiBase: normalizeApiBase(overrideCfg.apiBase || baseCfg.apiBase || "https://api.deepseek.com"),
        model: String(overrideCfg.model || baseCfg.model || "deepseek-chat").trim(),
      }
    : baseCfg;
  if (!cfg.apiKey) throw new Error("请先填入 API Key");
  await requestChat(cfg, {
    model: cfg.model,
    messages: [{ role: "user", content: "回复 OK" }],
    max_tokens: 5,
    temperature: 0,
  }, 20000);
  return true;
}
