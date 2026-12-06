// 一键合装 Cloudflare Pages 完整部署目录 website-dist/
// 结构：
//   website-dist/          <- 官网落地页 + _worker.js + _routes.json + 品牌图标
//   website-dist/app/      <- CLESS_RELEASE=1 零内置密钥构建的满血苹果/网页版 PWA
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APP_DIR = join(ROOT, "app");
const WEBSITE_DIR = join(ROOT, "website");
const OUT_DIR = join(ROOT, "website-dist");
const H5_DIST = join(APP_DIR, "dist", "build", "h5");

console.log("[1/3] 以 CLESS_RELEASE=1（零内置密钥）构建 H5 PWA...");
execSync("npm run build:h5", {
  cwd: APP_DIR,
  stdio: "inherit",
  env: { ...process.env, CLESS_RELEASE: "1" },
});

console.log("[2/3] 合装 website/ 与 /app/ 到 website-dist/...");
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });
cpSync(WEBSITE_DIR, OUT_DIR, { recursive: true });
cpSync(H5_DIST, join(OUT_DIR, "app"), { recursive: true });

// 同步官网根部所需的品牌图标，复用唯一图标源
const iconSrc = join(APP_DIR, "public");
if (existsSync(join(iconSrc, "favicon.svg"))) {
  cpSync(join(iconSrc, "favicon.svg"), join(OUT_DIR, "favicon.svg"));
}
if (existsSync(join(iconSrc, "icons", "apple-touch-icon.png"))) {
  mkdirSync(join(OUT_DIR, "icons"), { recursive: true });
  cpSync(join(iconSrc, "icons", "apple-touch-icon.png"), join(OUT_DIR, "icons", "apple-touch-icon.png"));
  cpSync(join(iconSrc, "icons", "icon-192.png"), join(OUT_DIR, "icons", "icon-192.png"));
}

console.log("[3/3] 校验部署产物完整性与零密钥泄露...");
const required = [
  "index.html",
  "_worker.js",
  "_routes.json",
  "app/index.html",
  "app/manifest.webmanifest",
  "app/sw.js",
  "app/icons/apple-touch-icon.png",
];
for (const rel of required) {
  if (!existsSync(join(OUT_DIR, rel))) {
    throw new Error(`缺少必需部署文件：website-dist/${rel}`);
  }
}

// 扫描生成的 JS 产物，确保绝不含 sk- 开头的泄露 API Key
function scanDirForSecrets(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) scanDirForSecrets(full);
    else if (/\.(js|mjs|html|json)$/i.test(name)) {
      const content = readFileSync(full, "utf8");
      if (/sk-[a-zA-Z0-9]{20,}/.test(content)) {
        throw new Error(`安全拦截：在发布产物 ${full} 中检测到疑似 API Key！`);
      }
    }
  }
}
scanDirForSecrets(OUT_DIR);

console.log("DONE  website-dist/ 已就绪且通过零密钥校验。");
