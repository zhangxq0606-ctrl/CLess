// 一键合装 Cloudflare Pages 完整部署目录 website-dist/
// 结构：
//   website-dist/          <- 官网落地页 + _worker.js + _routes.json + 品牌图标
//   website-dist/app/      <- CLESS_RELEASE=1 零内置密钥构建的满血苹果/网页版 PWA
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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

// 每次构建自动将全部 /app/assets/* 与核心壳文件注入 sw.js 预缓存并写唯一内容指纹，实现 0ms 离线秒开与稳定新版通知
const appIndexPath = join(OUT_DIR, "app", "index.html");
const swPath = join(OUT_DIR, "app", "sw.js");
const assetsDir = join(OUT_DIR, "app", "assets");
if (existsSync(appIndexPath) && existsSync(swPath)) {
  const precacheList = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./favicon.svg",
    "./icons/apple-touch-icon.png",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
  ];
  if (existsSync(assetsDir)) {
    for (const name of readdirSync(assetsDir).sort()) {
      if (/\.(js|css|woff2?)$/i.test(name)) {
        precacheList.push(`./assets/${name}`);
      }
    }
  }
  const hasher = createHash("sha256");
  hasher.update(readFileSync(appIndexPath));
  hasher.update(JSON.stringify(precacheList));
  const buildHash = hasher.digest("hex").slice(0, 8);
  let swText = readFileSync(swPath, "utf8");
  swText = swText.replace(/const CACHE_NAME = "[^"]+";/, `const CACHE_NAME = "cless-pwa-${buildHash}";`);
  swText = swText.replace(/const PRECACHE_URLS = \[[\s\S]*?\];/, `const PRECACHE_URLS = ${JSON.stringify(precacheList, null, 2)};`);
  writeFileSync(swPath, swText, "utf8");
  console.log(`  sw.js stamped: cless-pwa-${buildHash} (${precacheList.length} precached assets)`);
}

// 为官网静态资源 styles.css / app.js 注入内容哈希查询参数，防止浏览器与边缘节点缓存旧版本
const siteIndexPath = join(OUT_DIR, "index.html");
if (existsSync(siteIndexPath)) {
  let siteHtml = readFileSync(siteIndexPath, "utf8");
  for (const file of ["styles.css", "app.js"]) {
    const filePath = join(OUT_DIR, file);
    if (!existsSync(filePath)) continue;
    const hash = createHash("sha256").update(readFileSync(filePath)).digest("hex").slice(0, 8);
    siteHtml = siteHtml.replaceAll(`./${file}`, `./${file}?v=${hash}`);
  }
  writeFileSync(siteIndexPath, siteHtml, "utf8");
}

// 隐私声明页同样注入 styles.css 内容哈希，保证样式与首页同步更新
const privacyIndexPath = join(OUT_DIR, "privacy.html");
if (existsSync(privacyIndexPath)) {
  let privacyHtml = readFileSync(privacyIndexPath, "utf8");
  const cssFile = join(OUT_DIR, "styles.css");
  if (existsSync(cssFile)) {
    const hash = createHash("sha256").update(readFileSync(cssFile)).digest("hex").slice(0, 8);
    privacyHtml = privacyHtml.replaceAll("./styles.css", `./styles.css?v=${hash}`);
  }
  writeFileSync(privacyIndexPath, privacyHtml, "utf8");
}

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
  "privacy.html",
  "styles.css",
  "app.js",
  "assets/qr-cless.svg",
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
