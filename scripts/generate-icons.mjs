// 零依赖纯 Node.js 超采样渲染 CLess 品牌图标（精确还原 cless-icon-dark.svg，支持 PWA / iOS / Android）
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "app", "public", "icons");
const PUBLIC_DIR = join(ROOT, "app", "public");
const BRAND_SVG = join(ROOT, "app", "src", "static", "brand", "cless-icon-dark.svg");

// 与 cless-icon-dark.svg 完全一致的配色与几何参数（512x512 基准坐标系）
const BG_A = [0x1b, 0x27, 0x42];
const BG_B = [0x0e, 0x14, 0x24];
const ARC_A = [0xa6, 0xd0, 0xff];
const ARC_B = [0x5d, 0x94, 0xe8];
const DIAMOND = [0xeb, 0xf4, 0xff];

const CX = 256;
const CY = 256;
const R = 138;
const HALF_W = 19; // stroke-width 38 / 2
const END_DX = 358 - CX; // 102
const END_DY = 164 - CY; // -92
const GAP_HALF_ANGLE = Math.atan2(Math.abs(END_DY), END_DX); // ~0.7339 rad (42.05 deg)
const END1_X = CX + R * Math.cos(-GAP_HALF_ANGLE);
const END1_Y = CY + R * Math.sin(-GAP_HALF_ANGLE);
const END2_X = CX + R * Math.cos(GAP_HALF_ANGLE);
const END2_Y = CY + R * Math.sin(GAP_HALF_ANGLE);

const SQRT1_2 = Math.SQRT1_2;

function clamp01(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function lerpColor(a, b, t) {
  const k = clamp01(t);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function linearGradT(x, y, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  return ((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy);
}

// 点到 C 圆弧（带圆头端点）的带符号距离，<= 0 表示在笔划内
function sdfCArc(x, y) {
  const dx = x - CX;
  const dy = y - CY;
  const ang = Math.atan2(dy, dx);
  if (Math.abs(ang) >= GAP_HALF_ANGLE) {
    return Math.abs(Math.hypot(dx, dy) - R) - HALF_W;
  }
  const d1 = Math.hypot(x - END1_X, y - END1_Y);
  const d2 = Math.hypot(x - END2_X, y - END2_Y);
  return Math.min(d1, d2) - HALF_W;
}

// 点到旋转 45° 圆角菱形的带符号距离（中心 344,256；半边长 36；圆角 14）
function sdfDiamond(x, y) {
  const dx = x - 344;
  const dy = y - 256;
  const rx = Math.abs((dx + dy) * SQRT1_2);
  const ry = Math.abs((-dx + dy) * SQRT1_2);
  const qx = rx - (36 - 14);
  const qy = ry - (36 - 14);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 14;
}

function samplePixel(x, y, scale) {
  // maskable/full-bleed：略微把内容往中心微缩，保证 iOS/Android 各种裁切形状下四周呼吸充裕
  const px = 256 + (x - 256) / scale;
  const py = 256 + (y - 256) / scale;

  let col = lerpColor(BG_A, BG_B, linearGradT(x, y, 64, 32, 448, 480));
  if (sdfCArc(px, py) <= 0) {
    col = lerpColor(ARC_A, ARC_B, linearGradT(px, py, 96, 96, 396, 416));
  }
  if (sdfDiamond(px, py) <= 0) {
    col = DIAMOND;
  }
  return col;
}

function renderRgbPng(size, ss = 4, contentScale = 1.0) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const invN = 1 / (ss * ss);
  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 3 + 1);
    raw[rowOff] = 0; // filter None
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) {
        const fy = ((y + (sy + 0.5) / ss) / size) * 512;
        for (let sx = 0; sx < ss; sx++) {
          const fx = ((x + (sx + 0.5) / ss) / size) * 512;
          const c = samplePixel(fx, fy, contentScale);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const p = rowOff + 1 + x * 3;
      raw[p] = Math.round(r * invN);
      raw[p + 1] = Math.round(g * invN);
      raw[p + 2] = Math.round(b * invN);
    }
  }
  return encodePng(size, size, raw);
}

// CRC32 表
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, raw) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: Truecolor RGB（全幅不透明，避免 iOS 透明角发黑）
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(BRAND_SVG, join(PUBLIC_DIR, "favicon.svg"));

const targets = [
  { dir: OUT_DIR, name: "apple-touch-icon.png", size: 180, ss: 4, scale: 0.96 },
  { dir: OUT_DIR, name: "icon-192.png", size: 192, ss: 4, scale: 0.96 },
  { dir: OUT_DIR, name: "icon-512.png", size: 512, ss: 2, scale: 0.96 },
  { dir: OUT_DIR, name: "icon-512-maskable.png", size: 512, ss: 2, scale: 0.80 },
  { dir: OUT_DIR, name: "icon-1024.png", size: 1024, ss: 2, scale: 0.96 },
];

for (const t of targets) {
  const png = renderRgbPng(t.size, t.ss, t.scale);
  writeFileSync(join(t.dir, t.name), png);
  console.log(`generated ${t.name} (${t.size}x${t.size}, ${png.length} bytes)`);
}
