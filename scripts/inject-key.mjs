// 构建前把 .env.local 的 key 写成 app/src/composables/key.local.js（被 .gitignore 排除，不进仓库）
// 用法：node scripts/inject-key.mjs（在项目根目录执行）
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const envPath = root + ".env.local";
const outPath = root + "app/src/composables/key.local.js";

if (!existsSync(envPath)) {
  console.error("缺少 .env.local（项目根目录）");
  process.exit(1);
}
const cfg = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
  if (m) cfg[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}
if (!cfg.API_KEY) { console.error(".env.local 里没有 API_KEY"); process.exit(1); }

writeFileSync(outPath, `// 自动生成，勿提交（已在 .gitignore）。来源：scripts/inject-key.mjs\nexport default ${JSON.stringify({ API_KEY: cfg.API_KEY, API_BASE: cfg.API_BASE || "https://api.deepseek.com", API_MODEL: cfg.API_MODEL || "deepseek-chat" })};\n`, "utf8");
console.log("key.local.js 已生成（不进 git）");
