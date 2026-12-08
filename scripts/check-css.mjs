// 全局非 scoped CSS 类名防撞与跨组件引用只读自检（零外部依赖）
// 约定：App.vue 持有全站共享设计令牌与基础原语；各页面/组件 .vue 仅定义自身私有类名，禁止跨文件重复声明同一主类，亦禁止引用仅在其他非 App.vue 组件中定义的样式类（App 端会自动加 data-v 隔离）
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const appSrcDir = join(root, "app", "src");
const APP_VUE_REL = "app/src/App.vue";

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

// 递归解析 CSS 规则块，跳过 @keyframes，保留 @media/@supports 内部规则，提取每个选择器的主目标类名与全部类名
function extractDefinedClasses(cssText) {
  const clean = stripCssComments(cssText);
  const primaryClasses = new Set();
  const allClasses = new Set();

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

      // 拆分逗号分隔的多选择器，提取主样式目标与选择器中涉及的所有类名
      for (const rawSel of header.split(",")) {
        const sel = rawSel.trim();
        if (!sel) continue;
        // 剥离属性选择器 [...] 与函数伪类 (...) 防止内部字符干扰
        const simplified = sel.replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "");
        for (const cm of simplified.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)) {
          allClasses.add(`.${cm[1]}`);
        }
        const parts = simplified.split(/[\s>+~]+/).filter(Boolean);
        const subject = parts[parts.length - 1] || "";
        const m = subject.match(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/);
        if (m) primaryClasses.add(`.${m[1]}`);
      }
    }
  }

  walk(clean);
  return { primaryClasses, allClasses };
}

function extractTemplateClasses(vueSource) {
  const withoutBlocks = vueSource
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  const tplMatch = withoutBlocks.match(/<template\b[^>]*>([\s\S]*)<\/template>/i);
  if (!tplMatch) return new Set();
  const tpl = tplMatch[1].replace(/<!--[\s\S]*?-->/g, "");
  const used = new Set();

  for (const m of tpl.matchAll(/(?<![:\w-])class\s*=\s*"([^"]*)"/g)) {
    for (const token of m[1].trim().split(/\s+/)) {
      if (token) used.add(`.${token}`);
    }
  }
  for (const m of tpl.matchAll(/(?::|v-bind:)class\s*=\s*"([^"]*)"/g)) {
    const expr = m[1];
    for (const qm of expr.matchAll(/['"]([a-zA-Z_-][a-zA-Z0-9_-]*)['"]/g)) {
      used.add(`.${qm[1]}`);
    }
    for (const km of expr.matchAll(/(?:^|[{,\s])([a-zA-Z_-][a-zA-Z0-9_-]*)\s*:/g)) {
      used.add(`.${km[1]}`);
    }
  }
  return used;
}

const files = collectVueFiles(appSrcDir);
const classOwners = new Map();
const fileAllClasses = new Map();
const fileUsedClasses = new Map();
let totalClasses = 0;

for (const file of files) {
  const content = readFileSync(file, "utf8");
  const rel = relative(root, file).replace(/\\/g, "/");
  const ownAll = new Set();
  fileAllClasses.set(rel, ownAll);
  fileUsedClasses.set(rel, extractTemplateClasses(content));

  const styleRe = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRe.exec(content)) !== null) {
    const { primaryClasses, allClasses } = extractDefinedClasses(m[2] || "");
    for (const cls of allClasses) ownAll.add(cls);
    if (/\bscoped\b/i.test(m[1] || "")) continue;
    totalClasses += primaryClasses.size;
    for (const cls of primaryClasses) {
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

const appGlobalClasses = fileAllClasses.get(APP_VUE_REL) || new Set();
const leaks = [];
for (const [rel, used] of fileUsedClasses.entries()) {
  if (rel === APP_VUE_REL) continue;
  const own = fileAllClasses.get(rel) || new Set();
  for (const cls of used) {
    if (appGlobalClasses.has(cls) || own.has(cls)) continue;
    const owners = classOwners.get(cls);
    if (owners && owners.size > 0) {
      leaks.push({ file: rel, cls, owners: [...owners] });
    }
  }
}

if (leaks.length > 0) {
  console.error(`跨组件 CSS 依赖自检失败：发现 ${leaks.length} 处引用了非 App.vue 组件私有样式（App 端会被 data-v 隔离）：`);
  for (const { file, cls, owners } of leaks) {
    console.error(`  - ${file} 使用了 ${cls}（当前仅定义于 ${owners.join(", ")}）`);
  }
  process.exit(1);
}

console.log(`全局 CSS 防撞与作用域自检通过：已扫描 ${files.length} 个组件、${totalClasses} 个主类定义，0 处跨文件冲突、0 处跨组件隔离漏样式`);
