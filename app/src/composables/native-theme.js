// 原生窗口/状态栏与 PWA 主题底色同步桥接（从 timetable store 剥离纯平台副作用）

function parseHexColorInt(hex) {
  const m = String(hex || "").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  return (0xff000000 | parseInt(m[1], 16)) | 0;
}

export function detectSystemDark() {
  try {
    const info = uni.getSystemInfoSync();
    if (info.osTheme === "dark" || info.hostTheme === "dark" || info.theme === "dark") return true;
    if (info.osTheme === "light" || info.hostTheme === "light" || info.theme === "light") return false;
  } catch {
    /* 部分宿主端未实现 getSystemInfoSync，回退至 matchMedia */
  }
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
  } catch {
    /* 无 DOM matchMedia 能力时回退默认浅色 */
  }
  return false;
}

export function subscribeSystemDarkChange(onChange) {
  try {
    if (typeof uni.onThemeChange === "function") {
      uni.onThemeChange((res) => onChange(res?.theme === "dark"));
    }
  } catch {
    /* 部分运行端不支持 uni.onThemeChange 监听 */
  }
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener?.("change", (e) => onChange(e.matches));
    }
  } catch {
    /* 无浏览器 matchMedia 事件能力时跳过系统主题监听 */
  }
}

export function syncStatusBarStyle(isDark) {
  try {
    if (typeof plus !== "undefined" && plus.navigator?.setStatusBarStyle) {
      plus.navigator.setStatusBarStyle(isDark ? "light" : "dark");
    }
  } catch {
    /* 非 HTML5+ 或无状态栏控制权限时忽略 */
  }
}

export function syncBootSplashFlag(showSplash) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("kb_show_splash", showSplash === false ? "0" : "1");
    }
  } catch {
    /* 隐私模式或存储禁用时跳过开屏开关缓存 */
  }
}

export function syncNativeBackground(bg, themeMeta = null) {
  if (!bg) return;
  try {
    if (typeof document !== "undefined") {
      if (document.documentElement) document.documentElement.style.backgroundColor = bg;
      if (document.body) document.body.style.backgroundColor = bg;
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta && document.head) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        document.head.appendChild(meta);
      }
      if (meta) meta.setAttribute("content", bg);
      try {
        window.localStorage?.setItem("kb_last_bg", bg);
        if (themeMeta) {
          window.localStorage?.setItem("kb_boot_theme", JSON.stringify({
            bg,
            accent: themeMeta.accent || (themeMeta.isDark ? "#7CB3F8" : "#2F6B54"),
            fg: themeMeta.fg || (themeMeta.isDark ? "#E6ECF5" : "#1F2421"),
            isDark: Boolean(themeMeta.isDark),
          }));
        }
      } catch {
        /* 隐私模式或 localStorage 配额受限时跳过启动配色缓存 */
      }
    }
  } catch {
    /* 非浏览器或受限 DOM 环境跳过网页底色同步 */
  }
  try {
    if (typeof plus === "undefined") return;
    // currentWebview() 在 v3 逻辑层是代理窗口，setStyle background 同步 WebView 层底色
    const wv = plus.webview.currentWebview();
    if (wv) wv.setStyle({ background: bg });
    // 同步染透 Android Activity Window / DecorView / content，封死 adjustResize 重排露底
    if (plus.os?.name === "Android" && typeof plus.android !== "undefined") {
      const colorInt = parseHexColorInt(bg);
      if (colorInt === null) return;
      const main = plus.android.runtimeMainActivity();
      if (!main) return;
      const paint = () => {
        try {
          const win = plus.android.invoke(main, "getWindow");
          if (win) {
            const ColorDrawable = plus.android.importClass("android.graphics.drawable.ColorDrawable");
            const drawable = new ColorDrawable(colorInt);
            plus.android.invoke(win, "setBackgroundDrawable", drawable);
            const decor = plus.android.invoke(win, "getDecorView");
            if (decor) plus.android.invoke(decor, "setBackgroundColor", colorInt);
          }
          // android.R.id.content 恒定资源 ID
          const content = plus.android.invoke(main, "findViewById", 0x01020002);
          if (content) plus.android.invoke(content, "setBackgroundColor", colorInt);
        } catch {
          /* 部分 Android ROM 不支持动态修改 Window/DecorView 底色，忽略以免阻断渲染 */
        }
      };
      try {
        const runnable = plus.android.implements("java.lang.Runnable", { run: paint });
        plus.android.invoke(main, "runOnUiThread", runnable);
      } catch {
        paint();
      }
    }
  } catch {
    /* 原生容器未就绪或非 HTML5+ 环境时跳过原生底色同步 */
  }
}
