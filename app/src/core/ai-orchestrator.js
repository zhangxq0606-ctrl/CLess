// 纯逻辑 AI 编排引擎（零 Vue/uni 依赖，负责多轮上下文、指令评估、跨周冲突预演与确认文案生成）
import { WEEK_NAMES } from "./constants.js";
import { effectiveWeeks, bitAt, formatWeeksText, todayDateStr } from "./time.js";
import { resolveWeek } from "./engine.js";
import {
  buildAdjustmentFromInstruction,
  summarizeAdjustmentBrief,
} from "./ai-instruction.js";
import { AI_SYSTEM_PROMPT, buildAiScheduleContext } from "./ai-context.js";

const MAX_HISTORY_TURNS = 6; // 保留最近 3 轮 user+assistant 对话，避免上下文膨胀

export function createAiSession() {
  return {
    history: [],
    originalPhrase: "",
    lastInstruction: null,
    pickedTargetId: null,
  };
}

export function buildAiMessages(contextText, phrase, history = []) {
  const msgs = [{ role: "system", content: AI_SYSTEM_PROMPT }];
  const cleanHistory = Array.isArray(history)
    ? history
        .filter(m => m && (m.role === "user" || m.role === "assistant") && String(m.content || "").trim())
        .slice(-MAX_HISTORY_TURNS)
    : [];

  if (cleanHistory.length === 0) {
    msgs.push({ role: "user", content: `${contextText}\n用户说：「${phrase}」` });
    return msgs;
  }

  // 把最新课表快照放在首条用户消息前，保留真实多轮追问上下文（不再硬拼字符串）
  msgs.push({ role: "user", content: `${contextText}\n用户说：「${cleanHistory[0].content}」` });
  for (let i = 1; i < cleanHistory.length; i++) {
    msgs.push({ role: cleanHistory[i].role, content: String(cleanHistory[i].content) });
  }
  msgs.push({ role: "user", content: `用户补充：「${phrase}」` });
  return msgs;
}

function safeResolve(bases, adjustments, settings, week) {
  try {
    return resolveWeek(bases, adjustments, settings, week);
  } catch {
    return resolveWeek(bases, [], settings, week);
  }
}

export function collectImpactedWeeks(adjList, totalWeeks, fallbackWeek = 1) {
  const weekSet = new Set();
  for (const adj of adjList || []) {
    const bm = effectiveWeeks(adj, totalWeeks);
    let found = false;
    for (let w = 1; w <= totalWeeks; w++) {
      if (bitAt(bm, w)) { weekSet.add(w); found = true; }
    }
    if (!found && adj.anchorWeek) weekSet.add(adj.anchorWeek);
  }
  if (weekSet.size === 0) weekSet.add(fallbackWeek);
  return [...weekSet].sort((a, b) => a - b);
}

// 扫描所有受影响周次，精确回报新增冲突的周次与撞车课程名
export function previewAdjustmentConflicts(bases, adjustments, nextAdjList, settings, fallbackWeek = 1) {
  const totalWeeks = settings?.totalWeeks || 19;
  const weeks = collectImpactedWeeks(nextAdjList, totalWeeks, fallbackWeek);
  const findings = [];
  for (const w of weeks) {
    const before = safeResolve(bases, adjustments, settings, w);
    const after = resolveWeek(bases, [...(adjustments || []), ...nextAdjList], settings, w);
    if (after.conflicts.length > before.conflicts.length) {
      const beforePairs = new Set(before.conflicts.map(p => [p.a.id, p.b.id].sort().join("|")));
      const newPairs = after.conflicts.filter(p => !beforePairs.has([p.a.id, p.b.id].sort().join("|")));
      const pairNames = (newPairs.length ? newPairs : after.conflicts)
        .slice(0, 2)
        .map(p => `「${p.a.course}」与「${p.b.course}」`);
      findings.push({ week: w, count: after.conflicts.length, pairNames });
    }
  }
  if (findings.length === 0) return { hasConflict: false, warning: "", findings: [] };
  const first = findings[0];
  const more = findings.length > 1 ? `（共涉及 ${findings.length} 个周次）` : "";
  const detail = first.pairNames.length ? `：${first.pairNames.join("、")}` : "";
  return {
    hasConflict: true,
    warning: `提醒：调整后第 ${first.week} 周有课程重叠${detail}${more}，确认后将并排显示`,
    findings,
  };
}

export function describePlan(ins, built, bases, adjustments, settings) {
  if (built.isRevert) {
    const targets = built.revertTargets || [];
    const lines = targets.map(a => `撤销：${summarizeAdjustmentBrief(a, bases, adjustments, settings)}`);
    return lines.length ? lines : ["撤销选中的调课记录"];
  }

  const adjList = built.adjustments || (built.adjustment ? [built.adjustment] : []);
  if (!adjList.length) return [];

  const lookupName = (sid, fallback = "课程") => {
    if (!sid) return fallback;
    const hitBase = (bases || []).find(b => b.id === sid);
    if (hitBase) return hitBase.course;
    if (String(sid).startsWith("add:")) {
      const hitAdj = (adjustments || []).find(a => a.id === String(sid).slice(4));
      if (hitAdj?.target?.course) return hitAdj.target.course;
    }
    return fallback;
  };

  if (adjList.length === 2 && adjList[0].type === "cancel" && adjList[1].type === "add") {
    const [cAdj, aAdj] = adjList;
    const courseName = aAdj.target?.course || lookupName(cAdj.target?.sessionId, "课程");
    return [
      `跨周调课：${courseName}`,
      `原时段：取消第 ${cAdj.anchorWeek} 周原课`,
      `新时段：第 ${aAdj.anchorWeek} 周 ${WEEK_NAMES[aAdj.change.weekday - 1]} 第${aAdj.change.startSection}-${aAdj.change.endSection}节${aAdj.change.location ? " · " + aAdj.change.location : ""}`,
    ];
  }

  const adj = adjList[0];
  const lookupEntryKind = (sid) => {
    if (adj.target?.kind === "event" || adj.change?.kind === "event") return "event";
    if (sid && String(sid).startsWith("add:")) {
      const hitAdj = (adjustments || []).find(a => a.id === String(sid).slice(4));
      if (hitAdj?.target?.kind === "event" || hitAdj?.change?.kind === "event") return "event";
    }
    return "course";
  };
  const isEvent = lookupEntryKind(adj.target?.sessionId) === "event";
  const noun = isEvent ? "事项" : "课程";
  const actMap = { reschedule: "调整", cancel: "取消", swap: "对调", add: `新增${noun}` };
  const targetCourse = lookupName(adj.target?.sessionId, ins.target?.course || adj.target?.course || noun);
  const lines = [];
  if (adj.type === "swap") {
    const swapCourse = lookupName(adj.swapWith?.sessionId, "另一门课");
    lines.push(`对调：「${targetCourse}」↔「${swapCourse}」`);
  } else if (adj.type === "add") {
    lines.push(`${actMap.add}：${targetCourse}`);
  } else {
    lines.push(`${actMap[adj.type] || "调整"}${noun}：${targetCourse}`);
  }
  if (adj.type === "reschedule" || adj.type === "add") {
    lines.push(`时段：${WEEK_NAMES[adj.change.weekday - 1]} 第${adj.change.startSection}-${adj.change.endSection}节${adj.change.location ? " · " + adj.change.location : ""}`);
  }
  const scopeDesc = adj.scope.kind === "from_now_on"
    ? `第 ${adj.scope.startWeek} 周起到学期末`
    : adj.scope.kind === "specific_weeks"
      ? formatWeeksText(adj.scope.weeks)
      : `仅第 ${adj.anchorWeek} 周`;
  lines.push(`范围：${scopeDesc}`);
  return lines;
}

// 评估单次模型输出，返回统一 UI 无关决策对象
export function evaluateAiInstruction(ins, state, options = {}) {
  const { bases = [], adjustments = [], settings, viewWeek = 1 } = state || {};
  const { pickedTargetId = null, pickedSwapId = null, originalPhrase = "" } = options;

  if (!ins || typeof ins !== "object") {
    return { status: "error", error: "指令格式无效" };
  }

  const normalizedIns = originalPhrase && !ins.originalPhrase
    ? { ...ins, originalPhrase }
    : ins;

  const amb = normalizedIns.ambiguity;
  const isAnsweredQuery = normalizedIns.action === "query" && Boolean(String(normalizedIns.reply || "").trim());
  if (amb && amb.detected && !isAnsweredQuery && !pickedTargetId) {
    return {
      status: "need_clarify",
      instruction: normalizedIns,
      question: amb.question || "请补充课程、星期或节次信息",
      originalPhrase: normalizedIns.originalPhrase || "",
    };
  }

  const built = buildAdjustmentFromInstruction(
    normalizedIns,
    bases,
    settings,
    viewWeek,
    pickedTargetId,
    pickedSwapId,
    adjustments
  );

  if (built.isQuery) {
    return { status: "query", reply: built.reply, instruction: normalizedIns };
  }
  if (built.needPickTarget) {
    return {
      status: "need_pick_target",
      instruction: normalizedIns,
      originalPhrase: normalizedIns.originalPhrase || "",
      candidates: built.needPickTarget,
    };
  }
  if (built.needPickSwap) {
    return {
      status: "need_pick_swap",
      instruction: normalizedIns,
      originalPhrase: normalizedIns.originalPhrase || "",
      pickedTarget: built.pickedTarget,
      candidates: built.needPickSwap,
    };
  }
  if (built.needPickRevert) {
    return {
      status: "need_pick_revert",
      instruction: normalizedIns,
      originalPhrase: normalizedIns.originalPhrase || "",
      candidates: built.needPickRevert,
    };
  }
  if (built.error) {
    return { status: "error", error: built.error, instruction: normalizedIns };
  }
  if (built.isRevert) {
    return {
      status: "confirm_revert",
      instruction: normalizedIns,
      revertIds: built.revertIds,
      revertTargets: built.revertTargets,
      lines: describePlan(normalizedIns, built, bases, adjustments, settings),
    };
  }

  const adjList = built.adjustments || (built.adjustment ? [built.adjustment] : []);
  if (!adjList.length) {
    return { status: "error", error: "未生成有效调整", instruction: normalizedIns };
  }

  const conflict = previewAdjustmentConflicts(bases, adjustments, adjList, settings, viewWeek);
  return {
    status: "confirm",
    instruction: normalizedIns,
    adjustments: adjList,
    lines: describePlan(normalizedIns, built, bases, adjustments, settings),
    conflictWarning: conflict.warning,
    conflicts: conflict.findings,
  };
}

// 完整单步异步编排（供 ai.js、test-phrases.mjs 与离线 Mock 单测共用）
export async function runAiTurn({
  phrase,
  history = [],
  state,
  callModel,
  todayStr = todayDateStr(),
  pickedTargetId = null,
  pickedSwapId = null,
}) {
  const cleanPhrase = String(phrase || "").trim();
  if (!cleanPhrase) return { status: "error", error: "先输入一句话", nextHistory: history };
  if (typeof callModel !== "function") throw new Error("缺少 callModel 调用实现");

  const { bases = [], adjustments = [], settings, viewWeek = 1 } = state || {};
  const contextText = buildAiScheduleContext(bases, adjustments, settings, viewWeek, todayStr);
  const messages = buildAiMessages(contextText, cleanPhrase, history);

  const ins = await callModel(messages);
  const firstUserMsg = history.find(m => m.role === "user")?.content || cleanPhrase;
  const fullPhrase = history.length > 0 ? `${firstUserMsg}（补充：${cleanPhrase}）` : cleanPhrase;
  const result = evaluateAiInstruction(ins, state, {
    pickedTargetId,
    pickedSwapId,
    originalPhrase: fullPhrase,
  });

  const nextHistory = result.status === "need_clarify"
    ? [...history, { role: "user", content: cleanPhrase }, { role: "assistant", content: result.question }].slice(-MAX_HISTORY_TURNS)
    : [];

  return { ...result, nextHistory, messages };
}
