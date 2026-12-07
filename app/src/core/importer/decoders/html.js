// HTML 伪装 .xls 拆表解码器（支持 rowspan / colspan / <hr> / 隐藏块过滤）
import {
  MAX_GRID_ROWS,
  MAX_GRID_COLS,
  MAX_SPAN,
  decodeXmlEntities,
  scoreTableCandidate,
} from "./common.js";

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
