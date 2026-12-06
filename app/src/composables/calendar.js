// 系统日历同步：Native.js 直调 Android CalendarContract
// 注意：HTML5+ 没有 plus.calendar 模块（官方 API 列表确认），必须走 Native.js
// 方案来自社区真机验证实现（uni-app + Native.js 增删查 Android 日历）
import { getSettingsSnapshot, loadBases, loadAdjustments } from "./timetable.js";
import { resolveWeek, weekFromDate } from "../core/schedule.js";

const CAL_NAME = "课表";
const ACCOUNT_NAME = "kebiao-ai";
const ACCOUNT_TYPE = "com.android.exchange"; // 参考实现真机验证过；LOCAL 类型部分 ROM 不显示
const CALENDARS_URI = "content://com.android.calendar/calendars";
const EVENTS_URI = "content://com.android.calendar/events";
const REMINDERS_URI = "content://com.android.calendar/reminders";
const CALLER_IS_SYNCADAPTER = "caller_is_syncadapter"; // CalendarContract.CALLER_IS_SYNCADAPTER

function resolver() {
  if (typeof plus === "undefined" || !plus.android) throw new Error("Native.js 不可用（非 App 环境）");
  return plus.android.runtimeMainActivity().getContentResolver();
}

function timeZoneId() {
  const TimeZone = plus.android.importClass("java.util.TimeZone");
  return plus.android.invoke(TimeZone.getDefault(), "getID");
}

// ---------- 权限 ----------
export function requestCalendarAuth() {
  return new Promise((resolve, reject) => {
    plus.android.requestPermissions(
      ["android.permission.READ_CALENDAR", "android.permission.WRITE_CALENDAR"],
      (e) => {
        const denied = (e.deniedAlways || []).concat(e.deniedPresent || []).concat(e.denied || []);
        if (denied.length > 0) reject(new Error("日历权限被拒绝，请到系统设置里手动允许"));
        else resolve(true);
      },
      (err) => reject(new Error("权限请求失败：" + JSON.stringify(err).slice(0, 120)))
    );
  });
}

// ---------- 列出全部日历账户 ----------
function queryCalendars() {
  const Uri = plus.android.importClass("android.net.Uri");
  const cursor = plus.android.invoke(resolver(), "query", Uri.parse(CALENDARS_URI), null, null, null, null);
  const list = [];
  while (plus.android.invoke(cursor, "moveToNext")) {
    const obj = {};
    const n = plus.android.invoke(cursor, "getColumnCount");
    for (let i = 0; i < n; i++) {
      const key = plus.android.invoke(cursor, "getColumnName", i);
      obj[key] = plus.android.invoke(cursor, "getString", plus.android.invoke(cursor, "getColumnIndex", key));
    }
    list.push(obj);
  }
  return list;
}

// ---------- 建「课表」日历账户（带 syncadapter 参数才能插入） ----------
function createCalendar() {
  const Uri = plus.android.importClass("android.net.Uri");
  const ContentValues = plus.android.importClass("android.content.ContentValues");
  const v = new ContentValues();
  v.put("name", CAL_NAME);
  v.put("account_name", ACCOUNT_NAME);
  v.put("account_type", ACCOUNT_TYPE);
  v.put("calendar_displayName", CAL_NAME);
  v.put("visible", 1);
  v.put("calendar_color", 0x4c6ef5 | 0); // 蓝 #4c6ef5
  v.put("calendar_access_level", 700); // CAL_ACCESS_OWNER
  v.put("sync_events", 1);
  v.put("calendar_timezone", timeZoneId());
  v.put("ownerAccount", ACCOUNT_NAME);
  v.put("canOrganizerRespond", 0);
  const build = plus.android.invoke(Uri.parse(CALENDARS_URI), "buildUpon");
  plus.android.invoke(build, "appendQueryParameter", CALLER_IS_SYNCADAPTER, "true");
  plus.android.invoke(build, "appendQueryParameter", "account_name", ACCOUNT_NAME);
  plus.android.invoke(build, "appendQueryParameter", "account_type", ACCOUNT_TYPE);
  const result = plus.android.invoke(resolver(), "insert", plus.android.invoke(build, "build"), v);
  return plus.android.invoke(plus.android.invoke(result, "getPathSegments"), "get", 1); // _id
}

// ---------- 找/建独立日历 ----------
export function ensureCalendar() {
  const list = queryCalendars();
  const mine = list.find((c) => c.name === CAL_NAME || c.calendar_displayName === CAL_NAME);
  if (mine) return String(mine._id);
  return String(createCalendar());
}

// ---------- 事件时间：周次+星期+节次 → Date ----------
function eventTimesOf(week, weekday, startSection, endSection) {
  const sset = getSettingsSnapshot();
  const secS = sset.sections[startSection - 1];
  const secE = sset.sections[endSection - 1];
  if (!secS || !secE) return null;
  const start = new Date(sset.startDate + "T00:00:00");
  start.setDate(start.getDate() + (week - 1) * 7 + (weekday - 1));
  const y = start.getFullYear();
  const mo = start.getMonth();
  const da = start.getDate();
  const [sh, sm] = secS.start.split(":").map(Number);
  const [eh, em] = secE.end.split(":").map(Number);
  return { begin: new Date(y, mo, da, sh, sm, 0), finish: new Date(y, mo, da, eh, em, 0) };
}

// ---------- 写一条课程事件 + 15 分钟提醒 ----------
function insertEvent(calendarId, s) {
  const Uri = plus.android.importClass("android.net.Uri");
  const ContentValues = plus.android.importClass("android.content.ContentValues");
  const t = eventTimesOf(s.week, s.weekday, s.startSection, s.endSection);
  if (!t) return;
  const v = new ContentValues();
  v.put("calendar_id", calendarId);
  v.put("title", s.course);
  v.put("eventLocation", s.location || "");
  v.put("description", `第${s.startSection}-${s.endSection}节${s.teacher ? " · " + s.teacher : ""}`);
  v.put("eventTimezone", timeZoneId());
  v.put("dtstart", t.begin.getTime());
  v.put("dtend", t.finish.getTime());
  v.put("hasAlarm", 1);
  const newEvent = plus.android.invoke(resolver(), "insert", Uri.parse(EVENTS_URI), v);
  const eventId = plus.android.invoke(newEvent, "getLastPathSegment");
  const r = new ContentValues();
  r.put("event_id", eventId);
  r.put("minutes", 15); // 前 15 分钟提醒
  r.put("method", 1); // METHOD_ALERT
  plus.android.invoke(resolver(), "insert", Uri.parse(REMINDERS_URI), r);
}

function writeWeek(calendarId, week, sessions) {
  for (const s of sessions) insertEvent(calendarId, { ...s, week });
}

// ---------- 删除课表日历下全部事件（清空重写最稳） ----------
function deleteAllCourseEvents(calendarId) {
  const Uri = plus.android.importClass("android.net.Uri");
  const ContentUris = plus.android.importClass("android.content.ContentUris");
  const list = queryCalendars();
  const mine = list.find((c) => String(c._id) === String(calendarId));
  if (!mine) return 0;
  const cursor = plus.android.invoke(resolver(), "query", Uri.parse(EVENTS_URI), null, null, null, null);
  const ids = [];
  while (plus.android.invoke(cursor, "moveToNext")) {
    const cid = plus.android.invoke(cursor, "getString", plus.android.invoke(cursor, "getColumnIndex", "calendar_id"));
    if (String(cid) === String(calendarId)) {
      ids.push(plus.android.invoke(cursor, "getString", plus.android.invoke(cursor, "getColumnIndex", "_id")));
    }
  }
  let removed = 0;
  for (const id of ids) {
    const del = plus.android.invoke(ContentUris, "withAppendedId", Uri.parse(EVENTS_URI), id);
    removed += plus.android.invoke(resolver(), "delete", del, null, null) || 0;
  }
  return removed;
}

// ---------- 当前教学周 ----------
function currentWeekNum() {
  const sset = getSettingsSnapshot();
  const now = new Date();
  const info = weekFromDate(sset, `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`, { clamp: true });
  return info.week;
}

// ---------- 对外主入口：全量同步（清空 + 写本周/下周） ----------
export async function syncCalendar() {
  await requestCalendarAuth();
  const calendarId = ensureCalendar();
  const removed = deleteAllCourseEvents(calendarId);
  const sset = getSettingsSnapshot();
  const bases = loadBases();
  const adjustments = loadAdjustments();
  const currentWeek = currentWeekNum();
  let written = 0;
  for (let w = currentWeek; w <= Math.min(currentWeek + 1, sset.totalWeeks); w++) {
    const { sessions } = resolveWeek(bases, adjustments, sset, w);
    writeWeek(calendarId, w, sessions);
    written += sessions.length;
  }
  return { removed, written };
}

// ---------- 清空课表事件（保留日历本体） ----------
export async function clearCalendar() {
  await requestCalendarAuth();
  const calendarId = ensureCalendar();
  return { removed: deleteAllCourseEvents(calendarId) };
}

// ---------- 删除「课表」日历本体（连带事件） ----------
export function removeCalendar() {
  const Uri = plus.android.importClass("android.net.Uri");
  const ContentUris = plus.android.importClass("android.content.ContentUris");
  const list = queryCalendars();
  const mine = list.find((c) => c.name === CAL_NAME || c.calendar_displayName === CAL_NAME);
  if (!mine) return 0;
  const build = plus.android.invoke(Uri.parse(CALENDARS_URI), "buildUpon");
  plus.android.invoke(build, "appendQueryParameter", CALLER_IS_SYNCADAPTER, "true");
  plus.android.invoke(build, "appendQueryParameter", "account_name", ACCOUNT_NAME);
  plus.android.invoke(build, "appendQueryParameter", "account_type", ACCOUNT_TYPE);
  const del = plus.android.invoke(ContentUris, "withAppendedId", plus.android.invoke(build, "build"), mine._id);
  return plus.android.invoke(resolver(), "delete", del, null, null) || 0;
}
