// 轻量跨端版本检查、更新日志与 Android 同域下载覆盖安装（零第三方热更新 SDK）
import { ref, computed } from "vue";
import {
  SITE_URL,
  REPO_URL,
  ISSUES_URL,
  RELEASES_URL,
  CHANGELOG_RELEASES,
  normalizeVer,
  compareSemver,
  formatBytesLabel,
  parseReleaseResponse,
} from "../core/release-meta.js";
import { computeApkSha256Hex, buildSumsUrl, extractExpectedSha256 } from "../core/apk-verify.js";

export {
  SITE_URL,
  REPO_URL,
  ISSUES_URL,
  RELEASES_URL,
  CHANGELOG_RELEASES,
  normalizeVer,
  compareSemver,
  formatBytesLabel,
};

const LAST_CHECK_KEY = "kb_update_last_check";
const DISMISSED_VER_KEY = "kb_update_dismissed_ver";
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

function readLocalText(key) {
  try {
    const v = uni.getStorageSync(key);
    return v ? String(v) : "";
  } catch {
    return "";
  }
}

function writeLocalText(key, val) {
  try {
    uni.setStorageSync(key, String(val));
  } catch {
    /* 辅助更新时间戳写入失败不阻断检查流程 */
  }
}

export const latestUpdateRef = ref(null);
export const dismissedUpdateVerRef = ref(readLocalText(DISMISSED_VER_KEY));

export const hasAvailableUpdate = computed(() =>
  Boolean(latestUpdateRef.value && latestUpdateRef.value.hasUpdate)
);

export const showHomeUpdatePill = computed(() => {
  const info = latestUpdateRef.value;
  if (!info || !info.hasUpdate) return false;
  return normalizeVer(info.latestVersion) !== normalizeVer(dismissedUpdateVerRef.value);
});

export function dismissHomeUpdatePill() {
  const ver = normalizeVer(latestUpdateRef.value?.latestVersion || "");
  if (!ver) return;
  dismissedUpdateVerRef.value = ver;
  writeLocalText(DISMISSED_VER_KEY, ver);
}

export function isAndroidAppEnv() {
  return typeof plus !== "undefined" && plus.os?.name === "Android";
}

// 网页 / iPhone PWA：触发并短暂等待 Service Worker 新版本进入待激活态
export async function checkWebAppUpdate() {
  if (typeof window === "undefined") return { ready: false };
  if (window.__clessUpdateWaiting && typeof window.__clessApplyUpdate === "function") {
    return { ready: true };
  }
  if (!("serviceWorker" in navigator)) return { ready: false, unsupported: true };
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return { ready: false };
    if (reg.waiting && navigator.serviceWorker.controller) {
      window.__clessUpdateWaiting = true;
      return { ready: true };
    }
    await reg.update().catch((err) => {
      console.warn("[updater] sw update check failed:", err?.message || err);
    });
    if (reg.waiting && navigator.serviceWorker.controller) {
      window.__clessUpdateWaiting = true;
      return { ready: true };
    }
    if (reg.installing) {
      await new Promise((resolve) => {
        const sw = reg.installing;
        if (!sw) { resolve(); return; }
        const done = () => { clearTimeout(timer); resolve(); };
        const timer = setTimeout(done, 6000);
        sw.addEventListener("statechange", () => {
          if (sw.state === "installed" || sw.state === "activated" || sw.state === "redundant") done();
        });
      });
    }
    return {
      ready: Boolean(window.__clessUpdateWaiting || (reg.waiting && navigator.serviceWorker.controller)),
    };
  } catch {
    return { ready: false };
  }
}

// 网页 / iPhone PWA：优先激活待更新 SW，否则清理静态资源缓存并重载（保留 localStorage 课表）
export async function applyWebAppRefresh() {
  if (typeof window === "undefined") return;
  try {
    if (window.__clessUpdateWaiting && typeof window.__clessApplyUpdate === "function") {
      window.__clessApplyUpdate();
      return;
    }
    if (typeof caches !== "undefined" && caches.keys) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("cless-pwa-")).map((k) => caches.delete(k)));
    }
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update().catch((err) => {
          console.warn("[updater] sw update before reload failed:", err?.message || err);
        });
      }
    }
  } catch {
    /* 清理旧缓存失败时仍继续执行页面重载 */
  }
  try {
    window.location.reload();
  } catch {
    /* 非浏览器环境无 reload 能力 */
  }
}

export function openExternalUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return;
  try {
    if (typeof plus !== "undefined" && plus.runtime?.openURL) {
      plus.runtime.openURL(clean);
      return;
    }
    if (typeof window !== "undefined") {
      window.open(clean, "_blank", "noopener,noreferrer");
      return;
    }
  } catch {
    /* 直接拉起外部浏览器失败，降级为复制链接 */
  }
  uni.setClipboardData({
    data: clean,
    success: () => uni.showToast({ title: "链接已复制，请在浏览器打开", icon: "none" }),
  });
}

function getLatestJsonEndpoint() {
  if (typeof plus === "undefined" && typeof window !== "undefined" && /^https?:$/i.test(window.location?.protocol || "")) {
    return "/dl/latest.json";
  }
  return `${SITE_URL}/dl/latest.json`;
}

export function checkLatestRelease(currentVersion) {
  const url = `${getLatestJsonEndpoint()}?t=${Date.now()}`;
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: "GET",
      timeout: 15000,
      success: (res) => {
        if (res.statusCode !== 200 || !res.data || typeof res.data !== "object") {
          reject(new Error(`更新服务暂不可用（HTTP ${res.statusCode}）`));
          return;
        }
        const info = parseReleaseResponse(res.data, currentVersion);
        if (info.hasRelease) latestUpdateRef.value = info;
        resolve(info);
      },
      fail: (err) => {
        const msg = String(err?.errMsg || "网络连接失败");
        reject(new Error(/timeout/i.test(msg) ? "检查更新超时，请稍后重试" : "检查更新失败，请检查网络连接"));
      },
    });
  });
}

// Android App 端一键同域下载并拉起系统覆盖安装（下载完成后强制比对 SHA256SUMS.txt，装错不如装不上）
export function downloadAndInstallApk(apkUrl, onProgress, deps = {}) {
  return new Promise((resolve, reject) => {
    if (!isAndroidAppEnv() || !plus.downloader) {
      reject(new Error("当前环境不支持应用内安装"));
      return;
    }
    const task = plus.downloader.createDownload(
      apkUrl,
      { filename: "_doc/update/CLess-latest.apk", timeout: 60 },
      (download, status) => {
        if (status !== 200 || !download.filename) {
          reject(new Error(`安装包下载失败（HTTP ${status || "网络中断"}）`));
          return;
        }
        verifyDownloadedApk(download.filename, apkUrl, deps)
          .then(() => {
            plus.runtime.install(
              download.filename,
              { force: false },
              () => resolve(true),
              (e) => reject(new Error("拉起安装失败：" + String(e?.message || e || "请尝试浏览器下载")))
            );
          })
          .catch((verifyErr) => reject(verifyErr));
      }
    );
    task.addEventListener("statechanged", (d) => {
      if (d.totalSize > 0 && typeof onProgress === "function") {
        onProgress(Math.min(100, Math.round((d.downloadedSize / d.totalSize) * 100)));
      }
    }, false);
    task.start();
  });
}

// 下载完成后拉取同目录 SHA256SUMS.txt 比对哈希；清单不可得时默认拒绝安装（宁可装不上，不可装错）
async function verifyDownloadedApk(downloadedPath, apkUrl, deps = {}) {
  const fetchSum = deps.fetchSumsText || fetchSumsText;
  const hashFile = deps.hashFile || computeApkSha256Hex;
  const sumsUrl = buildSumsUrl(apkUrl);
  if (!sumsUrl) {
    throw new Error("无法确定校验清单地址，已停止安装。请稍后重试或到官网下载");
  }
  let sumsText = "";
  try {
    sumsText = await fetchSum(sumsUrl);
  } catch {
    throw new Error("安全校验清单下载失败，已停止安装。请检查网络后重试，或到官网手动下载安装包");
  }
  const trimmed = String(sumsText || "").trim();
  if (!trimmed) {
    throw new Error("安全校验清单为空，已停止安装。请稍后重试或到官网下载");
  }
  const expected = extractExpectedSha256(trimmed, fileNameFromUrl(apkUrl));
  if (!expected) {
    throw new Error("校验清单里没有本安装包的记录，已停止安装。请稍后重试或到官网下载");
  }
  let actual = "";
  try {
    actual = await hashFile(downloadedPath);
  } catch {
    throw new Error("安装包校验失败（无法读取文件），已停止安装。请重试或到官网下载");
  }
  if (String(actual).toLowerCase() !== String(expected).toLowerCase()) {
    throw new Error("安装包校验不一致，已停止安装（安装包可能损坏或被篡改）。请重新下载，或到官网获取安装包");
  }
}

function fileNameFromUrl(url) {
  try {
    const p = String(url || "").split("?")[0];
    const seg = p.substring(p.lastIndexOf("/") + 1);
    return seg ? decodeURIComponent(seg) : "";
  } catch {
    return "";
  }
}

// 拉取 SHA256SUMS.txt 纯文本（走 uni.request，与更新检查同一通道）
function fetchSumsText(url) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: "GET",
      timeout: 15000,
      success: (res) => {
        if (res.statusCode !== 200 || typeof res.data !== "string" || !res.data.trim()) {
          reject(new Error(`校验清单下载失败（HTTP ${res.statusCode}）`));
          return;
        }
        resolve(res.data);
      },
      fail: (err) => reject(new Error(String(err?.errMsg || "网络连接失败"))),
    });
  });
}

// Android App 端启动后延迟静默检查（每 24 小时最多 1 次，失败完全静默不打扰）
let silentScheduled = false;
export function silentCheckAndroidUpdate(currentVersion, delayMs = 3200) {
  if (silentScheduled || !isAndroidAppEnv()) return;
  silentScheduled = true;
  const lastTs = Number(readLocalText(LAST_CHECK_KEY)) || 0;
  if (Date.now() - lastTs < CHECK_INTERVAL_MS) return;
  setTimeout(async () => {
    writeLocalText(LAST_CHECK_KEY, Date.now());
    try {
      await checkLatestRelease(currentVersion);
    } catch {
      /* 启动后 24h 静默检查失败不打扰用户 */
    }
  }, delayMs);
}
