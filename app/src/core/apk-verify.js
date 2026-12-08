// APK 下载完整性校验纯逻辑（零 Vue/uni/plus 依赖，供 Node 单测与 Android 端共用）
// 事实源：scripts/release.mjs stage-apk 归档时生成的 SHA256SUMS.txt，格式为
//   `<64位小写十六进制 sha256>  <文件名>\n`（两个空格分隔，与 sha256sum 标准输出一致）

// 从 SHA256SUMS.txt 纯文本提取目标文件名对应的期望哈希
export function extractExpectedSha256(sumsText, fileName) {
  for (const line of String(sumsText || "").split(/\r?\n/)) {
    const m = line.match(/^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/);
    if (!m) continue;
    if (!fileName || m[2] === fileName || m[2].endsWith(`/${fileName}`) || m[2].endsWith(`\\${fileName}`)) {
      return m[1];
    }
  }
  return "";
}

// 从 APK 下载 URL 推导同目录校验清单地址（仅接受 .apk 结尾的 URL）
export function buildSumsUrl(apkUrl) {
  try {
    const clean = String(apkUrl || "").split("?")[0];
    if (!/\.apk$/i.test(clean)) return "";
    return clean.replace(/[^/]+$/i, "SHA256SUMS.txt");
  } catch {
    return "";
  }
}

// 计算 App 沙盒内已下载 APK 的 SHA-256（Android 端走 plus.io 分块读取，base64 分片喂给纯 JS 摘要）
export async function computeApkSha256Hex(filePath, deps = {}) {
  const bytes = await readSandboxFileBytes(filePath, deps);
  return sha256Hex(bytes);
}

// 兼容 HTML5+ 闭区间 [start, end] 与标准半开区间 [start, end) 的分片读取（供原生环境与 Node 单测共用）
export function readChunkedFileBytes(file, createReader, chunkSize = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const fail = (err, prefix = "读取安装包失败") => {
      if (err instanceof Error) { reject(err); return; }
      reject(new Error(`${prefix}：${String(err?.message || err || "未知错误").slice(0, 120)}`));
    };
    try {
      const total = Number(file?.size) || 0;
      if (total <= 0) {
        reject(new Error("安装包文件为空，无法校验"));
        return;
      }
      const chunks = [];
      let offset = 0;
      const readNext = () => {
        try {
          // 每次分片新建 FileReader，避免部分 Android 5+ 运行时复用同一实例时丢回调
          const reader = createReader();
          reader.onloadend = (evt) => {
            try {
              const res = evt?.target?.result;
              const idx = String(res || "").indexOf("base64,");
              if (idx < 0) {
                reject(new Error("读取安装包失败：结果异常"));
                return;
              }
              const bytes = b64ToBytes(String(res).slice(idx + 7));
              if (bytes.length === 0) {
                reject(new Error("读取安装包失败：分片为空"));
                return;
              }
              const remaining = total - offset;
              const piece = bytes.length > remaining ? bytes.subarray(0, remaining) : bytes;
              chunks.push(piece);
              // 按实际读取字节推进 offset，兼容 HTML5+ slice 闭区间多返回 1 字节的行为
              offset += piece.length;
              if (offset < total) readNext();
              else resolve(mergeBytes(chunks, total));
            } catch (err) {
              fail(err);
            }
          };
          reader.onerror = (e) => fail(e);
          const slice = file.slice(offset, Math.min(offset + chunkSize, total));
          reader.readAsDataURL(slice);
        } catch (err) {
          fail(err);
        }
      };
      readNext();
    } catch (err) {
      fail(err);
    }
  });
}

// ---------- 以下为内部实现 ----------

async function readSandboxFileBytes(filePath, deps = {}) {
  const resolveUrl = deps.resolveLocalFileSystemURL || ((p, ok, err) => plus.io.resolveLocalFileSystemURL(p, ok, err));
  const createReader = deps.createReader || (() => new plus.io.FileReader());
  return new Promise((resolve, reject) => {
    try {
      resolveUrl(filePath, (entry) => {
        try {
          entry.file((file) => {
            readChunkedFileBytes(file, createReader).then(resolve, reject);
          }, (e) => reject(new Error("打开安装包失败：" + String(e?.message || e || "未知错误").slice(0, 120))));
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err || "打开安装包失败")));
        }
      }, (e) => reject(new Error("定位安装包失败：" + String(e?.message || e || "未知错误").slice(0, 120))));
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err || "定位安装包失败")));
    }
  });
}

function b64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function mergeBytes(chunks, total) {
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    if (off + c.length > total) {
      throw new Error("安装包分片合并越界");
    }
    out.set(c, off);
    off += c.length;
  }
  if (off !== total) {
    throw new Error(`安装包读取不完整（${off}/${total}）`);
  }
  return out;
}

// ---------- 纯 JS SHA-256（零依赖，字节输入 / 十六进制输出） ----------

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

export function sha256Hex(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const len = data.length;
  const bitLenHi = Math.floor(len / 536870912); // len * 8 / 2^32 高位
  const bitLenLo = (len << 3) >>> 0;
  // padding：0x80 + 零填充 + 8 字节大端位长
  const withPad = (((len + 8) >> 6) + 1) * 64;
  const buf = new Uint8Array(withPad);
  buf.set(data);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(withPad - 8, bitLenHi);
  dv.setUint32(withPad - 4, bitLenLo);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Int32Array(64);

  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
