// 容器解码公共工具：字节读写、编码识别（UTF-8/UTF-16/GBK）、实体解码与候选表评分
import { scoreWeekdayRow } from "../text-utils.js";

export const MAX_GRID_ROWS = 500;
export const MAX_GRID_COLS = 64;
export const MAX_SPAN = 64;

export function u16(b, o) { return b[o] | (b[o + 1] << 8); }
export function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
export function i32(b, o) { return u32(b, o) | 0; }

export function concatBytes(list) {
  let n = 0;
  for (const c of list) n += c.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of list) { out.set(c, o); o += c.length; }
  return out;
}

export function decodeWith(encoding, u8) {
  try {
    if (typeof TextDecoder === "undefined") return null;
    return new TextDecoder(encoding).decode(u8);
  } catch { return null; }
}

function decodeUtf8Strict(u8) {
  if (typeof TextDecoder !== "undefined") {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(u8); } catch { return null; }
  }
  // App-Plus V8 缺少 TextDecoder 时的纯 JS UTF-8 兜底
  let out = "";
  for (let i = 0; i < u8.length; ) {
    const b0 = u8[i];
    if (b0 < 0x80) { out += String.fromCharCode(b0); i++; continue; }
    if ((b0 & 0xE0) === 0xC0) {
      if (i + 1 >= u8.length || (u8[i + 1] & 0xC0) !== 0x80) return null;
      const cp = ((b0 & 0x1F) << 6) | (u8[i + 1] & 0x3F);
      if (cp < 0x80) return null;
      out += String.fromCharCode(cp); i += 2; continue;
    }
    if ((b0 & 0xF0) === 0xE0) {
      if (i + 2 >= u8.length || (u8[i + 1] & 0xC0) !== 0x80 || (u8[i + 2] & 0xC0) !== 0x80) return null;
      const cp = ((b0 & 0x0F) << 12) | ((u8[i + 1] & 0x3F) << 6) | (u8[i + 2] & 0x3F);
      if (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
      out += String.fromCharCode(cp); i += 3; continue;
    }
    if ((b0 & 0xF8) === 0xF0) {
      if (i + 3 >= u8.length || (u8[i + 1] & 0xC0) !== 0x80 || (u8[i + 2] & 0xC0) !== 0x80 || (u8[i + 3] & 0xC0) !== 0x80) return null;
      const cp = ((b0 & 0x07) << 18) | ((u8[i + 1] & 0x3F) << 12) | ((u8[i + 2] & 0x3F) << 6) | (u8[i + 3] & 0x3F);
      if (cp < 0x10000 || cp > 0x10FFFF) return null;
      out += String.fromCodePoint(cp); i += 4; continue;
    }
    return null;
  }
  return out;
}

export function latin1(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return s;
}

export function utf16le(u8) {
  const res = decodeWith("utf-16le", u8);
  if (res !== null) return res;
  let s = "";
  for (let i = 0; i + 1 < u8.length; i += 2) s += String.fromCharCode(u8[i] | (u8[i + 1] << 8));
  return s;
}

export function decodeSingleByte(u8, codepage = 1252) {
  const hasHigh = u8.some(x => x >= 0x80);
  if (codepage === 936 || codepage === 54936 || (hasHigh && codepage !== 1252)) {
    const gbk = decodeWith("gb18030", u8) ?? decodeWith("gbk", u8);
    if (gbk !== null) return gbk;
  }
  return latin1(u8);
}

export function decodeTextBytes(input, { strictEncoding = true } = {}) {
  if (typeof input === "string") return input;
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
  if (b.length === 0) return "";
  if (b[0] === 0xFF && b[1] === 0xFE) return utf16le(b.subarray(2));
  if (b[0] === 0xFE && b[1] === 0xFF) return decodeWith("utf-16be", b.subarray(2)) ?? latin1(b.subarray(2));
  const raw = b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF ? b.subarray(3) : b;

  const head = latin1(raw.subarray(0, Math.min(raw.length, 2048))).toLowerCase();
  const csMatch = head.match(/charset\s*=\s*["']?([a-z0-9_-]+)/i) || head.match(/encoding\s*=\s*["']([a-z0-9_-]+)/i);
  const declared = csMatch ? csMatch[1].toLowerCase() : "";
  if (/^(gb2312|gbk|gb18030)$/.test(declared)) {
    const gbk = decodeWith("gb18030", raw) ?? decodeWith("gbk", raw);
    if (gbk !== null) return gbk;
    if (strictEncoding) throw new Error("该文件采用旧版 GBK 编码，当前设备暂不支持直接解码，请用 WPS/Excel 另存为标准 .xlsx/.xls 或 UTF-8 文件");
    return latin1(raw);
  }
  const utf8 = decodeUtf8Strict(raw);
  if (utf8 !== null) return utf8;
  const gbk = decodeWith("gb18030", raw) ?? decodeWith("gbk", raw);
  if (gbk !== null) return gbk;
  if (strictEncoding) throw new Error("该文件不是 UTF-8 编码（疑似旧版 GBK），当前设备暂不支持直接解码，请用 WPS/Excel 另存为标准 .xlsx/.xls");
  return latin1(raw);
}

export function detectFileKind(input) {
  if (typeof input === "string") {
    const low = input.trim().slice(0, 4096).toLowerCase();
    if (/<workbook[\s>]/i.test(low) && /<worksheet[\s>]/i.test(low)) return "xml";
    if (/<table[\s>]/i.test(low) && /<tr[\s>]/i.test(low)) return "html";
    return "text";
  }
  const b = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
  if (b.length >= 8 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0 && b[4] === 0xA1 && b[5] === 0xB1 && b[6] === 0x1A && b[7] === 0xE1) {
    return "ole2";
  }
  if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B && (b[2] === 0x03 || b[2] === 0x05)) {
    return "xlsx";
  }
  const sample = decodeTextBytes(b.subarray(0, Math.min(b.length, 8192)), { strictEncoding: false }).toLowerCase();
  if (/<workbook[\s>]/i.test(sample) && (/<worksheet[\s>]/i.test(sample) || /schemas-microsoft-com:office:spreadsheet/i.test(sample))) return "xml";
  if (/<table[\s>]/i.test(sample) || (/<html[\s>]/i.test(sample) && /<tr[\s>]/i.test(sample)) || /<tr[\s>][\s\S]*<t[dh][\s>]/i.test(sample)) return "html";
  return "text";
}

export function decodeXmlEntities(s) {
  return String(s || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const cp = Number(n);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const cp = parseInt(h, 16);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : "";
    })
    // 处理 Excel XML 转义换行 _x000A_ / _x000D_
    .replace(/_x000D_/gi, "")
    .replace(/_x000A_/gi, "\n");
}

function scoreListHeaderRow(row) {
  let hits = 0;
  for (const cell of row || []) {
    const s = String(cell || "").trim();
    if (!s || s.length > 16) continue;
    if (/课程|课名|星期|周几|节次|周次|上课时间|教室|地点|教师|老师/.test(s)) hits++;
  }
  return hits;
}

export function scoreTableCandidate(rows, nonEmptyCount, penalty = 0) {
  const headSlice = rows.slice(0, 15);
  const hasWeekday = headSlice.some(row => scoreWeekdayRow(row) >= 5);
  const hasListHeader = headSlice.some(row => scoreListHeaderRow(row) >= 3);
  return (hasWeekday ? 10000 : hasListHeader ? 8000 : 0) + nonEmptyCount + penalty;
}

export function gridDictToRows(grid) {
  const keys = Object.keys(grid);
  if (!keys.length) return [];
  let maxR = -1, maxC = -1;
  for (const k of keys) {
    const sep = k.indexOf(",");
    const r = Number(k.slice(0, sep));
    const c = Number(k.slice(sep + 1));
    if (r >= 0 && r < MAX_GRID_ROWS && r > maxR) maxR = r;
    if (c >= 0 && c < MAX_GRID_COLS && c > maxC) maxC = c;
  }
  if (maxR < 0 || maxC < 0) return [];
  const rows = [];
  for (let r = 0; r <= maxR; r++) {
    const row = [];
    for (let c = 0; c <= maxC; c++) row.push(grid[r + "," + c] ?? "");
    rows.push(row);
  }
  return rows;
}
