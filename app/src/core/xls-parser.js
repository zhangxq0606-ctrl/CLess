// 通用教务导出课表解析统一出口（零依赖纯 JS，100% 向后兼容旧导出）
// 架构：容器解码层（decoders.js + inflate.js） × 插件化提取层（plugins/ + registry.js）
export {
  decodeTextBytes,
  detectFileKind,
  parseOle2GridWithSpans,
  parseXlsxGridWithSpans,
  parseHtmlTableGrid,
  parseXmlSpreadsheetGrid,
  parseDelimitedGrid,
  decodeCourseDocument,
} from "./importer/decoders.js";

export {
  parseWeeksFromMeta,
  parseSectionsFromMeta,
  matchWeekdayCell,
} from "./importer/text-utils.js";

export {
  registerExtractor,
  getExtractors,
  gridToCompactText,
  formatUnparsedCellsForAi,
  extractCoursesFromGrid,
  parseCourseFile,
} from "./importer/registry.js";
