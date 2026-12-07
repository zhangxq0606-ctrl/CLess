// OOXML .xlsx 容器解码器（纯 JS DEFLATE + sharedStrings + mergeCells）
import { openZipArchive } from "../inflate.js";
import {
  MAX_GRID_ROWS,
  MAX_GRID_COLS,
  MAX_SPAN,
  decodeTextBytes,
  decodeXmlEntities,
  scoreTableCandidate,
  gridDictToRows,
} from "./common.js";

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
