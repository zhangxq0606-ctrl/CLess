// 发版机械校验与安全工具（供 scripts/release.mjs 调用，零外部依赖）
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync, execSync, spawn } from "node:child_process";

export function readLocalEnv(root) {
  const envPath = join(root, ".env.local");
  const out = {};
  if (!existsSync(envPath)) return out;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    out[k] = v;
  }
  return out;
}

export function findNewestApk(apkDir, afterMs = 0) {
  if (!existsSync(apkDir)) return null;
  const list = readdirSync(apkDir)
    .filter((f) => f.toLowerCase().endsWith(".apk"))
    .map((f) => {
      const full = join(apkDir, f);
      return { full, mtimeMs: statSync(full).mtimeMs };
    })
    .filter((it) => it.mtimeMs >= afterMs)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return list[0]?.full || null;
}

export async function runCloudPack(root) {
  const env = readLocalEnv(root);
  const cliPath = process.env.HBUILDERX_CLI || env.HBUILDERX_CLI || "";
  const certfile = process.env.CLESS_CERT_FILE || env.CLESS_CERT_FILE || "";
  let certalias = process.env.CLESS_CERT_ALIAS || env.CLESS_CERT_ALIAS || "";
  const certpassword = process.env.CLESS_CERT_PASSWORD || env.CLESS_CERT_PASSWORD || "";
  const storepassword = process.env.CLESS_STORE_PASSWORD || env.CLESS_STORE_PASSWORD || certpassword;

  if (!cliPath || !existsSync(cliPath)) {
    throw new Error("未找到 HBuilderX cli.exe，请在 .env.local 中配置 HBUILDERX_CLI 路径。");
  }
  if (!certfile || !existsSync(certfile)) {
    throw new Error("未找到签名证书文件，请在 .env.local 中确认 CLESS_CERT_FILE 路径。");
  }
  if (!certpassword || !storepassword) {
    throw new Error("请先在本地 .env.local 中填齐 CLESS_CERT_PASSWORD（与 CLESS_STORE_PASSWORD 如不同，勿经聊天发送）。");
  }
  if (!certalias) {
    const raw = execFileSync(cliPath, [
      "pack", "certAlias", "--certfile", certfile, "--storepassword", storepassword, "--json", "true",
    ], { encoding: "utf8" });
    for (const line of raw.split(/\r?\n/).reverse()) {
      const idx = line.indexOf("{");
      if (idx < 0) continue;
      try {
        const parsed = JSON.parse(line.slice(idx).trim());
        const list = Array.isArray(parsed)
          ? parsed
          : (parsed.aliases || parsed.alias || parsed.certAlias || parsed.data?.aliases || parsed.data || []);
        if (Array.isArray(list) && list.length > 0) {
          certalias = String(list[0]).trim();
          break;
        }
        if (typeof list === "string" && list.trim()) {
          certalias = list.trim();
          break;
        }
      } catch {
        /* 非 JSON 输出行跳过，继续向上扫描 */
      }
    }
    if (!certalias) {
      throw new Error(`未能自动读取证书别名（返回：${raw.trim().slice(-240)}），请确认密码正确或手动填写 CLESS_CERT_ALIAS。`);
    }
    console.log(`  已自动读取证书别名：${certalias}`);
  }

  const appDir = join(root, "app");
  const apkDir = join(appDir, "unpackage", "release", "apk");
  const tmpDir = join(root, ".tmp", "release-pack");
  mkdirSync(tmpDir, { recursive: true });
  const cfgPath = join(tmpDir, "pack-config.json");
  const startedAt = Date.now() - 2000;

  const cfg = {
    project: appDir,
    platform: "android",
    iscustom: false,
    safemode: false,
    isconfusion: false,
    splashads: false,
    rpads: false,
    unimpads: false,
    android: {
      packagename: "me.captainxq.cless",
      androidpacktype: "0",
      certalias,
      certfile,
      certpassword,
      storepassword,
    },
  };

  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), "utf8");
  const packLogPath = join(tmpDir, "pack.log");
  writeFileSync(packLogPath, "", "utf8");
  let packOut = "";
  try {
    try {
      execFileSync(cliPath, ["project", "open", "--path", appDir], { stdio: "ignore", timeout: 15000 });
    } catch {
      /* HBuilderX 已打开该项目或无需预打开时继续打包 */
    }
    packOut = await new Promise((resolve, reject) => {
      const chunks = [];
      const child = spawn(cliPath, ["pack", "--config", cfgPath], { cwd: root });
      const forward = (stream, chunk) => {
        const text = chunk.toString("utf8");
        chunks.push(text);
        stream.write(text);
        try {
          appendFileSync(packLogPath, text, "utf8");
        } catch {
          /* 日志落盘失败不阻断云打包 */
        }
      };
      child.stdout.on("data", (d) => forward(process.stdout, d));
      child.stderr.on("data", (d) => forward(process.stderr, d));
      child.on("error", reject);
      child.on("close", (code) => {
        const joined = chunks.join("");
        if (code !== 0) {
          reject(new Error(`HBuilderX 云打包失败（退出码 ${code}），请查看 ${packLogPath}`));
          return;
        }
        resolve(joined);
      });
    });
  } finally {
    try {
      rmSync(cfgPath, { force: true });
    } catch (err) {
      console.warn("警告：临时打包配置清理失败：", err?.message || err);
    }
  }

  let newest = findNewestApk(apkDir, startedAt);
  if (!newest) {
    const dlMatch = packOut.match(/下载地址[:：]\s*(https:\/\/[^\s（()）]+)/);
    if (dlMatch) {
      const dlApk = join(tmpDir, "cloud-packed.apk");
      console.log(`\n正在从云端临时链接下载 APK -> ${dlApk}`);
      execFileSync("curl.exe", ["-fsSL", dlMatch[1], "-o", dlApk], { stdio: "inherit" });
      newest = dlApk;
    }
  }
  if (!newest) {
    throw new Error(`云打包已结束，但未找到本地 APK 或云端下载链接，请检查 HBuilderX 输出。`);
  }
  return newest;
}

export function stashLocalKey(root) {
  const keyFile = join(root, "app", "src", "composables", "key.local.js");
  const emptyFile = join(root, "app", "src", "composables", "key.empty.js");
  const backupDir = join(root, ".tmp", "release-key-backup");
  const backupFile = join(backupDir, "key.local.js");
  const emptyText = readFileSync(emptyFile, "utf8");

  if (existsSync(keyFile)) {
    const cur = readFileSync(keyFile, "utf8");
    const hasSecret = /sk-[a-zA-Z0-9]{10,}|apiKey:\s*["'][^"']+["']/.test(cur);
    if (hasSecret && !existsSync(backupFile)) {
      mkdirSync(backupDir, { recursive: true });
      copyFileSync(keyFile, backupFile);
    }
  }
  writeFileSync(keyFile, emptyText, "utf8");
  return { stashed: existsSync(backupFile), backupFile };
}

export function restoreLocalKey(root) {
  const keyFile = join(root, "app", "src", "composables", "key.local.js");
  const backupFile = join(root, ".tmp", "release-key-backup", "key.local.js");
  if (existsSync(backupFile)) {
    copyFileSync(backupFile, keyFile);
    rmSync(backupFile, { force: true });
    return "restored-from-backup";
  }
  if (existsSync(join(root, ".env.local"))) {
    execSync("node scripts/inject-key.mjs", { cwd: root, stdio: "inherit" });
    return "regenerated-from-env";
  }
  return "no-local-key";
}

export function assertChangelogHasVersion(root, version) {
  // CHANGELOG_RELEASES 自底层重构后事实源在 app/src/core/release-meta.js（updater.js 仅 re-export）
  const metaPath = join(root, "app", "src", "core", "release-meta.js");
  const raw = readFileSync(metaPath, "utf8");
  const re = new RegExp(`version:\\s*["']v${version.replace(/\./g, "\\.")}["']`);
  if (!re.test(raw)) {
    throw new Error(`app/src/composables/updater.js 的 CHANGELOG_RELEASES 缺少 v${version} 更新日志，请先补充后再执行 prep。`);
  }
}

export function ensureNativeAssets(root) {
  const iconCheck = join(root, "app", "unpackage", "res", "icons", "192x192.png");
  if (!existsSync(iconCheck)) {
    throw new Error("缺少 app/unpackage/res/icons/192x192.png（请在 HBuilderX 图标配置用 app/public/icons/icon-1024.png 一键生成）。");
  }
  const splashDir = join(root, "app", "unpackage", "res", "splash");
  const missingSplash = ["hdpi.9.png", "xhdpi.9.png", "xxhdpi.9.png"].some((f) => !existsSync(join(splashDir, f)));
  if (missingSplash) {
    console.log("检测到缺少原生启动图，自动运行 scripts/generate-splash.mjs...");
    execSync("node scripts/generate-splash.mjs", { cwd: root, stdio: "inherit" });
  }
}

export function scanApkForLeaks(apkPath) {
  const buf = readFileSync(apkPath);
  if (buf.length < 100000 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error(`文件不是有效的 APK/ZIP 安装包：${apkPath}`);
  }
  // 使用 Python zipfile 逐个扫描包内文本/JS/JSON，防压缩存储漏检 sk- 密钥
  const py = `
import re, sys, zipfile
pat = re.compile(rb'sk-[a-zA-Z0-9]{20,}')
with zipfile.ZipFile(sys.argv[1], 'r') as z:
    names = z.namelist()
    has_app = any('app-service.js' in n for n in names)
    if not has_app:
        sys.exit('APK 内缺少 app-service.js，疑似空包或非 uni-app 包')
    for info in z.infolist():
        if info.file_size > 20 * 1024 * 1024:
            continue
        if info.filename.endswith(('.js', '.json', '.html', '.txt', '.xml')):
            data = z.read(info.filename)
            if pat.search(data):
                sys.exit('安全拦截：APK 内检测到疑似 API Key：' + info.filename)
print('APK_SCAN_OK')
`;
  execFileSync("python", ["-c", py, apkPath], { stdio: "inherit" });
  const sha256 = createHash("sha256").update(buf).digest("hex");
  return { sizeBytes: buf.length, sizeMb: (buf.length / (1024 * 1024)).toFixed(1), sha256 };
}

export function syncWebsiteApkSize(root, sizeMb) {
  const indexPath = join(root, "website", "index.html");
  let html = readFileSync(indexPath, "utf8");
  html = html.replace(/(apkSize:\s*')[0-9.]+ MB(')/, `$1${sizeMb} MB$2`);
  html = html.replace(/(data-rel="version">v\d+\.\d+\.\d+<\/span>\s*·\s*)[0-9.]+ MB/, `$1${sizeMb} MB`);
  writeFileSync(indexPath, html, "utf8");
}

export function runCurlCheck(url, { head = false } = {}) {
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "";
  const args = ["-fsSL", "--max-time", "20"];
  if (proxy) args.push("--proxy", proxy);
  if (head) args.push("-I");
  args.push(url);
  return execFileSync("curl.exe", args, { encoding: "utf8" });
}
