// 通用文件容器解码统一调度与聚合出口（按格式拆分为 decoders/ 子模块，100% 向后兼容旧导出）
import { decodeTextBytes, detectFileKind } from "./decoders/common.js";
import { parseOle2GridWithSpans } from "./decoders/ole2.js";
import { parseXlsxGridWithSpans } from "./decoders/xlsx.js";
import { parseHtmlTableGrid } from "./decoders/html.js";
import { parseXmlSpreadsheetGrid, parseDelimitedGrid } from "./decoders/xml-csv.js";

export {
  decodeTextBytes,
  detectFileKind,
  parseOle2GridWithSpans,
  parseXlsxGridWithSpans,
  parseHtmlTableGrid,
  parseXmlSpreadsheetGrid,
  parseDelimitedGrid,
};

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
