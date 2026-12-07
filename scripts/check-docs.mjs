// 文档健康只读自检脚本（零外部依赖）：校验核心文档齐备、内部链接有效与 PROGRESS.md 条目上限
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const PUBLIC_REQUIRED_DOCS = [
  "README.md",
  "docs/ARCHITECTURE.md",
  "docs/OPERATIONS.md",
  "docs/test-phrases.md",
];

// 本地协作文档通过 .git/info/exclude 排除出公开仓库；仅当本地存在至少一份时校验三件套齐备
const LOCAL_SCAFFOLD_DOCS = ["AGENTS.md", "PROJECT.md", "PROGRESS.md"];

for (const rel of PUBLIC_REQUIRED_DOCS) {
  if (!existsSync(join(root, rel))) {
    errors.push(`缺少核心文档：${rel}`);
  }
}

if (LOCAL_SCAFFOLD_DOCS.some((rel) => existsSync(join(root, rel)))) {
  for (const rel of LOCAL_SCAFFOLD_DOCS) {
    if (!existsSync(join(root, rel))) {
      errors.push(`缺少本地协作文档：${rel}`);
    }
  }
}

function collectMarkdownFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdownFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}

function stripCodeFencesAndInline(text) {
  const withoutFences = text.replace(/```[\s\S]*?```/g, "");
  return withoutFences.replace(/`[^`\r\n]*`/g, "");
}

const docFiles = [
  ...["AGENTS.md", "PROJECT.md", "PROGRESS.md", "README.md"]
    .map((f) => join(root, f))
    .filter((p) => existsSync(p)),
  ...(existsSync(join(root, "docs")) ? collectMarkdownFiles(join(root, "docs")) : []),
];

let linkCount = 0;
const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;

for (const filePath of docFiles) {
  const raw = readFileSync(filePath, "utf8");
  const clean = stripCodeFencesAndInline(raw);
  const baseDir = dirname(filePath);
  const relFile = relative(root, filePath).replace(/\\/g, "/");

  for (const match of clean.matchAll(linkRe)) {
    const rawTarget = match[1].trim().replace(/^<|>$/g, "");
    if (
      !rawTarget ||
      rawTarget.startsWith("#") ||
      /^(https?:|mailto:|file:|conversation:|sidecar:)/i.test(rawTarget)
    ) {
      continue;
    }
    const targetPath = rawTarget.split("#")[0].split("?")[0];
    if (!targetPath) continue;
    linkCount += 1;
    const resolved = resolve(baseDir, targetPath);
    if (!existsSync(resolved)) {
      errors.push(`死链 [${relFile}] -> (${rawTarget})`);
    }
  }
}

// 校验 PROGRESS.md frontmatter 与「最近完成」条数上限（<= 20）
const progressPath = join(root, "PROGRESS.md");
let recentDoneCount = 0;
if (existsSync(progressPath)) {
  const raw = readFileSync(progressPath, "utf8");
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) {
    errors.push("PROGRESS.md 缺少 YAML frontmatter");
  } else {
    for (const key of ["lifecycle", "foundation", "active_goal", "work_status", "last_verified"]) {
      if (!new RegExp(`^${key}:`, "m").test(fmMatch[1])) {
        errors.push(`PROGRESS.md frontmatter 缺少字段：${key}`);
      }
    }
  }

  const recentHeader = raw.match(/^#\s*最近完成\s*$/m);
  if (!recentHeader || recentHeader.index === undefined) {
    errors.push("PROGRESS.md 缺少「# 最近完成」段落");
  } else {
    const after = raw.slice(recentHeader.index + recentHeader[0].length);
    const nextHeading = after.match(/\r?\n#\s+/);
    const sectionBody = nextHeading ? after.slice(0, nextHeading.index) : after;
    const items = sectionBody.match(/^-\s+/gm) ?? [];
    recentDoneCount = items.length;
    if (recentDoneCount > 20) {
      errors.push(`PROGRESS.md「最近完成」共 ${recentDoneCount} 条，超过上限 20 条`);
    }
  }
}

if (errors.length > 0) {
  console.error("文档自检失败：");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`文档自检通过：已校验 ${docFiles.length} 份文档、${linkCount} 条内链，PROGRESS 最近完成 ${recentDoneCount}/20 条`);
