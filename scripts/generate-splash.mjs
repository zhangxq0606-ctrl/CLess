// 生成 Android 原生静态品牌启动图（海盐薄荷 .9.png，中心品牌区绝不拉伸）
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "app", "unpackage", "res", "splash");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const TMP_DIR = path.join(ROOT, ".tmp", "splash-build");

const TARGETS = [
  { name: "hdpi", w: 480, h: 762, scale: 1.333 },
  { name: "xhdpi", w: 720, h: 1242, scale: 2.0 },
  { name: "xxhdpi", w: 1080, h: 1882, scale: 3.0 },
];

function buildHtml(scale) {
  const s = (px) => `${(px * scale).toFixed(2)}px`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{width:100%;height:100%;overflow:hidden;background:#EDF5F5;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
    .aura{position:fixed;width:${s(300)};height:${s(300)};border-radius:50%;background:radial-gradient(circle,rgba(168,236,230,0.44) 0%,rgba(168,236,230,0.12) 48%,rgba(237,245,245,0) 72%);transform:translateY(${s(-24)})}
    .hero{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;transform:translateY(${s(-24)})}
    .box{width:${s(78)};height:${s(78)};border-radius:${s(21)};background:rgba(255,255,255,0.72);border:${s(1)} solid rgba(255,255,255,0.92);box-shadow:inset 0 ${s(1)} 0 rgba(255,255,255,0.95),0 ${s(12)} ${s(28)} rgba(20,56,64,0.08);display:flex;align-items:center;justify-content:center}
    .box svg{width:${s(50)};height:${s(50)}}
    .wordmark{margin-top:${s(18)};font-family:"Source Han Serif SC","Noto Serif SC","Songti SC",Georgia,serif;font-size:${s(32)};font-weight:700;letter-spacing:${s(0.6)};color:#14262A;line-height:1.1}
    .tagline{margin-top:${s(10)};display:flex;align-items:baseline;gap:${s(6)};font-size:${s(13.5)};letter-spacing:${s(0.8)};color:rgba(20,38,42,0.62)}
    .less{font-family:"Source Han Serif SC","Noto Serif SC",Georgia,serif;font-size:${s(15.5)};font-weight:600;color:#267A8C;letter-spacing:${s(0.2)}}
  </style></head><body>
    <div class="aura"></div>
    <div class="hero">
      <div class="box">
        <svg viewBox="0 0 48 48" fill="none">
          <path d="M35.15 13.96A15 15 0 1 0 35.15 34.04" stroke="#267A8C" stroke-width="4.2" stroke-linecap="round"/>
          <rect x="30.2" y="20.2" width="7.6" height="7.6" rx="1.6" transform="rotate(45 34 24)" fill="#267A8C"/>
        </svg>
      </div>
      <div class="wordmark">CLess</div>
      <div class="tagline"><span>课表本该如此</span><span class="less">Less</span></div>
    </div>
  </body></html>`;
}

async function waitCdp(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json`);
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      /* Edge CDP 尚未监听就绪，继续轮询 */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Edge CDP 启动超时");
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });
const profDir = path.join(TMP_DIR, "edge-prof");
const cdpPort = 9342;
const proc = spawn(EDGE, [
  "--headless=new", "--disable-gpu", `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${profDir}`, "--no-first-run", "--no-default-browser-check", "about:blank",
], { stdio: "ignore" });

try {
  const wsUrl = await waitCdp(cdpPort);
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

  await send("Page.enable");
  for (const t of TARGETS) {
    await send("Emulation.setDeviceMetricsOverride", { width: t.w, height: t.h, deviceScaleFactor: 1, mobile: false });
    const htmlPath = path.join(TMP_DIR, `${t.name}.html`);
    fs.writeFileSync(htmlPath, buildHtml(t.scale), "utf8");
    await send("Page.navigate", { url: `file:///${htmlPath.replace(/\\/g, "/")}` });
    await new Promise((r) => setTimeout(r, 350));
    const shot = await send("Page.captureScreenshot", { format: "png" });
    const rawPng = path.join(TMP_DIR, `${t.name}-raw.png`);
    fs.writeFileSync(rawPng, Buffer.from(shot.data, "base64"));

    const out9 = path.join(OUT_DIR, `${t.name}.9.png`);
    const py = `
from PIL import Image
im = Image.open(r'''${rawPng}''').convert('RGBA')
w, h = im.size
out = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
out.paste(im, (1, 1))
px = out.load()
for x in range(max(2, int(w * 0.03)), max(4, int(w * 0.12))): px[x, 0] = (0, 0, 0, 255)
for x in range(min(w - 2, int(w * 0.88)), min(w, int(w * 0.97))): px[x, 0] = (0, 0, 0, 255)
for y in range(max(2, int(h * 0.03)), max(4, int(h * 0.12))): px[0, y] = (0, 0, 0, 255)
for y in range(min(h - 2, int(h * 0.88)), min(h, int(h * 0.97))): px[0, y] = (0, 0, 0, 255)
out.save(r'''${out9}''', optimize=True)
print(f"generated ${t.name}.9.png ({out.size[0]}x{out.size[1]})")
`;
    execFileSync("python", ["-c", py], { stdio: "inherit" });
  }
  ws.close();
} finally {
  proc.kill();
  try {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  } catch {
    /* 临时构建目录清理失败不覆盖主流程结果 */
  }
}
