// CLess 双端统一发版防呆脚本（零静默外发，所有 Git 推送/公开 Release 由显式步骤确认）
// 用法：
//   node scripts/release.mjs prep <版本号>          # 升版、校验日志/资源、跑测、安全封存本地 Key
//   node scripts/release.mjs pack                   # 调用 HBuilderX CLI 自动云打包并紧接执行 stage-apk
//   node scripts/release.mjs stage-apk <APK路径>    # 恢复本地 Key、APK 零密钥体检、改名算 SHA256、回写体积
//   node scripts/release.mjs restore-key            # 随时手动恢复本地调试 Key
//   node scripts/release.mjs deploy-web             # 零密钥构建官网+网页版、推 Cloudflare Pages 并巡检
//   node scripts/release.mjs verify-live [版本号]   # 巡检官网、网页版、/dl/latest.json 与 APK 下载链路
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import {
  stashLocalKey,
  restoreLocalKey,
  assertChangelogHasVersion,
  ensureNativeAssets,
  scanApkForLeaks,
  syncWebsiteApkSize,
  runCurlCheck,
  runCloudPack,
} from "./release-checks.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://cless.captainxq.me";
const [cmd, arg] = process.argv.slice(2);

function readPkgVersion() {
  return JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
}

function cmdPrep(rawVer) {
  const ver = String(rawVer || "").replace(/^v/i, "").trim();
  if (!/^\d+\.\d+\.\d+$/.test(ver)) {
    console.error("用法：node scripts/release.mjs prep <MAJOR.MINOR.PATCH>（例如 0.1.1）");
    process.exit(1);
  }
  console.log(`\n[1/5] 校验更新日志与原生图标/启动图（目标 v${ver}）...`);
  assertChangelogHasVersion(ROOT, ver);
  ensureNativeAssets(ROOT);

  console.log(`\n[2/5] 同步全仓版本号至 ${ver}...`);
  execSync(`node scripts/sync-version.mjs ${ver}`, { cwd: ROOT, stdio: "inherit" });
  execSync(`node scripts/sync-version.mjs --check --tag v${ver}`, { cwd: ROOT, stdio: "inherit" });

  console.log("\n[3/5] 运行核心引擎单测...");
  execSync("npm test", { cwd: ROOT, stdio: "inherit" });

  console.log("\n[4/5] 以 CLESS_RELEASE=1 验证双端零密钥构建...");
  const relEnv = { ...process.env, CLESS_RELEASE: "1" };
  execSync("npm run build:app", { cwd: ROOT, stdio: "inherit", env: relEnv });
  execSync("npm run build:site", { cwd: ROOT, stdio: "inherit", env: relEnv });

  console.log("\n[5/5] 临时安全封存本地调试 Key（防止 HBuilderX 云打包泄露）...");
  const keyRes = stashLocalKey(ROOT);
  console.log(`  key.local.js 已切换为空兜底（备份状态：${keyRes.stashed ? "已备份至 .tmp/release-key-backup/" : "原本无密钥"}）`);

  console.log(`
============================================================
READY  v${ver} 打包前检查已全部通过！
请船长在 HBuilderX 中对 app/ 执行「发行 → 原生 App-云打包」：
  - 包名：me.captainxq.cless
  - 证书：使用同一份自有证书（.keystore）
拿到新 APK 后执行：
  npm run release:stage-apk -- "<APK 完整路径>"
============================================================`);
}

function cmdStageApk(apkInput) {
  const ver = readPkgVersion();
  const restored = restoreLocalKey(ROOT);
  console.log(`[1/4] 本地调试 Key 状态：${restored}`);

  if (!apkInput || !existsSync(apkInput)) {
    console.error(`找不到 APK 文件：${apkInput || "(未提供路径)"}`);
    process.exit(1);
  }
  console.log(`[2/4] 扫描 APK 零密钥与完整性（目标 v${ver}）...`);
  const { sizeBytes, sizeMb, sha256 } = scanApkForLeaks(apkInput);

  console.log(`[3/4] 归档正式包并生成 SHA256SUMS.txt（${sizeMb} MB）...`);
  const outDir = join(ROOT, ".tmp", `release-v${ver}`);
  mkdirSync(outDir, { recursive: true });
  const apkName = `CLess_${ver}.apk`;
  const dstApk = join(outDir, apkName);
  const dstSha = join(outDir, "SHA256SUMS.txt");
  copyFileSync(apkInput, dstApk);
  writeFileSync(dstSha, `${sha256}  ${apkName}\n`, "utf8");

  console.log("[4/4] 回写真实 APK 体积至 website/index.html...");
  syncWebsiteApkSize(ROOT, sizeMb);
  execSync(`node scripts/sync-version.mjs --check --tag v${ver}`, { cwd: ROOT, stdio: "inherit" });

  console.log(`
============================================================
DONE  正式安装包已就绪：
  APK：${dstApk}（${sizeBytes} bytes / ${sizeMb} MB）
  SHA：${dstSha}
后续严格顺序（获船长授权后执行）：
  1. git commit & git push origin main
  2. git tag -a v${ver} -m "Release v${ver}" && git push origin v${ver}
  3. 上传 APK 与 SHA256SUMS.txt 并公开 GitHub Release v${ver}
  4. npm run release:deploy-web（先公开 Release，最后部署官网！）
============================================================`);
}

function cmdDeployWeb() {
  const ver = readPkgVersion();
  console.log("[1/3] 校验版本并零密钥构建 website-dist/...");
  execSync("npm run version:check", { cwd: ROOT, stdio: "inherit" });
  execSync("npm run build:site", { cwd: ROOT, stdio: "inherit" });

  console.log("[2/3] 部署 website-dist/ 到 Cloudflare Pages（项目 cless / 分支 main）...");
  execSync("npx wrangler pages deploy website-dist --project-name=cless --branch=main --commit-dirty=true", {
    cwd: ROOT,
    stdio: "inherit",
  });
  // 注：KV 绑定（CHAT_RATE_KV）经仓库根 wrangler.toml 随部署生效，详见该文件注释。

  console.log("[3/3] 线上巡检（官网与网页版）...");
  cmdVerifyLive(ver, { checkApk: false });
}

function cmdVerifyLive(rawVer, { checkApk = true } = {}) {
  const ver = String(rawVer || readPkgVersion()).replace(/^v/i, "").trim();
  const home = runCurlCheck(`${SITE}/`);
  if (!home.includes(`v${ver}`)) throw new Error(`线上官网首页未包含期望版本 v${ver}`);
  console.log(`  [OK] ${SITE}/（含 v${ver}）`);

  const pwa = runCurlCheck(`${SITE}/app/`);
  if (!pwa.includes("cless-boot-splash")) throw new Error("线上 /app/ 网页版响应异常");
  console.log(`  [OK] ${SITE}/app/`);

  const latest = JSON.parse(runCurlCheck(`${SITE}/dl/latest.json`));
  console.log(`  [INFO] /dl/latest.json -> version=${latest.version || "null"}, tag=${latest.tag || "null"}`);
  if (checkApk) {
    if (latest.version !== ver) {
      throw new Error(`/dl/latest.json 版本不匹配：线上 ${latest.version} != 期望 ${ver}`);
    }
    const headers = runCurlCheck(`${SITE}/dl/v${ver}/CLess_${ver}.apk`, { head: true });
    const m = headers.match(/content-length:\s*(\d+)/i);
    if (!m || Number(m[1]) < 1_000_000) {
      throw new Error(`APK 下载头异常：${headers.slice(0, 200)}`);
    }
    console.log(`  [OK] /dl/v${ver}/CLess_${ver}.apk（${(Number(m[1]) / 1048576).toFixed(2)} MB）`);
  }
  console.log("DONE  线上巡检全部通过。");
}

async function cmdPack() {
  const ver = readPkgVersion();
  console.log(`[1/2] 确认本地调试 Key 已安全封存并启动 HBuilderX 云打包（v${ver}）...`);
  ensureNativeAssets(ROOT);
  stashLocalKey(ROOT);
  let apkPath;
  try {
    apkPath = await runCloudPack(ROOT);
  } catch (e) {
    restoreLocalKey(ROOT);
    throw e;
  }
  console.log(`\n[2/2] 云打包成功（${apkPath}），自动进入归档与零密钥体检...`);
  cmdStageApk(apkPath);
}

if (cmd === "prep") cmdPrep(arg);
else if (cmd === "pack") await cmdPack();
else if (cmd === "stage-apk") cmdStageApk(arg);
else if (cmd === "restore-key") console.log("本地 Key 状态：", restoreLocalKey(ROOT));
else if (cmd === "deploy-web") cmdDeployWeb();
else if (cmd === "verify-live") cmdVerifyLive(arg);
else {
  console.log("可用子命令：prep <ver> | pack | stage-apk <apk> | restore-key | deploy-web | verify-live [ver]");
  process.exit(cmd === "--help" || cmd === "-h" ? 0 : 1);
}
