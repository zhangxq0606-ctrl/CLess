// 作息时间、日期周次位图、配色分配与自然语言时间换算（零框架依赖）
import {
  MIN_SECTIONS_COUNT,
  MAX_SECTIONS_COUNT,
  DEFAULT_SECTIONS_COUNT,
  MIN_TOTAL_WEEKS,
  MAX_TOTAL_WEEKS,
  DEFAULT_TOTAL_WEEKS,
  COURSE_PALETTE_SIZE,
  DEFAULT_TIME_RULE,
  LIGHT_THEMES,
  DARK_THEMES,
} from "./constants.js";

export function clampInt(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.round(n), min), max);
}

export function toMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 8 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function fromMinutes(mins) {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${h}:${mm}`;
}

export function generateSectionsFromRule(rule = DEFAULT_TIME_RULE, sectionsCount = DEFAULT_SECTIONS_COUNT) {
  const r = { ...DEFAULT_TIME_RULE, ...rule };
  const count = clampInt(sectionsCount, MIN_SECTIONS_COUNT, MAX_SECTIONS_COUNT, DEFAULT_SECTIONS_COUNT);
  const mCount = Math.min(r.morningCount ?? 4, count);
  const aCount = Math.min(r.afternoonCount ?? 4, Math.max(0, count - mCount));
  const out = [];

  const fillBlock = (startIdx, len, startHHMM, longAfterOffset = -1) => {
    let cur = toMinutes(startHHMM);
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      const start = fromMinutes(cur);
      const end = fromMinutes(cur + (r.classDuration || 45));
      out.push({ index: idx, start, end });
      const brk = i === longAfterOffset ? (r.longBreakAfterMorning2 ?? r.breakDuration ?? 10) : (r.breakDuration ?? 10);
      cur += (r.classDuration || 45) + brk;
    }
  };

  fillBlock(1, mCount, r.morningStart, mCount >= 3 ? 1 : -1);
  if (aCount > 0) fillBlock(1 + mCount, aCount, r.afternoonStart, aCount >= 3 ? 1 : -1);
  const eCount = count - mCount - aCount;
  if (eCount > 0) fillBlock(1 + mCount + aCount, eCount, r.eveningStart, -1);
  return out;
}

// 主题改版后的旧 ID 平滑迁移
const THEME_ID_MIGRATION = {
  obsidian: "starry",
  slate: "starry",
  charcoal: "twilight",
  oled: "starry",
};
function migrateThemeId(id, list, fallback) {
  const mapped = THEME_ID_MIGRATION[id] || id;
  return list.some(t => t.id === mapped) ? mapped : fallback;
}

export function resolveActiveTheme(settings, systemIsDark = false) {
  const mode = settings?.themeMode || "system";
  const isDark = mode === "dark" ? true : mode === "light" ? false : Boolean(systemIsDark);
  const lightId = migrateThemeId(settings?.lightTheme, LIGHT_THEMES, "seafoam");
  const darkId = migrateThemeId(settings?.darkTheme, DARK_THEMES, "starry");
  const themeId = isDark ? darkId : lightId;
  const list = isDark ? DARK_THEMES : LIGHT_THEMES;
  // swatch 与该主题 --kb-bg-page 保持一致，供原生 WebView 背景同步用（防键盘收回露原生白底）
  const meta = list.find(t => t.id === themeId);
  const bg = meta?.swatch || (isDark ? "#0e1320" : "#edf5f5");
  const accent = meta?.accent || (isDark ? "#7CB3F8" : "#267A8C");
  const fg = meta?.fg || (isDark ? "#e6ecf5" : "#14262a");
  return { isDark, mode, themeId, themeClass: `theme-${themeId}`, nativeBg: bg, accent, fg };
}

export function createDefaultSettings() {
  return {
    schemaVersion: 1,
    startDate: "2026-08-31", // 默认学期第1周周一
    totalWeeks: DEFAULT_TOTAL_WEEKS,
    sectionsCount: DEFAULT_SECTIONS_COUNT,
    sections: generateSectionsFromRule(DEFAULT_TIME_RULE, DEFAULT_SECTIONS_COUNT),
    timeRule: { ...DEFAULT_TIME_RULE },
    showSaturday: true,
    showSunday: true,
    showNonCurrentWeek: false,
    showSplash: true,
    themeMode: "system",
    lightTheme: "seafoam",
    darkTheme: "starry",
    aiConfig: { apiKey: "", apiBase: "https://api.deepseek.com", model: "deepseek-chat" },
    hasCompletedOnboarding: false,
  };
}

export function updateSectionTime(sections, idx, field, value, fixedDuration = false, classDuration = 45) {
  return (sections || []).map((sec, i) => {
    if (i !== idx) return sec;
    if (field === "start" && fixedDuration) {
      return {
        ...sec,
        start: value,
        end: fromMinutes(toMinutes(value) + clampInt(classDuration, 10, 180, 45)),
      };
    }
    return { ...sec, [field]: value };
  });
}

export function isValidDateStr(str) {
  const m = String(str || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === mo && dt.getUTCDate() === d;
}

export function normalizeSettings(raw) {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== "object") return def;
  const totalWeeks = clampInt(raw.totalWeeks, MIN_TOTAL_WEEKS, MAX_TOTAL_WEEKS, def.totalWeeks);
  const sectionsCount = clampInt(raw.sectionsCount, MIN_SECTIONS_COUNT, MAX_SECTIONS_COUNT, def.sectionsCount);
  const timeRule = { ...DEFAULT_TIME_RULE, ...(raw.timeRule || {}) };
  const generated = generateSectionsFromRule(timeRule, sectionsCount);
  const oldSecs = Array.isArray(raw.sections) ? raw.sections : [];
  const sections = [];
  for (let i = 0; i < sectionsCount; i++) {
    const prev = oldSecs[i];
    if (prev && /^\d{1,2}:\d{2}$/.test(prev.start || "") && /^\d{1,2}:\d{2}$/.test(prev.end || "")) {
      sections.push({ index: i + 1, start: prev.start, end: prev.end });
    } else {
      sections.push(generated[i]);
    }
  }
  const startDate = isValidDateStr(raw.startDate) ? raw.startDate : def.startDate;
  const themeMode = ["system", "light", "dark"].includes(raw.themeMode) ? raw.themeMode : def.themeMode;
  const lightTheme = migrateThemeId(raw.lightTheme, LIGHT_THEMES, def.lightTheme);
  const darkTheme = migrateThemeId(raw.darkTheme, DARK_THEMES, def.darkTheme);
  return {
    schemaVersion: 1,
    startDate,
    totalWeeks,
    sectionsCount,
    sections,
    timeRule,
    showSaturday: raw.showSaturday !== false,
    showSunday: raw.showSunday !== false,
    showNonCurrentWeek: Boolean(raw.showNonCurrentWeek),
    showSplash: raw.showSplash !== false,
    themeMode,
    lightTheme,
    darkTheme,
    aiConfig: {
      apiKey: String(raw.aiConfig?.apiKey || "").trim(),
      apiBase: String(raw.aiConfig?.apiBase || "https://api.deepseek.com").trim() || "https://api.deepseek.com",
      model: String(raw.aiConfig?.model || "deepseek-chat").trim() || "deepseek-chat",
    },
    hasCompletedOnboarding: Boolean(raw.hasCompletedOnboarding),
  };
}

// ---------- 位图与周次文本 ----------
export function makeWeeks(totalWeeks, ones = []) {
  const b = new Array(totalWeeks).fill(0);
  for (const n of ones) {
    if (!Number.isInteger(n) || n < 1 || n > totalWeeks) throw new Error(`周次越界: ${n}`);
    b[n - 1] = 1;
  }
  return b.join("");
}

export function makeWeeksClamped(totalWeeks, ones = []) {
  const b = new Array(totalWeeks).fill(0);
  for (const n of ones) {
    if (Number.isInteger(n) && n >= 1 && n <= totalWeeks) b[n - 1] = 1;
  }
  return b.join("");
}

export function bitAt(bitmap, week) {
  return typeof bitmap === "string" && week >= 1 && week <= bitmap.length && bitmap[week - 1] === "1";
}

export function weeksArrayFromBitmap(bitmap) {
  if (typeof bitmap !== "string") return [];
  const out = [];
  for (let i = 0; i < bitmap.length; i++) if (bitmap[i] === "1") out.push(i + 1);
  return out;
}

export function parseWeeksInput(text, totalWeeks = 20) {
  const s = String(text || "").trim();
  if (!s) return [];
  const set = new Set();
  for (const rawSeg of s.split(/[,，、;；]+/)) {
    const odd = /单/.test(rawSeg), even = /双/.test(rawSeg);
    const seg = rawSeg.replace(/[第周()（）\s单双]/g, "");
    if (!seg) continue;
    const m = seg.match(/^(\d+)-(\d+)$/);
    if (m) {
      const a = Math.max(1, Number(m[1])), b = Math.min(totalWeeks, Number(m[2]));
      for (let i = a; i <= b; i++) {
        if (odd && i % 2 === 0) continue;
        if (even && i % 2 === 1) continue;
        set.add(i);
      }
    } else if (/^\d+$/.test(seg)) {
      const n = Number(seg);
      if (n >= 1 && n <= totalWeeks) set.add(n);
    }
  }
  return [...set].sort((a, b) => a - b);
}

export function formatWeeksText(weeksOrBitmap) {
  const sorted = typeof weeksOrBitmap === "string"
    ? weeksArrayFromBitmap(weeksOrBitmap)
    : Array.isArray(weeksOrBitmap) ? [...new Set(weeksOrBitmap)].sort((a, b) => a - b) : [];
  if (sorted.length === 0) return "";
  const odd = sorted.length > 1 && sorted.every(n => n % 2 === 1);
  const even = sorted.length > 1 && sorted.every(n => n % 2 === 0);
  if ((odd || even) && sorted.every((n, i) => i === 0 || n - sorted[i - 1] === 2)) {
    return `${sorted[0]}-${sorted[sorted.length - 1]}周(${odd ? "单" : "双"})`;
  }
  const segs = [];
  let s0 = sorted[0], prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) { prev = sorted[i]; continue; }
    segs.push([s0, prev]);
    s0 = prev = sorted[i];
  }
  segs.push([s0, prev]);
  return segs.map(([a, b]) => (a === b ? String(a) : `${a}-${b}`)).join(",") + "周";
}

export function bitmapFor(scope, anchorWeek, totalWeeks) {
  if (!scope || !scope.kind) return "0".repeat(totalWeeks);
  if (scope.kind === "this_week_only") return makeWeeksClamped(totalWeeks, [anchorWeek]);
  if (scope.kind === "from_now_on") {
    const start = Number(scope.startWeek ?? anchorWeek);
    if (!Number.isFinite(start)) return "0".repeat(totalWeeks);
    const s = Math.floor(start);
    if (s > totalWeeks) return "0".repeat(totalWeeks);
    const clamped = Math.max(1, s);
    return "0".repeat(clamped - 1) + "1".repeat(totalWeeks - clamped + 1);
  }
  if (scope.kind === "specific_weeks") return scope.weeks || "";
  throw new Error(`未知 scope.kind: ${scope.kind}`);
}

export function effectiveWeeks(adj, totalWeeks) {
  return bitmapFor(adj.scope, adj.anchorWeek, totalWeeks);
}

// ---------- 日期 ↔ 周次 ----------
export function todayDateStr(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseUtcDate(str) {
  if (!isValidDateStr(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDaysToDateStr(dateStr, deltaDays) {
  const dt = parseUtcDate(dateStr);
  if (!dt) return dateStr;
  dt.setUTCDate(dt.getUTCDate() + Math.round(Number(deltaDays) || 0));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function weekFromDate(settings, dateStr, { clamp = false } = {}) {
  const start = parseUtcDate(settings?.startDate);
  const d = parseUtcDate(dateStr);
  if (!start || !d) {
    if (clamp) return { week: 1, rawWeek: 1, weekday: 1, inTerm: false };
    throw new Error(`日期无效: ${dateStr}`);
  }
  const days = Math.round((d.getTime() - start.getTime()) / 86400000);
  const rawWeek = Math.floor(days / 7) + 1;
  const dow = d.getUTCDay();
  const weekday = dow === 0 ? 7 : dow;
  if (!clamp) {
    if (days < 0) throw new Error(`日期早于开学: ${dateStr}`);
    if (rawWeek > settings.totalWeeks) throw new Error(`日期超出学期: ${dateStr}`);
    return { week: rawWeek, weekday };
  }
  return {
    week: Math.min(Math.max(rawWeek, 1), settings.totalWeeks),
    rawWeek,
    weekday,
    inTerm: rawWeek >= 1 && rawWeek <= settings.totalWeeks,
  };
}

export function startDateFromCurrentWeek(currentWeek, dateStr = todayDateStr()) {
  const d = new Date(`${dateStr}T00:00:00`);
  const wd = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - (wd - 1) - (Math.max(1, currentWeek) - 1) * 7);
  return todayDateStr(d);
}

export function dateOfWeek(settings, week, weekday) {
  const start = new Date(`${settings.startDate}T00:00:00`);
  start.setDate(start.getDate() + (week - 1) * 7 + (weekday - 1));
  const m = String(start.getMonth() + 1).padStart(2, "0");
  const d = String(start.getDate()).padStart(2, "0");
  return `${m}-${d}`;
}

export function weekDateRange(settings, week) {
  return `${dateOfWeek(settings, week, 1).replace("-", ".")} - ${dateOfWeek(settings, week, 7).replace("-", ".")}`;
}

export function sectionTimeText(settings, startSection, endSection) {
  const secs = settings?.sections || [];
  const s = secs[startSection - 1], e = secs[endSection - 1];
  return s && e ? `${s.start}~${e.end}` : `第${startSection}-${endSection}节`;
}

// ---------- 课程颜色槽位（12 色自动避重分配） ----------
export function courseColorIndex(courseName, paletteSize = COURSE_PALETTE_SIZE) {
  const s = String(courseName || "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % paletteSize;
}

export function pickCourseColorIndex(courseName, existingBases = [], paletteSize = COURSE_PALETTE_SIZE) {
  const name = String(courseName || "").trim();
  const list = Array.isArray(existingBases) ? existingBases : [];
  const sameCourse = list.find(b => String(b?.course || "").trim() === name && Number.isInteger(b?.colorIndex));
  if (sameCourse && sameCourse.colorIndex >= 0 && sameCourse.colorIndex < paletteSize) {
    return sameCourse.colorIndex;
  }
  const counts = Array(paletteSize).fill(0);
  const seenNames = new Set();
  for (const b of list) {
    const key = String(b?.course || "").trim();
    if (!key || seenNames.has(key)) continue;
    seenNames.add(key);
    const idx = Number.isInteger(b.colorIndex) ? ((b.colorIndex % paletteSize) + paletteSize) % paletteSize : null;
    if (idx !== null) counts[idx]++;
  }
  const minCount = Math.min(...counts);
  const start = courseColorIndex(name, paletteSize);
  for (let off = 0; off < paletteSize; off++) {
    const idx = (start + off) % paletteSize;
    if (counts[idx] === minCount) return idx;
  }
  return start;
}

// ---------- 自然语言时间与节次解析 ----------
function normalizeChineseHours(text) {
  const map = {
    "十二": "12", "十一": "11", "十": "10",
    "九": "9", "八": "8", "七": "7", "六": "6", "五": "5",
    "四": "4", "三": "3", "两": "2", "二": "2", "一": "1",
  };
  return String(text || "").replace(/(十二|十一|十|[一二两三四五六七八九])(?=[点时])/g, (_, k) => map[k]);
}

export function sectionsFromTime(text, sections) {
  if (!text) return null;
  const s = normalizeChineseHours(String(text).trim());
  if (/节/.test(s) && !/点|:|：|半/.test(s)) return null;
  const matches = [...s.matchAll(/(\d{1,2})(?:[:：时点](\d{1,2}|半))?/g)];
  if (matches.length === 0) return null;

  let curPm = false;
  let lastIdx = 0;
  const points = matches.map(m => {
    const before = s.slice(lastIdx, m.index);
    lastIdx = m.index + m[0].length;
    if (/上午|早上|清晨|早/.test(before)) curPm = false;
    else if (/下午|傍晚|晚上|夜里|晚间|午后/.test(before)) curPm = true;
    let h = Number(m[1]);
    if (curPm && h < 12) h += 12;
    const min = m[2] === "半" ? 30 : m[2] ? Number(m[2]) : 0;
    return h * 60 + min;
  });

  const start = points[0];
  const end = points.length >= 2 ? points[1] : start + 45;
  const secs = sections && sections.length ? sections : generateSectionsFromRule(DEFAULT_TIME_RULE, 12);
  let first = null, last = null;
  for (const sec of secs) {
    const s0 = toMinutes(sec.start), e0 = toMinutes(sec.end);
    if (first === null && s0 <= start && start < e0) first = sec.index;
    if (s0 < end && end <= e0) last = sec.index;
  }
  if (first === null) {
    for (const sec of secs) {
      if (toMinutes(sec.start) >= start) { first = sec.index; break; }
    }
  }
  if (first === null) first = secs[secs.length - 1].index;
  if (last === null || last < first) {
    for (const sec of secs) {
      if (toMinutes(sec.end) >= end) { last = Math.max(first, sec.index); break; }
    }
  }
  if (last === null) last = first;
  return [first, Math.max(first, last)];
}

function stripWeekdayTokens(text) {
  return String(text || "").replace(/(?:下|本|这)?(?:星期|礼拜|周)[一二三四五六日天1-7]/g, " ");
}

export function normalizeChineseSectionNums(text) {
  let s = stripWeekdayTokens(text);
  const bigMap = { "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8 };
  s = s.replace(/第([一二三四五六七八1-8])大节/g, (_, k) => {
    const n = bigMap[k] || Number(k);
    return `${(n - 1) * 2 + 1}-${n * 2}节`;
  });
  const teens = { "十六": "16", "十五": "15", "十四": "14", "十三": "13", "十二": "12", "十一": "11", "十": "10" };
  // App 端逻辑层 JS 引擎较老，无 String.prototype.replaceAll，须用 split/join 兼容
  for (const [k, v] of Object.entries(teens)) s = s.split(k).join(`${v},`);
  const ones = { "一": "1", "二": "2", "三": "3", "四": "4", "五": "5", "六": "6", "七": "7", "八": "8", "九": "9" };
  return s.replace(/[一二三四五六七八九]/g, ch => `${ones[ch]},`).replace(/,+$/g, "");
}

export function sectionsFromPeriod(text, settings) {
  const s = String(text || "").trim();
  if (!s) return null;
  const total = settings?.sectionsCount || DEFAULT_SECTIONS_COUNT;
  const r = { ...DEFAULT_TIME_RULE, ...(settings?.timeRule || {}) };
  const mCount = Math.min(r.morningCount ?? 4, total);
  const aCount = Math.min(r.afternoonCount ?? 4, Math.max(0, total - mCount));
  if (/上午|早上|早八|清晨/.test(s)) return [1, Math.max(1, mCount)];
  if (/下午|午后/.test(s)) {
    const start = Math.min(total, mCount + 1);
    return [start, Math.max(start, Math.min(total, mCount + aCount))];
  }
  if (/晚上|晚间|夜里|傍晚/.test(s)) {
    const start = Math.min(total, mCount + aCount + 1);
    return [start, Math.max(start, total)];
  }
  return null;
}

export function parseSectionRange(text, isEnd) {
  if (!text) return null;
  const nums = normalizeChineseSectionNums(text).match(/\d+/g);
  if (!nums) return null;
  if (nums.length >= 2) return isEnd ? Number(nums[nums.length - 1]) : Number(nums[0]);
  const n = Number(nums[0]);
  return isEnd ? n : n;
}

// 解析相对节次偏移：如「往前挪一节」「提前2节」「推迟一节」「往后顺延一大节」→ 返回带符号整数偏移或 null
export function parseRelativeSectionShift(text) {
  const s = String(text || "").trim();
  if (!s) return null;
  const numMap = { "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6 };
  const m = s.match(/(往前|提前|提早|早|往后|推迟|延后|延迟|顺延|晚)[^\d一二两三四五六]{0,4}(\d|[一二两三四五六])\s*(大?节)/);
  if (!m) return null;
  const dir = /往前|提前|提早|早/.test(m[1]) ? -1 : 1;
  const rawNum = numMap[m[2]] || Number(m[2]);
  if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
  const unit = m[3] === "大节" ? 2 : 1;
  return dir * rawNum * unit;
}
