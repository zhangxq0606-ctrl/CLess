// AI 解析服务薄适配层：胶合本地 store 配置与纯逻辑 ai-client / ai-orchestrator
import {
  getEffectiveAiConfig,
  getSettingsSnapshot,
  loadBases,
  loadAdjustments,
} from "./timetable.js";
import { buildAiScheduleContext } from "../core/ai-context.js";
import { buildAiMessages, runAiTurn, evaluateAiInstruction } from "../core/ai-orchestrator.js";
import {
  normalizeApiBase,
  requestChatCompletion,
  requestJsonChatCompletion,
} from "../core/ai-client.js";

export async function requestChat(cfg, body, timeout = 60000) {
  return await requestChatCompletion(cfg, body, timeout);
}

export async function requestJsonChat(cfg, body, timeout = 60000) {
  return await requestJsonChatCompletion(cfg, body, timeout);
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
