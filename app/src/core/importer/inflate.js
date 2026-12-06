// 零依赖纯 JS RFC 1951 Inflate 与极简 ZIP 拆包器（供 .xlsx 解码使用，兼容老安卓 V8 内核）

const MAX_ZIP_ENTRIES = 200;
const MAX_ENTRY_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;

const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

function buildHuffman(lengths) {
  let maxBits = 0;
  for (let i = 0; i < lengths.length; i++) if (lengths[i] > maxBits) maxBits = lengths[i];
  if (maxBits === 0) return { maxBits: 0, counts: new Uint16Array(1), symbols: new Uint16Array(0) };

  const counts = new Uint16Array(maxBits + 1);
  for (let i = 0; i < lengths.length; i++) if (lengths[i] > 0) counts[lengths[i]]++;

  const offsets = new Uint16Array(maxBits + 1);
  let total = 0;
  for (let bits = 1; bits <= maxBits; bits++) {
    offsets[bits] = total;
    total += counts[bits];
  }

  const symbols = new Uint16Array(total);
  for (let sym = 0; sym < lengths.length; sym++) {
    const len = lengths[sym];
    if (len > 0) symbols[offsets[len]++] = sym;
  }
  return { maxBits, counts, symbols };
}

let FIXED_LIT = null;
let FIXED_DIST = null;
function getFixedTables() {
  if (!FIXED_LIT) {
    const litLens = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) litLens[i] = 8;
    for (let i = 144; i <= 255; i++) litLens[i] = 9;
    for (let i = 256; i <= 279; i++) litLens[i] = 7;
    for (let i = 280; i <= 287; i++) litLens[i] = 8;
    FIXED_LIT = buildHuffman(litLens);
    const distLens = new Uint8Array(32);
    distLens.fill(5);
    FIXED_DIST = buildHuffman(distLens);
  }
  return { lit: FIXED_LIT, dist: FIXED_DIST };
}

export function inflateRaw(src, maxOutput = MAX_ENTRY_BYTES) {
  const input = src instanceof Uint8Array ? src : new Uint8Array(src || 0);
  let bitPos = 0;
  const totalBits = input.length * 8;

  const readBits = (n) => {
    if (n === 0) return 0;
    if (bitPos + n > totalBits) throw new Error("压缩流数据截断");
    let val = 0;
    for (let i = 0; i < n; i++) {
      const byteIdx = bitPos >> 3;
      const bitIdx = bitPos & 7;
      val |= ((input[byteIdx] >> bitIdx) & 1) << i;
      bitPos++;
    }
    return val;
  };

  const decodeSym = (tree) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= tree.maxBits; len++) {
      if (bitPos >= totalBits) throw new Error("压缩流哈夫曼编码截断");
      const bit = (input[bitPos >> 3] >> (bitPos & 7)) & 1;
      bitPos++;
      code = (code << 1) | bit;
      const count = tree.counts[len];
      if (code - count < first) return tree.symbols[index + (code - first)];
      index += count;
      first = (first + count) << 1;
    }
    throw new Error("压缩流包含无效哈夫曼编码");
  };

  let out = new Uint8Array(Math.min(Math.max(input.length * 3, 256), maxOutput));
  let outLen = 0;
  const ensureCap = (need) => {
    if (need > maxOutput) throw new Error("解压后体积超出安全上限");
    if (need <= out.length) return;
    let nextCap = out.length;
    while (nextCap < need) nextCap = Math.min(maxOutput, nextCap * 2);
    const grown = new Uint8Array(nextCap);
    grown.set(out.subarray(0, outLen));
    out = grown;
  };

  let isFinal = 0;
  while (!isFinal) {
    isFinal = readBits(1);
    const btype = readBits(2);

    if (btype === 0) {
      // 非压缩块：字节对齐后读 LEN / NLEN
      bitPos = (bitPos + 7) & ~7;
      const bytePos = bitPos >> 3;
      if (bytePos + 4 > input.length) throw new Error("压缩流非压缩块头截断");
      const len = u16(input, bytePos);
      const nlen = u16(input, bytePos + 2);
      if ((len ^ 0xffff) !== nlen) throw new Error("压缩流非压缩块校验失败");
      const start = bytePos + 4;
      if (start + len > input.length) throw new Error("压缩流非压缩块内容截断");
      ensureCap(outLen + len);
      out.set(input.subarray(start, start + len), outLen);
      outLen += len;
      bitPos = (start + len) * 8;
    } else if (btype === 1 || btype === 2) {
      let litTree, distTree;
      if (btype === 1) {
        const fixed = getFixedTables();
        litTree = fixed.lit;
        distTree = fixed.dist;
      } else {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLens = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = readBits(3);
        const clTree = buildHuffman(clLens);

        const totalLens = hlit + hdist;
        const allLens = new Uint8Array(totalLens);
        let idx = 0;
        while (idx < totalLens) {
          const sym = decodeSym(clTree);
          if (sym < 16) {
            allLens[idx++] = sym;
          } else if (sym === 16) {
            if (idx === 0) throw new Error("压缩流动态码表非法重复");
            const rep = readBits(2) + 3;
            const prev = allLens[idx - 1];
            for (let k = 0; k < rep && idx < totalLens; k++) allLens[idx++] = prev;
          } else if (sym === 17) {
            const rep = readBits(3) + 3;
            for (let k = 0; k < rep && idx < totalLens; k++) allLens[idx++] = 0;
          } else if (sym === 18) {
            const rep = readBits(7) + 11;
            for (let k = 0; k < rep && idx < totalLens; k++) allLens[idx++] = 0;
          } else {
            throw new Error("压缩流动态码表符号越界");
          }
        }
        litTree = buildHuffman(allLens.subarray(0, hlit));
        distTree = buildHuffman(allLens.subarray(hlit));
      }

      for (;;) {
        const sym = decodeSym(litTree);
        if (sym < 256) {
          ensureCap(outLen + 1);
          out[outLen++] = sym;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          if (lenIdx < 0 || lenIdx >= LEN_BASE.length) throw new Error("压缩流长度符号越界");
          const length = LEN_BASE[lenIdx] + readBits(LEN_EXTRA[lenIdx]);
          const distSym = decodeSym(distTree);
          if (distSym < 0 || distSym >= DIST_BASE.length) throw new Error("压缩流距离符号越界");
          const dist = DIST_BASE[distSym] + readBits(DIST_EXTRA[distSym]);
          if (dist <= 0 || dist > outLen) throw new Error("压缩流滑动窗口越界");
          ensureCap(outLen + length);
          for (let k = 0; k < length; k++) {
            out[outLen] = out[outLen - dist];
            outLen++;
          }
        }
      }
    } else {
      throw new Error("压缩流块类型无效");
    }
  }

  return out.subarray(0, outLen);
}

function decodeAsciiName(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return s;
}

// 读取 ZIP 中央目录并按需解压指定条目（兼容 data descriptor 标志位）
export function openZipArchive(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (b.length < 22) throw new Error("压缩文件内容不完整");

  // 从末尾向前定位 EOCD (0x06054b50)
  const minPos = Math.max(0, b.length - 65557);
  let eocdPos = -1;
  for (let i = b.length - 22; i >= minPos; i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error("压缩文件缺少目录尾（非标准 ZIP / .xlsx）");

  const entryCount = u16(b, eocdPos + 10);
  const cdSize = u32(b, eocdPos + 12);
  const cdOffset = u32(b, eocdPos + 16);
  if (entryCount > MAX_ZIP_ENTRIES) throw new Error("压缩包内文件过多，不像教务课表文件");
  if (cdOffset + cdSize > b.length) throw new Error("压缩包中央目录越界");

  const entries = new Map();
  let pos = cdOffset;
  for (let i = 0; i < entryCount && pos + 46 <= cdOffset + cdSize; i++) {
    if (u32(b, pos) !== 0x02014b50) break;
    const method = u16(b, pos + 10);
    const compSize = u32(b, pos + 20);
    const uncompSize = u32(b, pos + 24);
    const nameLen = u16(b, pos + 28);
    const extraLen = u16(b, pos + 30);
    const commentLen = u16(b, pos + 32);
    const localOff = u32(b, pos + 42);
    const name = decodeAsciiName(b.subarray(pos + 46, pos + 46 + nameLen)).replace(/\\/g, "/");
    entries.set(name, { name, method, compSize, uncompSize, localOff });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  let totalDecoded = 0;
  const cache = new Map();

  function readEntry(name) {
    const cleanName = String(name || "").replace(/^\/+/, "");
    if (cache.has(cleanName)) return cache.get(cleanName);
    const meta = entries.get(cleanName);
    if (!meta) return null;
    if (meta.uncompSize > MAX_ENTRY_BYTES) throw new Error(`表格条目过大：${cleanName}`);
    if (meta.localOff + 30 > b.length || u32(b, meta.localOff) !== 0x04034b50) {
      throw new Error(`压缩包条目头损坏：${cleanName}`);
    }
    const localNameLen = u16(b, meta.localOff + 26);
    const localExtraLen = u16(b, meta.localOff + 28);
    const dataStart = meta.localOff + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + meta.compSize;
    if (dataEnd > b.length) throw new Error(`压缩包条目数据截断：${cleanName}`);
    const compressed = b.subarray(dataStart, dataEnd);

    let decoded;
    if (meta.method === 0) {
      decoded = compressed;
    } else if (meta.method === 8) {
      decoded = inflateRaw(compressed, Math.min(MAX_ENTRY_BYTES, MAX_TOTAL_BYTES - totalDecoded));
    } else {
      throw new Error(`不支持的压缩算法（method=${meta.method}）`);
    }
    totalDecoded += decoded.length;
    if (totalDecoded > MAX_TOTAL_BYTES) throw new Error("表格解压总体积超出安全上限");
    cache.set(cleanName, decoded);
    return decoded;
  }

  return {
    names: [...entries.keys()],
    has: (name) => entries.has(String(name || "").replace(/^\/+/, "")),
    readEntry,
  };
}
