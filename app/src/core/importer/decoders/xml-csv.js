// SpreadsheetML 2003 XML 与 RFC-4180 CSV/TSV 拆表解码器
import {
  MAX_GRID_ROWS,
  MAX_GRID_COLS,
  MAX_SPAN,
  decodeXmlEntities,
  scoreTableCandidate,
  gridDictToRows,
} from "./common.js";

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
