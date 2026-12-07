// 本地存储与备份统一版本迁移层（零框架依赖，幂等升级，防跨版本字段演进丢失用户课表）
import {
  MAX_SECTIONS_COUNT,
  STORAGE_SCHEMA_VERSION,
  VALID_ADJ_TYPES,
  VALID_SCOPE_KINDS,
  VALID_ENTRY_KINDS,
} from "./constants.js";
import {
  clampInt,
  normalizeSettings,
  makeWeeksClamped,
  courseColorIndex,
} from "./time.js";
import { pruneRevertedAdjustments } from "./engine.js";

export function sanitizeStoredBase(raw, index = 0, totalWeeks = 19, now = Date.now()) {
  if (!raw || typeof raw !== "object") return null;
  const s1 = clampInt(raw.startSection, 1, MAX_SECTIONS_COUNT, 1);
  const s2 = clampInt(raw.endSection, s1, MAX_SECTIONS_COUNT, s1);
  const weeks = typeof raw.weeks === "string" && /^[01]+$/.test(raw.weeks)
    ? raw.weeks
    : makeWeeksClamped(totalWeeks, Array.isArray(raw.weeks) ? raw.weeks : []);
  const course = String(raw.course || "未命名课程");
  return {
    ...raw,
    id: raw.id || `b${index + 1}-${now}`,
    course,
    teacher: String(raw.teacher || ""),
    location: String(raw.location || ""),
    note: String(raw.note || ""),
    weekday: clampInt(raw.weekday, 1, 7, 1),
    startSection: s1,
    endSection: s2,
    weeks,
    source: raw.source === "manual" ? "manual" : "import",
    kind: VALID_ENTRY_KINDS.has(raw.kind) ? raw.kind : "course",
    colorIndex: Number.isInteger(raw.colorIndex) ? raw.colorIndex : courseColorIndex(course),
  };
}

export function sanitizeStoredAdjustments(list) {
  if (!Array.isArray(list)) return [];
  const valid = list.filter(a =>
    a && typeof a === "object" &&
    VALID_ADJ_TYPES.has(a.type) &&
    (a.status === "active" || a.status === "reverted") &&
    a.scope && VALID_SCOPE_KINDS.has(a.scope.kind)
  );
  return pruneRevertedAdjustments(valid);
}

// 幂等迁移入口：支持老版本无 schemaVersion（视为 0）平滑升至 STORAGE_SCHEMA_VERSION
export function migrateStorageSnapshot(snapshot = {}) {
  const rawVer = Number(snapshot?.schemaVersion);
  const fromVersion = Number.isInteger(rawVer) && rawVer >= 0 ? rawVer : 0;

  const settings = normalizeSettings(snapshot?.settings);
  const rawBases = Array.isArray(snapshot?.bases) ? snapshot.bases : [];
  const bases = rawBases
    .map((b, i) => sanitizeStoredBase(b, i, settings.totalWeeks, 0))
    .filter(Boolean);
  const adjustments = sanitizeStoredAdjustments(snapshot?.adjustments);

  // 未来若升至 v2（例如多学期 / 多模型配置升级），按 fromVersion < 2 逐级顺序追加迁移步骤
  const migrated = fromVersion < STORAGE_SCHEMA_VERSION;
  return {
    schemaVersion: Math.max(fromVersion, STORAGE_SCHEMA_VERSION),
    fromVersion,
    migrated,
    settings,
    bases,
    adjustments,
  };
}
