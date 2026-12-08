// Vue SFC 模板绑定只读自检（复用 app/@vue/compiler-sfc，分别按 App 与 H5 条件编译分支检查未定义模板引用）
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const appSrcDir = join(root, "app", "src");
const sfcEntry = join(root, "app", "node_modules", "@vue", "compiler-sfc", "dist", "compiler-sfc.cjs.js");

if (!existsSync(sfcEntry)) {
  console.error("缺少 app/node_modules/@vue/compiler-sfc，请先执行 npm --prefix app ci。");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const sfc = require(sfcEntry);

function collectVueFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectVueFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith(".vue")) out.push(full);
  }
  return out;
}

function preprocessConditionals(src, mode) {
  if (mode === "app") {
    return src
      .replace(/\/\/\s*#ifdef\s+H5[\s\S]*?\/\/\s*#endif/g, "")
      .replace(/\/\/\s*#ifndef\s+APP-PLUS[\s\S]*?\/\/\s*#endif/g, "")
      .replace(/<!--\s*#ifdef\s+H5\s*-->[\s\S]*?<!--\s*#endif\s*-->/g, "")
      .replace(/<!--\s*#ifndef\s+APP-PLUS\s*-->[\s\S]*?<!--\s*#endif\s*-->/g, "");
  }
  return src
    .replace(/\/\/\s*#ifndef\s+H5[\s\S]*?\/\/\s*#endif/g, "")
    .replace(/\/\/\s*#ifdef\s+APP-PLUS[\s\S]*?\/\/\s*#endif/g, "")
    .replace(/<!--\s*#ifndef\s+H5\s*-->[\s\S]*?<!--\s*#endif\s*-->/g, "")
    .replace(/<!--\s*#ifdef\s+APP-PLUS\s*-->[\s\S]*?<!--\s*#endif\s*-->/g, "");
}

const files = collectVueFiles(appSrcDir);
const missingRefs = [];
let checkedTemplates = 0;

for (const mode of ["app", "h5"]) {
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    const src = preprocessConditionals(raw, mode);
    const { descriptor, errors } = sfc.parse(src, { filename: file });
    if (errors?.length) {
      missingRefs.push({ mode, file: relative(root, file).replace(/\\/g, "/"), name: `parse:${errors[0].message}` });
      continue;
    }
    if (!descriptor.scriptSetup || !descriptor.template) continue;
    checkedTemplates += 1;
    const compiledScript = sfc.compileScript(descriptor, { id: "vue-check" });
    const compiledTpl = sfc.compileTemplate({
      source: descriptor.template.content,
      filename: file,
      id: "vue-check",
      compilerOptions: {
        bindingMetadata: compiledScript.bindings,
      },
    });
    const seen = new Set();
    for (const m of compiledTpl.code.matchAll(/\b_ctx\.([a-zA-Z_$][a-zA-Z0-9_$]*)/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      missingRefs.push({
        mode,
        file: relative(root, file).replace(/\\/g, "/"),
        name: m[1],
      });
    }
  }
}

if (missingRefs.length > 0) {
  console.error(`Vue 模板绑定自检失败：发现 ${missingRefs.length} 处未定义模板引用：`);
  for (const item of missingRefs) {
    console.error(`  - [${item.mode}] ${item.file} -> ${item.name}`);
  }
  process.exit(1);
}

console.log(`Vue 模板绑定自检通过：已校验 ${files.length} 个组件双端共 ${checkedTemplates} 份模板，0 处未定义引用`);
