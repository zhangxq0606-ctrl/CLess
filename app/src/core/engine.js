// 课表合并、周求值引擎、冲突分栏、调整修剪与备份校验（零框架依赖）
import {
  MAX_SECTIONS_COUNT,
  MAX_TOTAL_WEEKS,
  MAX_REVERTED_ADJUSTMENTS,
  STORAGE_SCHEMA_VERSION,
  VALID_ADJ_TYPES,
  VALID_SCOPE_KINDS,
  VALID_ENTRY_KINDS,
} from "./constants.js";
import {
  clampInt,
  normalizeSettings,
  makeWeeksClamped,
  bitAt,
  parseWeeksInput,
  effectiveWeeks,
  courseColorIndex,
  pickCourseColorIndex,
} from "./time.js";

export const ENGINE_ERROR_CODES = Object.freeze({
  MISSING_TARGET: "MISSING_TARGET",
  SESSION_NOT_FOUND: "SESSION_NOT_FOUND",
  AMBIGUOUS_SESSION: "AMBIGUOUS_SESSION",
  INVALID_BACKUP: "INVALID_BACKUP",
});

function createEngineError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// ---------- 导入清洗、去重 + 相邻节次合并 ----------
export function mergeImportedCourses(list, options = {}) {
  const maxSection = clampInt(options?.maxSection, 1, MAX_SECTIONS_COUNT, MAX_SECTIONS_COUNT);
  const slotMap = new Map();
  for (const c of list || []) {
    if (!c || typeof c !== "object") continue;
    const course = String(c.course || "").trim();
    const weekday = Number(c.weekday);
    const startSection = Number(c.startSection);
    const endSection = Number(c.endSection);
    if (!course || !Number.isInteger(weekday) || weekday < 1 || weekday > 7) continue;
    if (!Number.isInteger(startSection) || !Number.isInteger(endSection) || startSection < 1 || endSection < startSection || startSection > maxSection) continue;
    const clampedEnd = Math.min(endSection, maxSection);
    const rawWeeks = Array.isArray(c.weeks)
      ? c.weeks
      : typeof c.weeks === "string"
        ? parseWeeksInput(c.weeks, MAX_TOTAL_WEEKS)
        : [];
    const weeks = [...new Set(rawWeeks.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= MAX_TOTAL_WEEKS))].sort((a, b) => a - b);
    if (weeks.length === 0) continue;
    const teacher = String(c.teacher || "").trim();
    const location = String(c.location || "").trim();
    const note = String(c.note || "").trim();
    const key = [course, weekday, startSection, clampedEnd, teacher, location].join("|");
    if (slotMap.has(key)) {
      const prev = slotMap.get(key);
      prev.weeks = [...new Set([...prev.weeks, ...weeks])].sort((a, b) => a - b);
    } else {
      slotMap.set(key, {
        course,
        teacher,
        location,
        weekday,
        startSection,
        endSection: clampedEnd,
        weeks,
        note,
      });
    }
  }
  const sorted = [...slotMap.values()].sort(
    (a, b) => a.weekday - b.weekday || a.course.localeCompare(b.course) || a.startSection - b.startSection
  );
  const merged = [];
  for (const cur of sorted) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.weekday === cur.weekday &&
      prev.course === cur.course &&
      prev.teacher === cur.teacher &&
      prev.location === cur.location &&
      prev.endSection + 1 === cur.startSection &&
      prev.weeks.join(",") === cur.weeks.join(",")
    ) {
      prev.endSection = cur.endSection;
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

// ---------- 重导合并（保护手动加课与未失效调整） ----------
export function applyImportMerge(existingBases, existingAdjustments, importedCourses, settings, mode = "merge") {
  const total = settings.totalWeeks;
  const now = Date.now();
  const keptManual = mode === "overwrite"
    ? []
    : (existingBases || [])
      .filter(b => b.source === "manual")
      .map(b => ({ ...b, colorIndex: b.colorIndex ?? courseColorIndex(b.course) }));
  const assignedPool = [...keptManual];
  const nextImported = mergeImportedCourses(importedCourses).map((c, i) => {
    const colorIndex = pickCourseColorIndex(c.course, assignedPool);
    const item = {
      id: `b${i + 1}-${now}`,
      course: c.course,
      teacher: c.teacher || "",
      location: c.location || "",
      note: c.note || "",
      weekday: c.weekday,
      startSection: c.startSection,
      endSection: c.endSection,
      weeks: makeWeeksClamped(total, c.weeks),
      source: "import",
      colorIndex,
    };
    assignedPool.push(item);
    return item;
  });

  if (mode === "overwrite") {
    return {
      bases: nextImported,
      adjustments: [],
      summary: { imported: nextImported.length, keptManual: 0, keptAdjustments: 0, droppedAdjustments: (existingAdjustments || []).length },
    };
  }

  const oldById = new Map((existingBases || []).map(b => [b.id, b]));
  const nextBases = [...nextImported, ...keptManual];

  const matchNewId = (oldId) => {
    if (!oldId) return null;
    if (String(oldId).startsWith("add:")) return oldId;
    if (keptManual.some(m => m.id === oldId)) return oldId;
    const old = oldById.get(oldId);
    if (!old) return null;
    const hit = nextImported.find(n => n.course === old.course && n.weekday === old.weekday && n.startSection === old.startSection)
      || nextImported.find(n => n.course === old.course && n.weekday === old.weekday);
    return hit ? hit.id : null;
  };

  const keptAdjustments = [];
  let droppedAdjustments = 0;
  for (const a of existingAdjustments || []) {
    if (a.status !== "active") continue;
    if (a.type === "add") {
      keptAdjustments.push(a);
      continue;
    }
    const newTargetId = matchNewId(a.target?.sessionId);
    if (!newTargetId) {
      droppedAdjustments++;
      continue;
    }
    if (a.type === "swap") {
      const newSwapId = matchNewId(a.swapWith?.sessionId);
      if (!newSwapId) { droppedAdjustments++; continue; }
      keptAdjustments.push({ ...a, target: { sessionId: newTargetId }, swapWith: { sessionId: newSwapId } });
    } else {
      keptAdjustments.push({ ...a, target: { sessionId: newTargetId } });
    }
  }

  return {
    bases: nextBases,
    adjustments: keptAdjustments,
    summary: {
      imported: nextImported.length,
      keptManual: keptManual.length,
      keptAdjustments: keptAdjustments.length,
      droppedAdjustments,
    },
  };
}

// ---------- 已撤销历史调整轻量修剪（防长期积累膨胀，永不裁 active） ----------
export function pruneRevertedAdjustments(adjustments, maxReverted = MAX_REVERTED_ADJUSTMENTS) {
  const list = Array.isArray(adjustments) ? adjustments : [];
  const cap = Math.max(0, Number.isFinite(Number(maxReverted)) ? Math.floor(Number(maxReverted)) : MAX_REVERTED_ADJUSTMENTS);
  let revertedTotal = 0;
  for (const a of list) if (a && a.status === "reverted") revertedTotal++;
  if (revertedTotal <= cap) return list;

  let toDrop = revertedTotal - cap;
  const out = [];
  for (const a of list) {
    if (a && a.status === "reverted" && toDrop > 0) {
      toDrop--;
      continue;
    }
    out.push(a);
  }
  return out;
}

// ---------- 生效课表求值（纯函数） ----------
export function adjustmentHits(adj, week, totalWeeks) {
  return adj.status === "active" && bitAt(effectiveWeeks(adj, totalWeeks), week);
}

export function resolveWeek(bases, adjustments, settings, week) {
  const totalWeeks = settings?.totalWeeks ?? 19;
  const normalizedBases = (bases || []).map(b => ({
    ...b,
    source: b.source || "import",
    kind: VALID_ENTRY_KINDS.has(b.kind) ? b.kind : "course",
    colorIndex: b.colorIndex ?? courseColorIndex(b.course),
  }));

  const sessions = normalizedBases
    .filter(b => bitAt(b.weeks, week))
    .map(b => ({
      id: b.id,
      course: b.course,
      teacher: b.teacher || "",
      location: b.location || "",
      note: b.note || "",
      weekday: b.weekday,
      startSection: b.startSection,
      endSection: b.endSection,
      weeks: b.weeks,
      source: b.source,
      kind: b.kind,
      colorIndex: b.colorIndex,
      from: "base",
    }));

  const hits = (adjustments || []).filter(a => adjustmentHits(a, week, totalWeeks));
  for (const a of hits) {
    if (a.type === "cancel") {
      const t = tryFindSession(sessions, a.target);
      if (!t) continue;
      removeSession(sessions, t);
    } else if (a.type === "reschedule") {
      const t = tryFindSession(sessions, a.target);
      if (!t) continue;
      Object.assign(t, pickChange(a.change));
      t.from = `adj:${a.id}`;
    } else if (a.type === "add") {
      const wd = Number(a.change?.weekday);
      const s1 = Number(a.change?.startSection);
      const s2 = Number(a.change?.endSection);
      if (!Number.isInteger(wd) || wd < 1 || wd > 7 || !Number.isInteger(s1) || !Number.isInteger(s2) || s1 < 1 || s2 < s1) continue;
      const entryKind = VALID_ENTRY_KINDS.has(a.target?.kind)
        ? a.target.kind
        : VALID_ENTRY_KINDS.has(a.change?.kind) ? a.change.kind : "course";
      const courseName = a.target?.course || (entryKind === "event" ? "临时事项" : "加课");
      sessions.push({
        id: `add:${a.id}`,
        adjId: a.id,
        course: courseName,
        teacher: a.target?.teacher || "",
        location: a.change.location || "",
        note: a.target?.note || "",
        weekday: wd,
        startSection: s1,
        endSection: s2,
        weeks: null,
        source: "ai",
        kind: entryKind,
        colorIndex: pickCourseColorIndex(courseName, normalizedBases),
        from: `adj:${a.id}`,
      });
    } else if (a.type === "swap") {
      const t = tryFindSession(sessions, a.target);
      const w = t ? tryFindSession(sessions, a.swapWith) : null;
      if (!t || !w) continue;
      const tOrig = pick(t);
      const wOrig = pick(w);
      Object.assign(t, wOrig);
      Object.assign(w, tOrig);
      t.from = `adj:${a.id}`;
      w.from = `adj:${a.id}`;
    }
  }

  const conflicts = detectConflicts(sessions);
  sessions.sort((x, y) => x.weekday - y.weekday || x.startSection - y.startSection);

  // 非本周课程（仅限基准课里本周位图为 0 的条目），严格与生效层隔离
  const nonCurrentSessions = normalizedBases
    .filter(b => !bitAt(b.weeks, week))
    .map(b => ({
      id: `non:${b.id}`,
      baseId: b.id,
      course: b.course,
      teacher: b.teacher || "",
      location: b.location || "",
      weekday: b.weekday,
      startSection: b.startSection,
      endSection: b.endSection,
      weeks: b.weeks,
      source: b.source,
      kind: b.kind,
      colorIndex: b.colorIndex,
      from: "non_current",
      isNonCurrent: true,
    }));

  return { sessions, nonCurrentSessions, conflicts };
}

function pick(c) { return { weekday: c.weekday, startSection: c.startSection, endSection: c.endSection, location: c.location }; }
function pickChange(ch) {
  const out = {};
  for (const k of ["weekday", "startSection", "endSection", "location"]) if (ch && ch[k] != null) out[k] = ch[k];
  return out;
}
function findSession(sessions, locator) {
  if (!locator) throw createEngineError(ENGINE_ERROR_CODES.MISSING_TARGET, "缺 target");
  if (locator.sessionId) {
    const t = sessions.find(s => s.id === locator.sessionId);
    if (!t) throw createEngineError(ENGINE_ERROR_CODES.SESSION_NOT_FOUND, `target 会话本周不存在: ${locator.sessionId}`);
    return t;
  }
  const cands = sessions.filter(s => (!locator.course || s.course.includes(locator.course)) && (!locator.weekday || s.weekday === locator.weekday));
  if (cands.length === 0) throw createEngineError(ENGINE_ERROR_CODES.SESSION_NOT_FOUND, `找不到目标课程: ${JSON.stringify(locator)}`);
  if (cands.length > 1) throw createEngineError(ENGINE_ERROR_CODES.AMBIGUOUS_SESSION, `目标不唯一（${cands.length} 条），应先反问: ${JSON.stringify(locator)}`);
  return cands[0];
}

function tryFindSession(sessions, locator) {
  try {
    return findSession(sessions, locator);
  } catch (e) {
    if (e?.code === ENGINE_ERROR_CODES.AMBIGUOUS_SESSION) throw e;
    return null;
  }
}
function removeSession(sessions, t) { const i = sessions.indexOf(t); if (i >= 0) sessions.splice(i, 1); }

// ---------- 冲突检测 ----------
export function detectConflicts(sessions) {
  const out = [];
  const byDay = new Map();
  for (const s of sessions) {
    if (!byDay.has(s.weekday)) byDay.set(s.weekday, []);
    byDay.get(s.weekday).push(s);
  }
  for (const [, list] of byDay) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [x, y] = [list[i], list[j]];
      if (x.startSection <= y.endSection && y.startSection <= x.endSection) out.push({ a: x, b: y });
    }
  }
  return out;
}

// ---------- 同格重叠并排布局（本周生效 > 非本周灰显） ----------
export function layoutDayColumns(activeList, nonCurrentList = [], showNonCurrent = false) {
  const active = assignOverlapColumns(activeList);
  if (!showNonCurrent || !nonCurrentList.length) return active;

  const filteredNon = nonCurrentList.filter(
    nc => !activeList.some(a => a.startSection <= nc.endSection && nc.startSection <= a.endSection)
  );
  const laidNon = assignOverlapColumns(filteredNon);
  return [...active, ...laidNon];
}

function assignOverlapColumns(list) {
  const items = [...list]
    .sort((a, b) => a.startSection - b.startSection || a.endSection - b.endSection)
    .map(s => ({ ...s, colIndex: 0, colCount: 1, hasConflict: false }));
  if (items.length === 0) return items;

  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    if (cluster.length <= 1) { cluster = []; return; }
    const colEnds = [];
    for (const item of cluster) {
      let placed = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] < item.startSection) { placed = c; colEnds[c] = item.endSection; break; }
      }
      if (placed === -1) { placed = colEnds.length; colEnds.push(item.endSection); }
      item.colIndex = placed;
      item.hasConflict = true;
    }
    const count = colEnds.length;
    for (const item of cluster) item.colCount = count;
    cluster = [];
  };

  for (const item of items) {
    if (cluster.length === 0 || item.startSection <= clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endSection);
    } else {
      flush();
      cluster.push(item);
      clusterEnd = item.endSection;
    }
  }
  flush();
  return items;
}

// ---------- 备份序列化与校验 ----------
export function exportBackupPayload(settings, bases, adjustments) {
  const safeSettings = normalizeSettings(settings);
  const { aiConfig: _omitted, ...exportedSettings } = safeSettings;
  return JSON.stringify({
    app: "kebiao-ai",
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: exportedSettings,
    bases: bases || [],
    adjustments: adjustments || [],
  }, null, 2);
}

export function parseBackupPayload(jsonText) {
  let obj;
  try { obj = JSON.parse(String(jsonText || "")); }
  catch { throw createEngineError(ENGINE_ERROR_CODES.INVALID_BACKUP, "剪贴板内容不是有效的 JSON 备份"); }
  if (!obj || obj.app !== "kebiao-ai" || !Array.isArray(obj.bases)) {
    throw createEngineError(ENGINE_ERROR_CODES.INVALID_BACKUP, "不是 kebiao-ai 课表备份格式");
  }
  const settings = normalizeSettings(obj.settings);
  const now = Date.now();
  const bases = obj.bases
    .filter(b => b && typeof b === "object")
    .map((b, i) => {
      const s1 = clampInt(b.startSection, 1, MAX_SECTIONS_COUNT, 1);
      const s2 = clampInt(b.endSection, s1, MAX_SECTIONS_COUNT, s1);
      const weeks = typeof b.weeks === "string" && /^[01]+$/.test(b.weeks)
        ? b.weeks
        : makeWeeksClamped(settings.totalWeeks, Array.isArray(b.weeks) ? b.weeks : []);
      return {
        id: b.id || `b${i + 1}-${now}`,
        course: String(b.course || "未命名课程"),
        teacher: String(b.teacher || ""),
        location: String(b.location || ""),
        note: String(b.note || ""),
        weekday: clampInt(b.weekday, 1, 7, 1),
        startSection: s1,
        endSection: s2,
        weeks,
        source: b.source === "manual" ? "manual" : "import",
        kind: VALID_ENTRY_KINDS.has(b.kind) ? b.kind : "course",
        colorIndex: Number.isInteger(b.colorIndex) ? b.colorIndex : courseColorIndex(b.course),
      };
    });
  const adjustments = (Array.isArray(obj.adjustments) ? obj.adjustments : [])
    .filter(a =>
      a && typeof a === "object" &&
      VALID_ADJ_TYPES.has(a.type) &&
      (a.status === "active" || a.status === "reverted") &&
      a.scope && VALID_SCOPE_KINDS.has(a.scope.kind)
    );
  return { settings, bases, adjustments };
}
