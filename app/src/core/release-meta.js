// 纯逻辑版本比对、发布元数据解析与更新日志事实源（零 Vue/uni 依赖）

export const SITE_URL = "https://cless.captainxq.me";
export const REPO_URL = "https://github.com/zhangxq0606-ctrl/CLess";
export const ISSUES_URL = "https://github.com/zhangxq0606-ctrl/CLess/issues";
export const RELEASES_URL = "https://github.com/zhangxq0606-ctrl/CLess/releases";

export const CHANGELOG_RELEASES = [
  {
    version: "v0.3.0",
    date: "2026-12-20",
    items: [
      { tag: "新增", text: "支持多校自由作息（自定义上午 / 下午 / 晚上节数与任意节后大课间），首页午休与晚休留白自动跟随分段切换" },
      { tag: "优化", text: "重塑「按规律排全天作息」为通透无框三段式节次条，点竖杠直接切换大课间并精简设置页冗余小字" },
      { tag: "新增", text: "导入与调课支持按当前作息动态推导「第 X 大节」，导入预览新增映射提示条与快捷跳转" },
      { tag: "优化", text: "AI 改课补齐全学期周次视角与多周/整学期调课护栏，并新增桌面端网页半透明切周箭头" },
    ],
  },
  {
    version: "v0.2.0",
    date: "2026-12-08",
    items: [
      { tag: "修复", text: "修复 Android 应用内更新下载到 100% 后因分片切片边界越界卡住、无法拉起系统安装界面的问题" },
      { tag: "优化", text: "应用内更新弹窗在校验阶段新增明确提示，并自动清洗更新说明里的 Markdown 原始符号" },
    ],
  },
  {
    version: "v0.1.4",
    date: "2026-12-08",
    items: [
      { tag: "修复", text: "修复 Android App 端设置页「主题皮肤」「AI 接口与密钥」「课程与调课」「关于 CLess」样式隔离导致页面留白与排版错乱的问题" },
      { tag: "修复", text: "修复首页 AI 胶囊在键盘弹出时底部安全区收紧间距状态未透出的问题" },
      { tag: "加固", text: "增强 CSS 全局防撞与跨组件样式引用门禁检查，拦截组件私有样式跨文件漏用" },
    ],
  },
  {
    version: "v0.1.3",
    date: "2026-12-07",
    items: [
      { tag: "安全", text: "应用内更新下载完成后自动校验安装包完整性（SHA-256），校验不一致立即停止安装，防止损坏或被篡改的包进入手机" },
      { tag: "安全", text: "网页版 AI 接口收紧为目标服务商白名单并新增全局限流，防止被脚本滥用" },
      { tag: "安全", text: "下载兜底链接移除第三方镜像，统一走 GitHub 官方通道；官网新增隐私说明页" },
      { tag: "优化", text: "设置页 AI 面板明示数据流向：课表数据始终只存本机，不配置 AI 时全部功能离线可用" },
    ],
  },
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

// 清洗 GitHub Release 正文中的常见 Markdown 语法，适配 App 纯文本弹窗展示
export function formatReleaseNotes(raw) {
  return String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_, label, url) => (label.trim() === url.trim() ? url : `${label} (${url})`))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseReleaseResponse(data, currentVersion) {
  const cur = normalizeVer(currentVersion);
  if (!data || typeof data !== "object" || !data.version) {
    return {
      hasRelease: false,
      hasUpdate: false,
      currentVersion: cur,
      latestVersion: cur,
      releasesUrl: data?.releasesUrl || RELEASES_URL,
    };
  }
  const latest = normalizeVer(data.version);
  return {
    hasRelease: true,
    hasUpdate: compareSemver(latest, cur) > 0,
    currentVersion: cur,
    latestVersion: latest,
    tag: data.tag || `v${latest}`,
    title: data.title || `CLess v${latest}`,
    publishedAt: data.publishedAt ? String(data.publishedAt).slice(0, 10) : "",
    notes: formatReleaseNotes(data.notes),
    apkUrl: data.apkUrl || "",
    githubUrl: data.githubUrl || "",
    releasesUrl: data.releasesUrl || RELEASES_URL,
    assetSize: Number(data.assetSize) || 0,
  };
}
