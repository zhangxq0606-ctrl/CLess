// 课表响应式状态与本地分键存储（uni-app Vue3）
import { ref, computed, watch } from "vue";
import {
  normalizeSettings,
  createDefaultSettings,
  todayDateStr,
  weekFromDate,
  courseColorIndex,
  pickCourseColorIndex,
  resolveWeek,
  resolveActiveTheme,
  exportBackupPayload,
  parseBackupPayload,
  makeWeeksClamped,
  pruneRevertedAdjustments,
} from "../core/schedule.js";
import keyConfig from "./key.local.js";

const SETTINGS_KEY = "kb_settings";
const BASE_KEY = "kb_bases";
const ADJ_KEY = "kb_adjustments";

export const APP_VERSION = "v0.1.2";
export const WEEK_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

// 单例响应式状态，跨页面（首页 / 导入 / 设置）自动同步
const settingsRef = ref(loadSettingsFromStorage());
const basesRef = ref(loadBasesFromStorage());
const adjustmentsRef = ref(loadAdjustmentsFromStorage());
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

function parseHexColorInt(hex) {
  const m = String(hex || "").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  return (0xff000000 | parseInt(m[1], 16)) | 0;
}

function syncNativeBackground(bg, themeMeta = null) {
  if (!bg) return;
  try {
    if (typeof document !== "undefined") {
      if (document.documentElement) document.documentElement.style.backgroundColor = bg;
      if (document.body) document.body.style.backgroundColor = bg;
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta && document.head) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        document.head.appendChild(meta);
      }
      if (meta) meta.setAttribute("content", bg);
      try {
        window.localStorage?.setItem("kb_last_bg", bg);
        if (themeMeta) {
          window.localStorage?.setItem("kb_boot_theme", JSON.stringify({
            bg,
            accent: themeMeta.accent || (themeMeta.isDark ? "#7CB3F8" : "#2F6B54"),
            fg: themeMeta.fg || (themeMeta.isDark ? "#E6ECF5" : "#1F2421"),
            isDark: Boolean(themeMeta.isDark),
          }));
        }
      } catch {
        /* 隐私模式或 localStorage 配额受限时跳过启动配色缓存 */
      }
    }
  } catch {
    /* 非浏览器或受限 DOM 环境跳过网页底色同步 */
  }
  try {
    if (typeof plus === "undefined") return;
    // currentWebview() 在 v3 逻辑层是代理窗口，setStyle background 同步 WebView 层底色
    const wv = plus.webview.currentWebview();
    if (wv) wv.setStyle({ background: bg });
    // 同步染透 Android Activity Window / DecorView / content，封死 adjustResize 重排露底
    if (plus.os?.name === "Android" && typeof plus.android !== "undefined") {
      const colorInt = parseHexColorInt(bg);
      if (colorInt === null) return;
      const main = plus.android.runtimeMainActivity();
      if (!main) return;
      const paint = () => {
        try {
          const win = plus.android.invoke(main, "getWindow");
          if (win) {
            const ColorDrawable = plus.android.importClass("android.graphics.drawable.ColorDrawable");
            const drawable = new ColorDrawable(colorInt);
            plus.android.invoke(win, "setBackgroundDrawable", drawable);
            const decor = plus.android.invoke(win, "getDecorView");
            if (decor) plus.android.invoke(decor, "setBackgroundColor", colorInt);
          }
          // android.R.id.content 恒定资源 ID
          const content = plus.android.invoke(main, "findViewById", 0x01020002);
          if (content) plus.android.invoke(content, "setBackgroundColor", colorInt);
        } catch {
          /* 部分 Android ROM 不支持动态修改 Window/DecorView 底色，忽略以免阻断渲染 */
        }
      };
      try {
        const runnable = plus.android.implements("java.lang.Runnable", { run: paint });
        plus.android.invoke(main, "runOnUiThread", runnable);
      } catch {
        paint();
      }
    }
  } catch {
    /* 原生容器未就绪或非 HTML5+ 环境时跳过原生底色同步 */
  }
}

export function refreshToday() {
  const next = todayDateStr();
  if (todayStrRef.value !== next) todayStrRef.value = next;
  return next;
}

function detectSystemDark() {
  try {
    const info = uni.getSystemInfoSync();
    if (info.osTheme === "dark" || info.hostTheme === "dark" || info.theme === "dark") return true;
    if (info.osTheme === "light" || info.hostTheme === "light" || info.theme === "light") return false;
  } catch {
    /* 部分宿主端未实现 getSystemInfoSync，回退至 matchMedia */
  }
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
  } catch {
    /* 无 DOM matchMedia 能力时回退默认浅色 */
  }
  return false;
}

let themeListenerReady = false;
function ensureThemeListener() {
  if (themeListenerReady) return;
  themeListenerReady = true;
  try {
    if (typeof uni.onThemeChange === "function") {
      uni.onThemeChange((res) => {
        systemIsDarkRef.value = res?.theme === "dark";
      });
    }
  } catch {
    /* 部分运行端不支持 uni.onThemeChange 监听 */
  }
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener?.("change", (e) => { systemIsDarkRef.value = e.matches; });
    }
  } catch {
    /* 无浏览器 matchMedia 事件能力时跳过系统主题监听 */
  }
}

function syncStatusBarStyle(isDark) {
  try {
    if (typeof plus !== "undefined" && plus.navigator?.setStatusBarStyle) {
      plus.navigator.setStatusBarStyle(isDark ? "light" : "dark");
    }
  } catch {
    /* 非 HTML5+ 或无状态栏控制权限时忽略 */
  }
}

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

function syncBootSplashFlag(showSplash) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("kb_show_splash", showSplash === false ? "0" : "1");
    }
  } catch {
    /* 隐私模式或存储禁用时跳过开屏开关缓存 */
  }
}

function loadSettingsFromStorage() {
  const raw = readStorage(SETTINGS_KEY);
  const normalized = normalizeSettings(raw);
  syncBootSplashFlag(normalized.showSplash);
  return normalized;
}

function loadBasesFromStorage() {
  const raw = readStorage(BASE_KEY);
  if (!Array.isArray(raw)) return [];
  // 兼容老版本（v28及以前）导入数据：自动补全 source 与 colorIndex
  return raw.map((b, i) => ({
    ...b,
    id: b.id || `b${i + 1}-legacy`,
    teacher: b.teacher || "",
    location: b.location || "",
    source: b.source === "manual" ? "manual" : "import",
    colorIndex: b.colorIndex ?? courseColorIndex(b.course),
  }));
}

function loadAdjustmentsFromStorage() {
  const raw = readStorage(ADJ_KEY);
  return Array.isArray(raw) ? raw : [];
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
    writeStorage(SETTINGS_KEY, next);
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
    writeStorage(BASE_KEY, normalized);
    basesRef.value = normalized;
  }

  function setAdjustments(list) {
    const next = pruneRevertedAdjustments(Array.isArray(list) ? list : []);
    writeStorage(ADJ_KEY, next);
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
    writeStorage(SETTINGS_KEY, nextSettings);
    settingsRef.value = nextSettings;
    setBases(parsed.bases);
    setAdjustments(parsed.adjustments);
    return { bases: parsed.bases.length, adjustments: parsed.adjustments.length };
  }

  function resetAllData() {
    const def = createDefaultSettings();
    writeStorage(SETTINGS_KEY, def);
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
