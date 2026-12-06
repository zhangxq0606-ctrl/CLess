// 通用文件容器解码层：把 OLE2 .xls / OOXML .xlsx / HTML / SpreadsheetML XML / CSV 统一解成标准二维网格文档
import { openZipArchive } from "./inflate.js";
import { scoreWeekdayRow } from "./text-utils.js";

const MAX_GRID_ROWS = 500;
const MAX_GRID_COLS = 64;
const MAX_SPAN = 64;

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function i32(b, o) { return u32(b, o) | 0; }

function concatBytes(list) {
  let n = 0;
  for (const c of list) n += c.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of list) { out.set(c, o); o += c.length; }
  return out;
}

function decodeWith(encoding, u8) {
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

function latin1(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return s;
}

function utf16le(u8) {
  const res = decodeWith("utf-16le", u8);
  if (res !== null) return res;
  let s = "";
  for (let i = 0; i + 1 < u8.length; i += 2) s += String.fromCharCode(u8[i] | (u8[i + 1] << 8));
  return s;
}

function decodeSingleByte(u8, codepage = 1252) {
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

function scoreListHeaderRow(row) {
  let hits = 0;
  for (const cell of row || []) {
    const s = String(cell || "").trim();
    if (!s || s.length > 16) continue;
    if (/课程|课名|星期|周几|节次|周次|上课时间|教室|地点|教师|老师/.test(s)) hits++;
  }
  return hits;
}

function scoreTableCandidate(rows, nonEmptyCount, penalty = 0) {
  const headSlice = rows.slice(0, 15);
  const hasWeekday = headSlice.some(row => scoreWeekdayRow(row) >= 5);
  const hasListHeader = headSlice.some(row => scoreListHeaderRow(row) >= 3);
  return (hasWeekday ? 10000 : hasListHeader ? 8000 : 0) + nonEmptyCount + penalty;
}

function gridDictToRows(grid) {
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

// ---------- 1. OLE2 / BIFF 二进制 .xls ----------
function secChain(bat, start) {
  const out = [];
  let s = start, guard = 0;
  while (s < 0xFFFFFFFA && guard++ < 20000) { out.push(s); s = bat[s]; }
  return out;
}

function ole2Streams(b) {
  if (b.length < 512) throw new Error("Excel 文件内容不完整（文件头截断）");
  const secShift = u16(b, 0x1e);
  const SEC = secShift >= 7 && secShift <= 16 ? (1 << secShift) : 512;
  const miniShift = u16(b, 0x20);
  const MS = miniShift >= 4 && miniShift <= 12 ? (1 << miniShift) : 64;
  const csectBAT = u32(b, 0x2c);
  const sectDirStart = u32(b, 0x30);
  const sectDifatStart = u32(b, 0x44);
  const csectDifat = u32(b, 0x48);
  const readSect = (n) => {
    const start = (n + 1) * SEC;
    if (n < 0 || start < 0 || start >= b.length) return new Uint8Array(0);
    return b.subarray(start, Math.min(b.length, start + SEC));
  };

  const batSects = [];
  for (let i = 0; i < Math.min(csectBAT, 109); i++) {
    const sid = u32(b, 0x4c + i * 4);
    if (sid < 0xFFFFFFFA) batSects.push(sid);
  }
  let difatSid = sectDifatStart;
  for (let d = 0; d < csectDifat && difatSid < 0xFFFFFFFA && batSects.length < csectBAT; d++) {
    const ds = readSect(difatSid);
    if (ds.length < SEC) break;
    const perSect = SEC / 4 - 1;
    for (let j = 0; j < perSect && batSects.length < csectBAT; j++) {
      const sid = u32(ds, j * 4);
      if (sid < 0xFFFFFFFA) batSects.push(sid);
    }
    difatSid = u32(ds, SEC - 4);
  }

  const bat = [];
  for (const sid of batSects) {
    const s = readSect(sid);
    for (let j = 0; j + 4 <= s.length; j += 4) bat.push(u32(s, j));
  }

  const miniCutoff = u32(b, 0x38) || 4096;
  const dirBuf = concatBytes(secChain(bat, sectDirStart).map(readSect));
  const streams = {};
  for (let off = 0; off + 128 <= dirBuf.length; off += 128) {
    const nameLen = u16(dirBuf, off + 64);
    const name = utf16le(dirBuf.subarray(off, off + Math.max(0, Math.min(64, nameLen - 2)))).replace(/\0/g, "");
    const type = dirBuf[off + 66];
    if (type !== 1 && type !== 2 && type !== 5) continue;
    streams[name.toLowerCase()] = { start: u32(dirBuf, off + 116), size: u32(dirBuf, off + 120), type };
  }

  const sectSSATStart = u32(b, 0x60);
  const ssat = [];
  if (sectSSATStart < 0xFFFFFFFA) {
    for (const s of secChain(bat, sectSSATStart)) {
      const d = readSect(s);
      for (let j = 0; j + 4 <= d.length; j += 4) ssat.push(u32(d, j));
    }
  }
  const root = streams["root entry"];
  const miniStream = root && root.size > 0 ? concatBytes(secChain(bat, root.start).map(readSect)) : new Uint8Array(0);

  return function stream(name) {
    const st = streams[String(name || "").toLowerCase()];
    if (!st) return null;
    const useMini = st.type === 2 && st.size < miniCutoff && miniStream.length > 0;
    if (!useMini) return concatBytes(secChain(bat, st.start).map(readSect)).subarray(0, st.size);
    const chunks = [];
    let s = st.start, guard = 0;
    while (s < 0xFFFFFFFA && guard++ < 20000) {
      chunks.push(miniStream.subarray(s * MS, s * MS + MS));
      s = ssat[s];
    }
    return concatBytes(chunks).subarray(0, st.size);
  };
}

function parseBiffSst(wb, sstPos) {
  const len0 = u16(wb, sstPos + 2);
  const chunks = [wb.subarray(sstPos + 4, sstPos + 4 + len0)];
  let q = sstPos + 4 + len0;
  while (q + 4 <= wb.length && u16(wb, q) === 0x003C) {
    const l2 = u16(wb, q + 2);
    chunks.push(wb.subarray(q + 4, q + 4 + l2));
    q += 4 + l2;
  }

  let ci = 0, off = 0;
  const readByte = () => {
    while (ci < chunks.length && off >= chunks[ci].length) { ci++; off = 0; }
    if (ci >= chunks.length) return null;
    return chunks[ci][off++];
  };
  const readU16 = () => {
    const lo = readByte(), hi = readByte();
    return lo === null || hi === null ? 0 : (lo | (hi << 8));
  };
  const readU32 = () => {
    const a = readByte(), b = readByte(), c = readByte(), d = readByte();
    return d === null ? 0 : ((a | (b << 8) | (c << 16) | (d << 24)) >>> 0);
  };
  const skipBytes = (n) => {
    let rem = n;
    while (rem > 0 && ci < chunks.length) {
      const avail = chunks[ci].length - off;
      if (avail <= rem) { rem -= avail; ci++; off = 0; }
      else { off += rem; rem = 0; }
    }
  };

  readU32(); // cstTotal
  const uniq = readU32();
  const strings = [];

  for (let i = 0; i < uniq && ci < chunks.length; i++) {
    const cch = readU16();
    const flag = readByte();
    if (flag === null) break;
    let wide = (flag & 0x01) !== 0;
    const hasPhonetic = (flag & 0x04) !== 0;
    const hasRichText = (flag & 0x08) !== 0;
    const cRun = hasRichText ? readU16() : 0;
    const cbExt = hasPhonetic ? readU32() : 0;

    let str = "";
    let remChars = cch;
    while (remChars > 0 && ci < chunks.length) {
      if (off >= chunks[ci].length) {
        ci++; off = 0;
        if (ci >= chunks.length) break;
        const contFlag = chunks[ci][off++];
        wide = (contFlag & 0x01) !== 0;
      }
      const step = wide ? 2 : 1;
      const availChars = Math.floor((chunks[ci].length - off) / step);
      const take = Math.min(remChars, availChars);
      if (take > 0) {
        const slice = chunks[ci].subarray(off, off + take * step);
        str += wide ? utf16le(slice) : latin1(slice);
        off += take * step;
        remChars -= take;
      } else {
        ci++; off = 0;
      }
    }
    if (cRun > 0) skipBytes(cRun * 4);
    if (cbExt > 0) skipBytes(cbExt);
    strings.push(str.replace(/\0+$/, ""));
  }
  return strings;
}

function decodeRk(rk) {
  const div100 = (rk & 0x01) !== 0;
  const isInt = (rk & 0x02) !== 0;
  let val;
  if (isInt) {
    val = (rk | 0) >> 2;
  } else {
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setUint32(0, 0, true);
    dv.setUint32(4, rk & 0xFFFFFFFC, true);
    val = dv.getFloat64(0, true);
  }
  return div100 ? val / 100 : val;
}

function decodeBiffString(wb, d, len, biff8, codepage) {
  if (len < 3) return "";
  const cch = u16(wb, d);
  if (biff8) {
    const flag = wb[d + 2];
    let pos = d + 3;
    if (flag & 0x08) pos += 2;
    if (flag & 0x04) pos += 4;
    if (flag & 0x01) return utf16le(wb.subarray(pos, Math.min(d + len, pos + cch * 2)));
    return latin1(wb.subarray(pos, Math.min(d + len, pos + cch)));
  }
  return decodeSingleByte(wb.subarray(d + 2, Math.min(d + len, d + 2 + cch)), codepage);
}

export function parseOle2GridWithSpans(b) {
  b = b instanceof Uint8Array ? b : new Uint8Array(b);
  const getStream = ole2Streams(b);
  const wb = getStream("Workbook") || getStream("Book");
  if (!wb) throw new Error("不是有效的 Excel 文件（找不到 Workbook 流）");

  let codepage = 1252;
  let biff8 = true;
  let strings = [];

  {
    let pos = 0;
    while (pos + 4 <= wb.length) {
      const rec = u16(wb, pos), len = u16(wb, pos + 2), d = pos + 4;
      if (d + len > wb.length) break;
      if (rec === 0x002F) {
        throw new Error("Excel 文件已加密保护，请先解除保护或用 WPS/Excel 另存为无密码 .xls/.xlsx");
      } else if ((rec === 0x0809 || rec === 0x0409 || rec === 0x0209 || rec === 0x0009) && len >= 4 && pos === 0) {
        biff8 = rec === 0x0809 && u16(wb, d) >= 0x0600;
      } else if (rec === 0x0042 && len >= 2) {
        codepage = u16(wb, d);
      } else if (rec === 0x00FC) {
        strings = parseBiffSst(wb, pos);
      }
      pos += 4 + len;
    }
  }

  const sheets = [];
  let curSheet = null;
  let pos = 0;
  let lastFormulaPos = null;

  while (pos + 4 <= wb.length) {
    const rec = u16(wb, pos), len = u16(wb, pos + 2), d = pos + 4;
    if (d + len > wb.length) break;
    if ((rec === 0x0809 || rec === 0x0409 || rec === 0x0209 || rec === 0x0009) && len >= 4) {
      const subType = u16(wb, d + 2);
      biff8 = rec === 0x0809 && u16(wb, d) >= 0x0600;
      if (subType === 0x0010 || pos > 0 || rec !== 0x0809) {
        curSheet = { grid: {}, rowSpans: {}, colSpans: {} };
        sheets.push(curSheet);
      }
    } else if (curSheet) {
      const curGrid = curSheet.grid;
      if (rec === 0x00FD && len >= 10) {
        const r = u16(wb, d), c = u16(wb, d + 2), idx = u32(wb, d + 6);
        if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) curGrid[r + "," + c] = strings[idx] ?? "";
      } else if ((rec === 0x0204 || rec === 0x00D6) && len >= 8) {
        const r = u16(wb, d), c = u16(wb, d + 2);
        if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) curGrid[r + "," + c] = decodeBiffString(wb, d + 6, len - 6, biff8, codepage);
      } else if (rec === 0x0004 && len >= 8) {
        const r = u16(wb, d), c = u16(wb, d + 2), cch = wb[d + 7];
        if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) curGrid[r + "," + c] = decodeSingleByte(wb.subarray(d + 8, Math.min(d + len, d + 8 + cch)), codepage);
      } else if (rec === 0x0203 && len >= 14) {
        const r = u16(wb, d), c = u16(wb, d + 2);
        if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) {
          const dv = new DataView(wb.buffer, wb.byteOffset + d + 6, 8);
          curGrid[r + "," + c] = String(dv.getFloat64(0, true));
        }
      } else if (rec === 0x027E && len >= 10) {
        const r = u16(wb, d), c = u16(wb, d + 2);
        if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) curGrid[r + "," + c] = String(decodeRk(i32(wb, d + 6)));
      } else if (rec === 0x00BD && len >= 6) {
        const r = u16(wb, d), colFirst = u16(wb, d + 2);
        const count = Math.floor((len - 6) / 6);
        for (let k = 0; k < count; k++) {
          const col = colFirst + k;
          if (r < MAX_GRID_ROWS && col < MAX_GRID_COLS) curGrid[r + "," + col] = String(decodeRk(i32(wb, d + 4 + k * 6 + 2)));
        }
      } else if (rec === 0x00E5 && len >= 2) {
        const cmcs = u16(wb, d);
        for (let k = 0; k < cmcs && d + 2 + k * 8 + 8 <= d + len; k++) {
          const off = d + 2 + k * 8;
          const rwFirst = u16(wb, off), rwLast = u16(wb, off + 2), colFirst = u16(wb, off + 4), colLast = u16(wb, off + 6);
          if (rwFirst < MAX_GRID_ROWS && colFirst < MAX_GRID_COLS) {
            if (rwLast > rwFirst) curSheet.rowSpans[rwFirst + "," + colFirst] = Math.min(MAX_SPAN, rwLast - rwFirst + 1);
            if (colLast > colFirst) curSheet.colSpans[rwFirst + "," + colFirst] = Math.min(MAX_SPAN, colLast - colFirst + 1);
          }
        }
      } else if (rec === 0x0006 && len >= 20) {
        const r = u16(wb, d), c = u16(wb, d + 2);
        if (u16(wb, d + 12) !== 0xFFFF) {
          if (r < MAX_GRID_ROWS && c < MAX_GRID_COLS) {
            const dv = new DataView(wb.buffer, wb.byteOffset + d + 6, 8);
            curGrid[r + "," + c] = String(dv.getFloat64(0, true));
          }
          lastFormulaPos = null;
        } else {
          lastFormulaPos = { r, c };
        }
      } else if (rec === 0x0207 && lastFormulaPos) {
        if (lastFormulaPos.r < MAX_GRID_ROWS && lastFormulaPos.c < MAX_GRID_COLS) {
          curGrid[lastFormulaPos.r + "," + lastFormulaPos.c] = decodeBiffString(wb, d, len, biff8, codepage);
        }
        lastFormulaPos = null;
      } else if (rec !== 0x0207) {
        lastFormulaPos = null;
      }
    }
    pos += 4 + len;
  }

  let best = null;
  let bestScore = -1;
  for (const sh of sheets) {
    const cellCount = Object.keys(sh.grid).length;
    if (cellCount === 0) continue;
    const rows = gridDictToRows(sh.grid);
    const score = scoreTableCandidate(rows, cellCount);
    if (score > bestScore) {
      bestScore = score;
      best = { rows, rowSpansMap: sh.rowSpans, colSpansMap: sh.colSpans };
    }
  }
  if (!best) throw new Error("Excel 文件里没有读取到单元格内容");
  const rowSpans = best.rows.map((row, r) => row.map((_, c) => best.rowSpansMap[r + "," + c] || 1));
  const colSpans = best.rows.map((row, r) => row.map((_, c) => best.colSpansMap[r + "," + c] || 1));
  return { rows: best.rows, rowSpans, colSpans, imageCount: 0 };
}

// ---------- 2. OOXML .xlsx（纯 JS 轻量解码） ----------
function decodeXmlEntities(s) {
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

function colLettersToIndex(letters) {
  let n = 0;
  const s = String(letters || "").toUpperCase();
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i) - 64;
    if (code < 1 || code > 26) return -1;
    n = n * 26 + code;
  }
  return n - 1;
}

function parseCellRef(ref) {
  const m = String(ref || "").match(/^([A-Za-z]{1,3})(\d+)$/);
  if (!m) return null;
  const c = colLettersToIndex(m[1]);
  const r = Number(m[2]) - 1;
  if (c < 0 || r < 0) return null;
  return { r, c };
}

function parseXlsxSharedStrings(xml) {
  const out = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let m;
  while ((m = siRe.exec(xml)) !== null) {
    const inner = m[1];
    const tParts = [];
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
    let tm;
    while ((tm = tRe.exec(inner)) !== null) tParts.push(decodeXmlEntities(tm[1]));
    out.push(tParts.join("").replace(/\r\n?/g, "\n"));
  }
  return out;
}

function parseSingleXlsxSheet(xml, sharedStrings) {
  const grid = {};
  const rowSpansMap = {};
  const colSpansMap = {};

  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/gi;
  let rm;
  let autoR = 0;
  while ((rm = rowRe.exec(xml)) !== null) {
    const rAttr = rm[1] || "";
    const explicitR = rAttr.match(/\br\s*=\s*["'](\d+)/i);
    const curR = explicitR ? Number(explicitR[1]) - 1 : autoR;
    autoR = curR + 1;
    if (curR < 0 || curR >= MAX_GRID_ROWS) continue;

    const cellRe = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cm;
    let autoC = 0;
    while ((cm = cellRe.exec(rm[2])) !== null) {
      const cAttr = cm[1] || "";
      const body = cm[2] || "";
      const refMatch = cAttr.match(/\br\s*=\s*["']([A-Za-z]+\d+)/i);
      const pos = refMatch ? parseCellRef(refMatch[1]) : { r: curR, c: autoC };
      if (!pos) continue;
      autoC = pos.c + 1;
      if (pos.r >= MAX_GRID_ROWS || pos.c >= MAX_GRID_COLS) continue;

      const typeMatch = cAttr.match(/\bt\s*=\s*["']([a-zA-Z]+)["']/i);
      const cellType = typeMatch ? typeMatch[1] : "";
      let val = "";

      if (cellType === "inlineStr") {
        const parts = [];
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
        let tm;
        while ((tm = tRe.exec(body)) !== null) parts.push(decodeXmlEntities(tm[1]));
        val = parts.join("");
      } else {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
        if (vMatch) {
          const rawV = decodeXmlEntities(vMatch[1]).trim();
          if (cellType === "s") {
            const idx = Number(rawV);
            val = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : "";
          } else {
            val = rawV;
          }
        }
      }

      const cleanVal = String(val || "").replace(/\r\n?/g, "\n").trim();
      if (cleanVal) grid[pos.r + "," + pos.c] = cleanVal;
    }
  }

  const mergeRe = /<mergeCell\b[^>]*\bref\s*=\s*["']([A-Za-z]+\d+):([A-Za-z]+\d+)["']/gi;
  let mm;
  while ((mm = mergeRe.exec(xml)) !== null) {
    const p1 = parseCellRef(mm[1]);
    const p2 = parseCellRef(mm[2]);
    if (!p1 || !p2) continue;
    if (p1.r < MAX_GRID_ROWS && p1.c < MAX_GRID_COLS) {
      if (p2.r > p1.r) rowSpansMap[p1.r + "," + p1.c] = Math.min(MAX_SPAN, p2.r - p1.r + 1);
      if (p2.c > p1.c) colSpansMap[p1.r + "," + p1.c] = Math.min(MAX_SPAN, p2.c - p1.c + 1);
    }
  }

  const rows = gridDictToRows(grid);
  const rowSpans = rows.map((row, r) => row.map((_, c) => rowSpansMap[r + "," + c] || 1));
  const colSpans = rows.map((row, r) => row.map((_, c) => colSpansMap[r + "," + c] || 1));
  return { rows, rowSpans, colSpans, nonEmpty: Object.keys(grid).length };
}

export function parseXlsxGridWithSpans(bytes) {
  const zip = openZipArchive(bytes);
  const sheetPaths = zip.names
    .filter(n => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (sheetPaths.length === 0) {
    throw new Error("该压缩文件不是有效的 .xlsx 表格（未找到工作表）");
  }

  const ssBytes = zip.readEntry("xl/sharedStrings.xml");
  const sharedStrings = ssBytes ? parseXlsxSharedStrings(decodeTextBytes(ssBytes, { strictEncoding: false })) : [];
  const imageCount = zip.names.filter(n => /^xl\/media\//i.test(n)).length;

  let best = null;
  let bestScore = -1;
  for (const sp of sheetPaths) {
    const sheetBytes = zip.readEntry(sp);
    if (!sheetBytes) continue;
    const xml = decodeTextBytes(sheetBytes, { strictEncoding: false });
    const parsed = parseSingleXlsxSheet(xml, sharedStrings);
    const score = scoreTableCandidate(parsed.rows, parsed.nonEmpty);
    if (score > bestScore) {
      bestScore = score;
      best = { ...parsed, sheetName: sp, imageCount };
    }
  }
  if (!best || (best.rows.length === 0 && imageCount === 0)) {
    throw new Error(".xlsx 文件里没有读取到单元格内容");
  }
  return best;
}

// ---------- 3. HTML 伪装 .xls 拆表（含 rowspan / colspan / <hr> / 隐藏块过滤） ----------
function stripHiddenHtmlBlocks(html) {
  // 剔除 display:none 或 visibility:hidden 的隐藏重复视图块（常见于部分教务导出页）
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(div|span|p|table)\b[^>]*style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "");
}

function cleanHtmlCell(raw) {
  let s = String(raw || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<hr\b[^>]*\/?>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  s = decodeXmlEntities(s).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n");
  return s.replace(/\n{3,}/g, "\n\n").trim();
}

function extractBalancedTables(html) {
  const tables = [];
  const re = /<\/?table\b[^>]*>/gi;
  const stack = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    if (/^<table\b/i.test(m[0])) {
      stack.push(m.index);
    } else if (stack.length > 0) {
      const start = stack.pop();
      tables.push(html.slice(start, m.index + m[0].length));
    }
  }
  return tables;
}

function parseSingleHtmlTable(tableHtml) {
  const rows = [];
  const rowSpans = [];
  const colSpans = [];
  const occupied = [];
  const trMatches = (tableHtml.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []).slice(0, MAX_GRID_ROWS);
  const imageCount = (tableHtml.match(/<img\b/gi) || []).length;

  for (let r = 0; r < trMatches.length; r++) {
    if (!rows[r]) rows[r] = [];
    if (!rowSpans[r]) rowSpans[r] = [];
    if (!colSpans[r]) colSpans[r] = [];
    if (!occupied[r]) occupied[r] = [];
    let c = 0;
    const cellRe = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let cm;
    while ((cm = cellRe.exec(trMatches[r])) !== null && c < MAX_GRID_COLS) {
      while (occupied[r][c] && c < MAX_GRID_COLS) {
        if (rows[r][c] === undefined) rows[r][c] = "";
        if (rowSpans[r][c] === undefined) rowSpans[r][c] = 1;
        if (colSpans[r][c] === undefined) colSpans[r][c] = 1;
        c++;
      }
      if (c >= MAX_GRID_COLS) break;
      const attrs = cm[2] || "";
      const maxRemRows = Math.max(1, trMatches.length - r);
      const rs = Math.min(MAX_SPAN, maxRemRows, Math.max(1, Number((attrs.match(/rowspan\s*=\s*["']?(\d+)/i) || [])[1] || 1)));
      const cs = Math.min(MAX_SPAN, Math.max(1, Number((attrs.match(/colspan\s*=\s*["']?(\d+)/i) || [])[1] || 1)));
      const text = cleanHtmlCell(cm[3]);
      rows[r][c] = text;
      rowSpans[r][c] = rs;
      colSpans[r][c] = cs;
      for (let dr = 0; dr < rs && r + dr < MAX_GRID_ROWS; dr++) {
        for (let dc = 0; dc < cs && c + dc < MAX_GRID_COLS; dc++) {
          if (!occupied[r + dr]) occupied[r + dr] = [];
          occupied[r + dr][c + dc] = true;
          if (!rows[r + dr]) rows[r + dr] = [];
          if (!rowSpans[r + dr]) rowSpans[r + dr] = [];
          if (!colSpans[r + dr]) colSpans[r + dr] = [];
          if (dr > 0 || dc > 0) {
            rows[r + dr][c + dc] = "";
            rowSpans[r + dr][c + dc] = 1;
            colSpans[r + dr][c + dc] = 1;
          }
        }
      }
      c += cs;
    }
  }
  const width = Math.max(0, ...rows.map(r => r.length));
  for (let r = 0; r < rows.length; r++) {
    while (rows[r].length < width) {
      rows[r].push("");
      rowSpans[r].push(1);
      colSpans[r].push(1);
    }
  }
  return { rows, rowSpans, colSpans, imageCount };
}

export function parseHtmlTableGrid(html) {
  const cleaned = stripHiddenHtmlBlocks(html);
  const tables = extractBalancedTables(cleaned);
  if (!tables.length) {
    const imgCount = (cleaned.match(/<img\b/gi) || []).length;
    if (imgCount > 0) return { rows: [], rowSpans: [], colSpans: [], imageCount: imgCount };
    throw new Error("网页表格里没有找到 <table>");
  }
  let best = null;
  let bestScore = -1;
  for (const t of tables) {
    const parsed = parseSingleHtmlTable(t);
    const nonEmpty = parsed.rows.reduce((sum, r) => sum + r.filter(Boolean).length, 0);
    const nestedPenalty = (t.match(/<table\b/gi) || []).length > 1 ? -1000 : 0;
    const score = scoreTableCandidate(parsed.rows, nonEmpty, nestedPenalty);
    if (score > bestScore) { bestScore = score; best = parsed; }
  }
  if (!best || (best.rows.length === 0 && best.imageCount === 0)) throw new Error("网页表格内容为空");
  return best;
}

// ---------- 4. SpreadsheetML 2003 XML 拆表 ----------
export function parseXmlSpreadsheetGrid(xml) {
  const s = String(xml || "");
  const tableMatches = s.match(/<Table\b[^>]*>[\s\S]*?<\/Table>/gi) || [];
  if (!tableMatches.length) throw new Error("XML 表格里没有找到 <Table>");

  let best = null;
  let bestScore = -1;
  for (const tbl of tableMatches) {
    const grid = {};
    const rowSpans = {};
    const colSpans = {};
    const occupied = {};
    const rowRe = /<Row\b([^>]*)>([\s\S]*?)<\/Row>/gi;
    let rIdx = 0;
    let rm;
    while ((rm = rowRe.exec(tbl)) !== null) {
      const rAttr = rm[1] || "";
      const explicitR = rAttr.match(/ss:Index\s*=\s*["'](\d+)/i);
      if (explicitR) rIdx = Number(explicitR[1]) - 1;
      if (rIdx >= MAX_GRID_ROWS) break;
      let cIdx = 0;
      const cellRe = /<Cell\b([^>]*)(?:\/>|>([\s\S]*?)<\/Cell>)/gi;
      let cm;
      while ((cm = cellRe.exec(rm[2])) !== null && cIdx < MAX_GRID_COLS) {
        const cAttr = cm[1] || "";
        const explicitC = cAttr.match(/ss:Index\s*=\s*["'](\d+)/i);
        if (explicitC) cIdx = Number(explicitC[1]) - 1;
        while (occupied[rIdx + "," + cIdx] && cIdx < MAX_GRID_COLS) cIdx++;
        if (cIdx >= MAX_GRID_COLS) break;

        const ma = Math.min(MAX_SPAN, Math.max(0, Number((cAttr.match(/ss:MergeAcross\s*=\s*["'](\d+)/i) || [])[1] || 0)));
        const md = Math.min(MAX_SPAN, Math.max(0, Number((cAttr.match(/ss:MergeDown\s*=\s*["'](\d+)/i) || [])[1] || 0)));
        const dataMatch = (cm[2] || "").match(/<(?:ss:)?Data\b[^>]*>([\s\S]*?)<\/(?:ss:)?Data>/i);
        const text = decodeXmlEntities(String(dataMatch ? dataMatch[1] : "").replace(/<[^>]+>/g, ""))
          .replace(/\r\n?/g, "\n").trim();

        grid[rIdx + "," + cIdx] = text;
        if (md > 0) rowSpans[rIdx + "," + cIdx] = md + 1;
        if (ma > 0) colSpans[rIdx + "," + cIdx] = ma + 1;
        for (let dr = 0; dr <= md; dr++) {
          for (let dc = 0; dc <= ma; dc++) {
            occupied[(rIdx + dr) + "," + (cIdx + dc)] = true;
          }
        }
        cIdx += ma + 1;
      }
      rIdx++;
    }
    const rows = gridDictToRows(grid);
    const spanRows = rows.map((row, r) => row.map((_, c) => rowSpans[r + "," + c] || 1));
    const spanCols = rows.map((row, r) => row.map((_, c) => colSpans[r + "," + c] || 1));
    const score = scoreTableCandidate(rows, Object.keys(grid).length);
    if (score > bestScore) { bestScore = score; best = { rows, rowSpans: spanRows, colSpans: spanCols, imageCount: 0 }; }
  }
  return best || { rows: [], rowSpans: [], colSpans: [], imageCount: 0 };
}

// ---------- 5. TSV / CSV 拆表（支持 RFC-4180 引号内逗号） ----------
function parseCsvLine(line, sep) {
  if (sep === "\t") return line.split("\t").map(c => c.replace(/^"|"$/g, "").trim());
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === "\"") {
        if (line[i + 1] === "\"") { cur += "\""; i++; }
        else inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === "\"") {
      inQuotes = true;
    } else if (ch === sep) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function parseDelimitedGrid(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n").filter(l => l.trim());
  if (!lines.length) return { rows: [], rowSpans: null, colSpans: null, imageCount: 0 };
  const sep = lines.some(l => l.includes("\t")) ? "\t" : ",";
  const rows = lines.slice(0, MAX_GRID_ROWS).map(l => parseCsvLine(l, sep).slice(0, MAX_GRID_COLS));
  return { rows, rowSpans: null, colSpans: null, imageCount: 0 };
}

// ---------- 统一文档解码入口 ----------
export function decodeCourseDocument(bytesOrText) {
  const format = detectFileKind(bytesOrText);
  let parsed;
  if (format === "ole2") {
    parsed = parseOle2GridWithSpans(bytesOrText);
  } else if (format === "xlsx") {
    parsed = parseXlsxGridWithSpans(bytesOrText);
  } else if (format === "html") {
    parsed = parseHtmlTableGrid(decodeTextBytes(bytesOrText));
  } else if (format === "xml") {
    parsed = parseXmlSpreadsheetGrid(decodeTextBytes(bytesOrText));
  } else {
    parsed = parseDelimitedGrid(decodeTextBytes(bytesOrText));
  }
  return {
    format,
    rows: parsed.rows || [],
    rowSpans: parsed.rowSpans || null,
    colSpans: parsed.colSpans || null,
    imageCount: parsed.imageCount || 0,
    sheetName: parsed.sheetName || "",
    warnings: [],
  };
}
