// 轻量跨端版本检查、更新日志与 Android 同域下载覆盖安装（零第三方热更新 SDK）
import { ref, computed } from "vue";

export const SITE_URL = "https://cless.captainxq.me";
export const REPO_URL = "https://github.com/zhangxq0606-ctrl/CLess";
export const ISSUES_URL = "https://github.com/zhangxq0606-ctrl/CLess/issues";
export const RELEASES_URL = "https://github.com/zhangxq0606-ctrl/CLess/releases";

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

export const CHANGELOG_RELEASES = [
  {
    version: "v0.1.2",
    date: "2026-12-06",
    items: [
      { tag: "优化", text: "Android 安装包精简为纯 64 位架构（arm64-v8a），安装包体积大幅瘦身、下载更轻快" },
      { tag: "优化", text: "官网下载与 App 内更新统一使用同域 HTTPS 加密通道，全程安全无浏览器告警" },
    ],
  },
  {
    version: "v0.1.1",
    date: "2026-12-06",
    items: [
      { tag: "优化", text: "Android 原生冷启动升级为海盐薄荷静态品牌页并去掉加载转圈，移除二次前端开屏实现冷启秒进课表" },
      { tag: "新增", text: "iPhone / 网页版「关于 CLess」新增「启动开屏动画」开关，默认开启且支持随时关闭" },
      { tag: "优化", text: "全新默认浅色主题切换为「海盐薄荷」，精修 AI 改课确认与新增事项底部抽屉视觉层次" },
    ],
  },
  {
    version: "v0.1.0",
    date: "2026-12-06",
    items: [
      { tag: "新增", text: "零广告本地优先周视图课表，支持强智 / 正方 / 青果 / URP 等 .xls 与 .xlsx 本地秒导及漏课 AI 局部补全" },
      { tag: "新增", text: "一句话自然语言改课：支持跨周调课、临时停课、两课对调、轻量事项、多轮追问与口语撤销" },
      { tag: "新增", text: "12 套精选氛围主题（6 浅 + 6 深）与磨砂柔釉课卡，支持随系统自动切换" },
      { tag: "新增", text: "全面支持 iPhone 网页版 PWA（添加到主屏幕、离线查看、键盘贴底与自适应状态栏）及 Android 安装包覆盖更新" },
    ],
  },
];

export function normalizeVer(v) {
  return String(v || "").trim().replace(/^v/i, "");
}

// 比较语义版本：a > b 返回 1，相等返回 0，a < b 返回 -1
export function compareSemver(a, b) {
  const pa = normalizeVer(a).split(".").map(n => parseInt(n, 10) || 0);
  const pb = normalizeVer(b).split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export function formatBytesLabel(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return "";
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(n / 1024)} KB`;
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
  const cur = normalizeVer(currentVersion);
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
        const data = res.data;
        if (!data.version) {
          resolve({
            hasRelease: false,
            hasUpdate: false,
            currentVersion: cur,
            latestVersion: cur,
            releasesUrl: data.releasesUrl || RELEASES_URL,
          });
          return;
        }
        const latest = normalizeVer(data.version);
        const info = {
          hasRelease: true,
          hasUpdate: compareSemver(latest, cur) > 0,
          currentVersion: cur,
          latestVersion: latest,
          tag: data.tag || `v${latest}`,
          title: data.title || `CLess v${latest}`,
          publishedAt: data.publishedAt ? String(data.publishedAt).slice(0, 10) : "",
          notes: String(data.notes || "").trim(),
          apkUrl: data.apkUrl || "",
          mirrorUrl: data.mirrorUrl || "",
          githubUrl: data.githubUrl || "",
          releasesUrl: data.releasesUrl || RELEASES_URL,
          assetSize: Number(data.assetSize) || 0,
        };
        latestUpdateRef.value = info;
        resolve(info);
      },
      fail: (err) => {
        const msg = String(err?.errMsg || "网络连接失败");
        reject(new Error(/timeout/i.test(msg) ? "检查更新超时，请稍后重试" : "检查更新失败，请检查网络连接"));
      },
    });
  });
}

// Android App 端一键同域下载并拉起系统覆盖安装（自有签名证书保留本地课表）
export function downloadAndInstallApk(apkUrl, onProgress) {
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
        plus.runtime.install(
          download.filename,
          { force: false },
          () => resolve(true),
          (e) => reject(new Error("拉起安装失败：" + String(e?.message || e || "请尝试浏览器下载")))
        );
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
