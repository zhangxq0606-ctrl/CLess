// 全局非 scoped CSS 类名防撞只读自检（零外部依赖）
// 约定：App.vue 持有全站共享设计令牌与基础原语；各页面/组件 .vue 仅定义自身私有类名，禁止跨文件重复声明同一主类
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const appSrcDir = join(root, "app", "src");

function collectVueFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectVueFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith(".vue")) out.push(full);
  }
  return out;
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

// 递归解析 CSS 规则块，跳过 @keyframes，保留 @media/@supports 内部规则，提取每个选择器的主目标类名
function extractDefinedClasses(cssText) {
  const clean = stripCssComments(cssText);
  const classes = new Set();

  function walk(src) {
    let i = 0;
    while (i < src.length) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (i >= src.length) break;

      const openIdx = src.indexOf("{", i);
      if (openIdx < 0) break;
      const semiIdx = src.indexOf(";", i);
      if (semiIdx >= 0 && semiIdx < openIdx) {
        // 顶层 @import / @charset 语句
        i = semiIdx + 1;
        continue;
      }

      const header = src.slice(i, openIdx).trim();
      let depth = 1;
      let j = openIdx + 1;
      while (j < src.length && depth > 0) {
        if (src[j] === "{") depth++;
        else if (src[j] === "}") depth--;
        j++;
      }
      const body = src.slice(openIdx + 1, j - 1);
      i = j;

      if (header.startsWith("@")) {
        if (/^@(?:media|supports|layer|container)\b/i.test(header)) {
          walk(body);
        }
        // @keyframes / @font-face 等内部不含组件类选择器
        continue;
      }

      // 拆分逗号分隔的多选择器，提取每个选择器最右复合选择器的首个类名（主样式目标）
      for (const rawSel of header.split(",")) {
        const sel = rawSel.trim();
        if (!sel) continue;
        // 剥离属性选择器 [...] 与函数伪类 (...) 防止内部字符干扰
        const simplified = sel.replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "");
        const parts = simplified.split(/[\s>+~]+/).filter(Boolean);
        const subject = parts[parts.length - 1] || "";
        const m = subject.match(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/);
        if (m) classes.add(`.${m[1]}`);
      }
    }
  }

  walk(clean);
  return classes;
}

const files = collectVueFiles(appSrcDir);
const classOwners = new Map();
let totalClasses = 0;

for (const file of files) {
  const content = readFileSync(file, "utf8");
  const rel = relative(root, file).replace(/\\/g, "/");
  const styleRe = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRe.exec(content)) !== null) {
    if (/\bscoped\b/i.test(m[1] || "")) continue;
    const defined = extractDefinedClasses(m[2] || "");
    totalClasses += defined.size;
    for (const cls of defined) {
      if (!classOwners.has(cls)) classOwners.set(cls, new Set());
      classOwners.get(cls).add(rel);
    }
  }
}

const collisions = [...classOwners.entries()]
  .filter(([, owners]) => owners.size > 1)
  .sort((a, b) => a[0].localeCompare(b[0]));

if (collisions.length > 0) {
  console.error(`全局 CSS 撞名自检失败：发现 ${collisions.length} 组跨文件重复类名：`);
  for (const [cls, owners] of collisions) {
    console.error(`  - ${cls} -> ${[...owners].join(", ")}`);
  }
  process.exit(1);
}

console.log(`全局 CSS 撞名自检通过：已扫描 ${files.length} 个组件、${totalClasses} 个主类定义，0 处跨文件冲突`);
