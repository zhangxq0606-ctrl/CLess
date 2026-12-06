// 单点版本号同步与一致性校验脚本（对齐 PodDesk 发版护栏）
// 用法：
//   npm run version:sync 0.1.1
//   npm run version:check
//   npm run version:check -- --tag v0.1.1
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");

let tagArg = null;
let requested = null;
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--check") continue;
  if (arg === "--tag") {
    tagArg = args[i + 1] ?? "";
    i += 1;
    continue;
  }
  if (arg.startsWith("--tag=")) {
    tagArg = arg.slice("--tag=".length);
    continue;
  }
  if (!arg.startsWith("--") && !requested) {
    requested = arg;
  }
}

const pkgPath = join(root, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

let tagVersion = null;
if (tagArg !== null) {
  tagVersion = tagArg.replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(tagVersion)) {
    console.error(`无效标签格式：${tagArg}（需要 vMAJOR.MINOR.PATCH，例如 v0.1.0）`);
    process.exit(1);
  }
}

const version = requested ?? tagVersion ?? pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`无效版本号：${version}（需要 MAJOR.MINOR.PATCH，例如 0.1.0）`);
  process.exit(1);
}

const [maj, min, pat] = version.split(".").map(Number);
const expectedCode = String(maj * 10000 + min * 100 + pat);

function jsonTarget(rel) {
  const path = join(root, rel);
  const data = JSON.parse(readFileSync(path, "utf8"));
  return {
    rel,
    current: data.version,
    apply: () => {
      data.version = version;
      writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
    },
  };
}

function manifestTarget(rel) {
  const path = join(root, rel);
  const raw = readFileSync(path, "utf8");
  const nameMatch = raw.match(/"versionName"\s*:\s*"([^"]*)"/);
  const codeMatch = raw.match(/"versionCode"\s*:\s*"([^"]*)"/);
  if (!nameMatch || !codeMatch) {
    throw new Error(`${rel} 中找不到 versionName 或 versionCode`);
  }
  const ok = nameMatch[1] === version && codeMatch[1] === expectedCode;
  return {
    rel,
    current: ok ? version : `${nameMatch[1]} (code ${codeMatch[1]}, 期望 ${expectedCode})`,
    apply: () => {
      const next = raw
        .replace(/"versionName"\s*:\s*"[^"]*"/, `"versionName" : "${version}"`)
        .replace(/"versionCode"\s*:\s*"[^"]*"/, `"versionCode" : "${expectedCode}"`);
      writeFileSync(path, next);
    },
  };
}

function timetableTarget(rel) {
  const path = join(root, rel);
  const raw = readFileSync(path, "utf8");
  const m = raw.match(/export const APP_VERSION = "v([^"]+)";/);
  if (!m) throw new Error(`${rel} 中找不到 APP_VERSION`);
  return {
    rel,
    current: m[1],
    apply: () => {
      writeFileSync(path, raw.replace(/export const APP_VERSION = "v[^"]+";/, `export const APP_VERSION = "v${version}";`));
    },
  };
}

function websiteTarget(rel) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    throw new Error(`缺少官网文件：${rel}`);
  }
  const raw = readFileSync(path, "utf8");
  const patterns = [
    { name: "RELEASE.version", re: /(version:\s*')v(\d+\.\d+\.\d+)(')/g, repl: (_, a, _v, b) => `${a}v${version}${b}` },
    { name: "RELEASE.apkFileName", re: /(apkFileName:\s*'CLess_)(\d+\.\d+\.\d+)(\.apk')/g, repl: (_, a, _v, b) => `${a}${version}${b}` },
    { name: "RELEASE.apkDownloadUrl", re: /(apkDownloadUrl:\s*'https:\/\/github\.com\/zhangxq0606-ctrl\/CLess\/releases\/download\/v)(\d+\.\d+\.\d+)(\/CLess_)(\d+\.\d+\.\d+)(\.apk')/g, repl: (_, a, _v1, b, _v2, c) => `${a}${version}${b}${version}${c}` },
    { name: "data-rel=version", re: /(<span[^>]*data-rel="version"[^>]*>)v(\d+\.\d+\.\d+)(<\/span>)/g, repl: (_, a, _v, b) => `${a}v${version}${b}` },
    { name: "apkStaticHref", re: /(href="\/dl\/v)(\d+\.\d+\.\d+)(\/CLess_)(\d+\.\d+\.\d+)(\.apk")/g, repl: (_, a, _v1, b, _v2, c) => `${a}${version}${b}${version}${c}` },
    { name: "apkStaticDownload", re: /(download="CLess_)(\d+\.\d+\.\d+)(\.apk")/g, repl: (_, a, _v, b) => `${a}${version}${b}` },
    { name: "apkMirrorHref", re: /(href="https:\/\/ghfast\.top\/https:\/\/github\.com\/zhangxq0606-ctrl\/CLess\/releases\/download\/v)(\d+\.\d+\.\d+)(\/CLess_)(\d+\.\d+\.\d+)(\.apk")/g, repl: (_, a, _v1, b, _v2, c) => `${a}${version}${b}${version}${c}` },
    { name: "apkGithubHref", re: /(href="https:\/\/github\.com\/zhangxq0606-ctrl\/CLess\/releases\/download\/v)(\d+\.\d+\.\d+)(\/CLess_)(\d+\.\d+\.\d+)(\.apk")/g, repl: (_, a, _v1, b, _v2, c) => `${a}${version}${b}${version}${c}` },
  ];

  const found = new Set();
  for (const item of patterns) {
    const matches = [...raw.matchAll(item.re)];
    if (matches.length === 0) {
      throw new Error(`${rel} 中找不到版本字段：${item.name}`);
    }
    for (const m of matches) {
      for (let k = 2; k < m.length; k += 2) {
        if (m[k] && /^\d+\.\d+\.\d+$/.test(m[k])) found.add(m[k]);
      }
    }
  }
  const current = found.size === 1 ? [...found][0] : `混杂(${[...found].join(", ")})`;
  return {
    rel,
    current,
    apply: () => {
      let next = raw;
      for (const item of patterns) {
        next = next.replace(item.re, item.repl);
      }
      writeFileSync(path, next);
    },
  };
}

const targets = [
  {
    rel: "package.json",
    current: pkg.version,
    apply: () => {
      pkg.version = version;
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    },
  },
  jsonTarget("app/package.json"),
  manifestTarget("app/src/manifest.json"),
  timetableTarget("app/src/composables/timetable.js"),
];
const websiteIndex = join(root, "website", "index.html");
if (existsSync(websiteIndex) && readFileSync(websiteIndex, "utf8").includes("apkDownloadUrl")) {
  targets.push(websiteTarget("website/index.html"));
}

const mismatched = targets.filter((t) => t.current !== version);

if (checkOnly) {
  if (mismatched.length === 0) {
    console.log(`版本一致：${version} (versionCode=${expectedCode})${tagArg ? `（匹配标签 ${tagArg}）` : ""}`);
    process.exit(0);
  }
  console.error(`版本不一致（目标 ${version}${tagArg ? `，来自标签 ${tagArg}` : ""}）：`);
  for (const t of mismatched) {
    console.error(`  ${t.rel}: ${t.current} -> ${version}`);
  }
  console.error("运行 npm run version:sync <版本号> 统一版本。");
  process.exit(1);
}

for (const t of mismatched) {
  t.apply();
  console.log(`  ${t.rel}: ${t.current} -> ${version}`);
}
if (mismatched.length === 0) {
  console.log(`全仓已是目标版本：${version} (versionCode=${expectedCode})`);
} else {
  console.log(`已同步全仓版本号至 ${version} (versionCode=${expectedCode})`);
}
