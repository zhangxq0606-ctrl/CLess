// OLE2 / BIFF8 / BIFF5 二进制 .xls 容器解码器
import {
  MAX_GRID_ROWS,
  MAX_GRID_COLS,
  MAX_SPAN,
  u16,
  u32,
  i32,
  concatBytes,
  latin1,
  utf16le,
  decodeSingleByte,
  scoreTableCandidate,
  gridDictToRows,
} from "./common.js";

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
