// 课表响应式状态与版本化本地分键存储（uni-app Vue3）
import { ref, computed, watch } from "vue";
import {
  normalizeSettings,
  createDefaultSettings,
  todayDateStr,
  weekFromDate,
  pickCourseColorIndex,
  resolveWeek,
  resolveActiveTheme,
  exportBackupPayload,
  parseBackupPayload,
  makeWeeksClamped,
  pruneRevertedAdjustments,
  migrateStorageSnapshot,
} from "../core/schedule.js";
import {
  detectSystemDark,
  subscribeSystemDarkChange,
  syncStatusBarStyle,
  syncBootSplashFlag,
  syncNativeBackground,
} from "./native-theme.js";
import keyConfig from "./key.local.js";

export const STORAGE_KEYS = Object.freeze({
  SCHEMA_VERSION: "kb_schema_version",
  SETTINGS: "kb_settings",
  BASES: "kb_bases",
  ADJUSTMENTS: "kb_adjustments",
});

export const APP_VERSION = "v0.2.0";
export { WEEK_NAMES } from "../core/schedule.js";

function readStorage(key) {
  try { return uni.getStorageSync(key); } catch { return null; }
}

function writeStorage(key, val) {
  try {
    uni.setStorageSync(key, val);
  } catch (e) {
    throw new Error(`本地保存失败（${key}）：${e?.message || "存储空间不足或权限受限"}`);
  }
}

function writeStorageBestEffort(key, val) {
  try {
    uni.setStorageSync(key, val);
  } catch {
    /* 启动期迁移回写受限时保留内存已迁移结果，不阻断首屏 */
  }
}

function loadInitialSnapshot() {
  const rawVer = readStorage(STORAGE_KEYS.SCHEMA_VERSION);
  const rawSettings = readStorage(STORAGE_KEYS.SETTINGS);
  const rawBases = readStorage(STORAGE_KEYS.BASES);
  const rawAdjustments = readStorage(STORAGE_KEYS.ADJUSTMENTS);
  const hasAnyStored = Boolean(rawSettings || (Array.isArray(rawBases) && rawBases.length) || (Array.isArray(rawAdjustments) && rawAdjustments.length));

  const result = migrateStorageSnapshot({
    schemaVersion: rawVer,
    settings: rawSettings,
    bases: rawBases,
    adjustments: rawAdjustments,
  });

  syncBootSplashFlag(result.settings.showSplash);

  // 老版本本地存储首次升级或新安装落盘显式版本号（幂等）
  if (result.migrated) {
    writeStorageBestEffort(STORAGE_KEYS.SCHEMA_VERSION, result.schemaVersion);
    if (hasAnyStored) {
      writeStorageBestEffort(STORAGE_KEYS.SETTINGS, result.settings);
      writeStorageBestEffort(STORAGE_KEYS.BASES, result.bases);
      writeStorageBestEffort(STORAGE_KEYS.ADJUSTMENTS, result.adjustments);
    }
  }
  return result;
}

const initialSnapshot = loadInitialSnapshot();

// 单例响应式状态，跨页面（首页 / 导入 / 设置）自动同步
const settingsRef = ref(initialSnapshot.settings);
const basesRef = ref(initialSnapshot.bases);
const adjustmentsRef = ref(initialSnapshot.adjustments);
const systemIsDarkRef = ref(detectSystemDark());
const todayStrRef = ref(todayDateStr());

const activeThemeComputed = computed(() => resolveActiveTheme(settingsRef.value, systemIsDarkRef.value));
const currentWeekInfoComputed = computed(() => weekFromDate(settingsRef.value, todayStrRef.value, { clamp: true }));
const currentWeekComputed = computed(() => currentWeekInfoComputed.value.week);
const todayWeekdayComputed = computed(() => currentWeekInfoComputed.value.weekday);
const activeAdjustmentComputed = computed(() => {
  const actives = adjustmentsRef.value.filter(a => a.status === "active");
  return actives.length ? actives[actives.length - 1] : null;
});
const activeAdjustmentCountComputed = computed(() => adjustmentsRef.value.filter(a => a.status === "active").length);

let statusBarWatchReady = false;
function ensureStatusBarWatcher() {
  if (statusBarWatchReady) return;
  statusBarWatchReady = true;
  watch(
    () => activeThemeComputed.value.isDark,
    (isDark) => syncStatusBarStyle(isDark),
    { immediate: true }
  );
  // 原生 WebView 背景同步成主题底色：键盘收回视口重排瞬间不露默认浅色底（白线一闪）
  watch(
    () => activeThemeComputed.value,
    (theme) => syncNativeBackground(theme?.nativeBg, theme),
    { immediate: true }
  );
}

let themeListenerReady = false;
function ensureThemeListener() {
  if (themeListenerReady) return;
  themeListenerReady = true;
  subscribeSystemDarkChange((isDark) => {
    systemIsDarkRef.value = isDark;
  });
}

export function refreshToday() {
  const next = todayDateStr();
  if (todayStrRef.value !== next) todayStrRef.value = next;
  return next;
}

export function useScheduleStore() {
  ensureThemeListener();
  ensureStatusBarWatcher();
  const settings = settingsRef;
  const bases = basesRef;
  const adjustments = adjustmentsRef;

  const activeTheme = activeThemeComputed;
  const currentWeekInfo = currentWeekInfoComputed;
  const currentWeek = currentWeekComputed;
  const todayWeekday = todayWeekdayComputed;
  const activeAdjustment = activeAdjustmentComputed;
  const activeAdjustmentCount = activeAdjustmentCountComputed;

  function updateSettings(patch) {
    const next = normalizeSettings({ ...settings.value, ...patch });
    writeStorage(STORAGE_KEYS.SETTINGS, next);
    syncBootSplashFlag(next.showSplash);
    settingsRef.value = next;
    return next;
  }

  function setBases(list) {
    const normalized = [];
    for (let i = 0; i < (list || []).length; i++) {
      const b = list[i];
      normalized.push({
        ...b,
        id: b.id || `b${i + 1}-${Date.now()}`,
        teacher: b.teacher || "",
        location: b.location || "",
        note: b.note || "",
        source: b.source === "manual" ? "manual" : "import",
        colorIndex: Number.isInteger(b.colorIndex) ? b.colorIndex : pickCourseColorIndex(b.course, normalized),
      });
    }
    writeStorage(STORAGE_KEYS.BASES, normalized);
    basesRef.value = normalized;
  }

  function setAdjustments(list) {
    const next = pruneRevertedAdjustments(Array.isArray(list) ? list : []);
    writeStorage(STORAGE_KEYS.ADJUSTMENTS, next);
    adjustmentsRef.value = next;
  }

  function revertAdjustment(adjId) {
    if (!adjId) return;
    revertAdjustments([adjId]);
  }

  function revertAdjustments(ids) {
    const idSet = new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean));
    if (idSet.size === 0) return;
    setAdjustments(adjustmentsRef.value.map(a => (idSet.has(a.id) ? { ...a, status: "reverted" } : a)));
  }

  function saveCourseSlots({ editId, course, location, teacher, note, colorIndex, source, slots }) {
    const cleanName = String(course || "").trim();
    const list = [...basesRef.value];
    const resolvedColor = Number.isInteger(colorIndex)
      ? colorIndex
      : pickCourseColorIndex(cleanName, list);
    const now = Date.now();
    (slots || []).forEach((slot, i) => {
      const isEditFirst = Boolean(editId) && i === 0;
      const entry = {
        id: isEditFirst ? editId : `m-${now}-${i}`,
        course: cleanName,
        location: String(location || "").trim(),
        teacher: String(teacher || "").trim(),
        note: String(note || "").trim(),
        weekday: slot.weekday,
        startSection: slot.startSection,
        endSection: slot.endSection,
        weeks: slot.weeks,
        source: isEditFirst ? (source || "manual") : "manual",
        colorIndex: resolvedColor,
      };
      if (isEditFirst) {
        const idx = list.findIndex(b => b.id === editId);
        if (idx >= 0) list[idx] = entry;
        else list.push(entry);
      } else {
        list.push(entry);
      }
    });
    setBases(list);
    return resolvedColor;
  }

  function deleteBaseCourse(baseId) {
    setBases(basesRef.value.filter(b => b.id !== baseId));
    // 将指向该课的生效调整一并作废，避免悬空引用
    setAdjustments(adjustmentsRef.value.map(a =>
      a.status === "active" && (a.target?.sessionId === baseId || a.swapWith?.sessionId === baseId)
        ? { ...a, status: "reverted" }
        : a
    ));
  }

  function seedDemoCourses() {
    const total = settings.value.totalWeeks;
    const allWeeks = makeWeeksClamped(total, Array.from({ length: total }, (_, i) => i + 1));
    const oddWeeks = makeWeeksClamped(total, Array.from({ length: total }, (_, i) => i + 1).filter(n => n % 2 === 1));
    const demo = [
      { id: "demo-1", course: "线性代数B", teacher: "陈老师", location: "1309", weekday: 2, startSection: 1, endSection: 4, weeks: allWeeks, source: "manual" },
      { id: "demo-2", course: "计算机网络", teacher: "张三", location: "A101", weekday: 3, startSection: 3, endSection: 4, weeks: allWeeks, source: "manual" },
      { id: "demo-3", course: "大学英语", teacher: "王五", location: "6114", weekday: 4, startSection: 3, endSection: 4, weeks: allWeeks, source: "manual" },
      { id: "demo-4", course: "创业基础", teacher: "李老师", location: "6202", weekday: 2, startSection: 5, endSection: 6, weeks: oddWeeks, source: "manual" },
      { id: "demo-5", course: "理论力学B", teacher: "赵老师", location: "6406", weekday: 5, startSection: 7, endSection: 8, weeks: allWeeks, source: "manual" },
    ];
    setBases(demo);
    updateSettings({ hasCompletedOnboarding: true });
  }

  function exportBackup() {
    return exportBackupPayload(settings.value, bases.value, adjustments.value);
  }

  function restoreBackup(jsonText) {
    const parsed = parseBackupPayload(jsonText);
    // 恢复备份时完整保留本机 AI 配置（apiKey / apiBase / model），防止第三方备份劫持接口地址
    const localAiConfig = { ...settings.value.aiConfig };
    const nextSettings = normalizeSettings({
      ...parsed.settings,
      hasCompletedOnboarding: true,
      aiConfig: localAiConfig,
    });
    writeStorage(STORAGE_KEYS.SETTINGS, nextSettings);
    settingsRef.value = nextSettings;
    setBases(parsed.bases);
    setAdjustments(parsed.adjustments);
    return { bases: parsed.bases.length, adjustments: parsed.adjustments.length };
  }

  function resetAllData() {
    const def = createDefaultSettings();
    writeStorage(STORAGE_KEYS.SETTINGS, def);
    settingsRef.value = def;
    setBases([]);
    setAdjustments([]);
  }

  return {
    settings,
    bases,
    adjustments,
    activeTheme,
    systemIsDark: systemIsDarkRef,
    todayStr: todayStrRef,
    refreshToday,
    currentWeek,
    currentWeekInfo,
    todayWeekday,
    activeAdjustment,
    activeAdjustmentCount,
    updateSettings,
    setBases,
    setAdjustments,
    revertAdjustment,
    revertAdjustments,
    saveCourseSlots,
    deleteBaseCourse,
    seedDemoCourses,
    exportBackup,
    restoreBackup,
    resetAllData,
    resolveForWeek: (w) => resolveWeek(bases.value, adjustments.value, settings.value, w),
  };
}

// 供非响应式模块读取当前有效 AI 配置（用户自填优先，开发内置 key.local.js 仅作兜底且不回显 UI）
export function getEffectiveAiConfig() {
  const user = settingsRef.value?.aiConfig || {};
  const dev = keyConfig || {};
  const userKey = String(user.apiKey || "").trim();
  const devKey = String(dev.API_KEY || "").trim();
  return {
    apiKey: userKey || devKey,
    apiBase: (user.apiBase || dev.API_BASE || "https://api.deepseek.com").replace(/\/+$/, ""),
    model: user.model || dev.API_MODEL || "deepseek-chat",
    hasUserKey: Boolean(userKey),
    hasDevFallback: Boolean(devKey),
  };
}

export function getSettingsSnapshot() {
  return settingsRef.value;
}
export function loadBases() { return basesRef.value; }
export function loadAdjustments() { return adjustmentsRef.value; }
