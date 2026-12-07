// 首页开屏动效时序、首帧网格延迟挂载与 PWA 更新就绪监听（仅 H5/PWA 展示前端开屏；Android App 由原生启动屏直入）
import { ref, computed, onUnmounted } from "vue";

const SPLASH_TIMING = {
  holdMs: 2020, // 第一拍写 C+亮菱形(0.90s) → 顿点 → 第二拍整体静显(1.32s) → 静停(0.70s)
  fadeMs: 420,  // 纯透明度柔化淡出，课表静止承接
};

export function useSplash({ settings, activeTheme, isAppPlus = false }) {
  const htmlBootActive = typeof window !== "undefined" && Boolean(window.__clessBootActive);
  const splashMounted = ref(false);
  const splashLeaving = ref(false);
  const splashRunKey = ref(1);
  const gridReady = ref(isAppPlus ? true : settings.value.showSplash === false);
  const pwaUpdateReady = ref(false);

  let splashHoldTimer = null;
  let splashOutTimer = null;
  let gridMountTimer = null;
  let pwaUpdateHandler = null;

  // 按当前皮肤生成「从容逆时针写 C + 收笔轻点亮微菱形」矢量动画 SVG（无多余缩放旋转）
  const splashLogoSrc = computed(() => {
    const t = activeTheme.value || {};
    const arcColor = t.accent || "#7CB3F8";
    const diamondColor = t.isDark ? "#EBF4FF" : arcColor;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><style>@keyframes drawC{from{stroke-dashoffset:74}to{stroke-dashoffset:0}}@keyframes glowD{from{opacity:0}to{opacity:1}}.c{stroke-dasharray:74;stroke-dashoffset:74;animation:drawC .64s cubic-bezier(.38,.02,.2,1) .10s forwards}.d{opacity:0;animation:glowD .24s ease-out .68s forwards}</style><path class="c" d="M35.15 13.96A15 15 0 1 0 35.15 34.04" stroke="${arcColor}" stroke-width="4.2" stroke-linecap="round"/><rect class="d" x="30.2" y="20.2" width="7.6" height="7.6" rx="1.6" transform="rotate(45 34 24)" fill="${diamondColor}"/></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });

  function clearSplashTimers() {
    if (splashHoldTimer) { clearTimeout(splashHoldTimer); splashHoldTimer = null; }
    if (splashOutTimer) { clearTimeout(splashOutTimer); splashOutTimer = null; }
  }

  function dismissSplash() {
    if (!splashMounted.value || splashLeaving.value) return;
    clearSplashTimers();
    splashLeaving.value = true;
    splashOutTimer = setTimeout(() => {
      splashMounted.value = false;
      splashLeaving.value = false;
      splashOutTimer = null;
    }, SPLASH_TIMING.fadeMs);
  }

  function startSplash(holdMs = SPLASH_TIMING.holdMs) {
    clearSplashTimers();
    splashRunKey.value += 1;
    splashMounted.value = true;
    splashLeaving.value = false;
    splashHoldTimer = setTimeout(() => {
      dismissSplash();
    }, holdMs);
  }

  function applyPwaUpdate() {
    pwaUpdateReady.value = false;
    try {
      if (typeof window !== "undefined" && typeof window.__clessApplyUpdate === "function") {
        window.__clessApplyUpdate();
        return;
      }
      if (typeof location !== "undefined") location.reload();
    } catch {
      /* 刷新触发失败时等待下次冷启生效 */
    }
  }

  if (typeof plus === "undefined" && typeof window !== "undefined") {
    pwaUpdateHandler = () => { pwaUpdateReady.value = true; };
    window.addEventListener("cless-pwa-update", pwaUpdateHandler);
    if (window.__clessUpdateWaiting) pwaUpdateReady.value = true;
  }

  if (!isAppPlus) {
    if (settings.value.showSplash === false) {
      try {
        window.__clessDismissBootSplash && window.__clessDismissBootSplash(true);
      } catch {
        /* 首屏引导函数未挂载时跳过 */
      }
    } else if (htmlBootActive) {
      const elapsed = Date.now() - (Number(window.__clessBootAt) || Date.now());
      const remain = Math.max(0, SPLASH_TIMING.holdMs - elapsed);
      splashHoldTimer = setTimeout(() => {
        try {
          window.__clessDismissBootSplash && window.__clessDismissBootSplash();
        } catch {
          /* 首屏引导函数未挂载时跳过 */
        }
        splashHoldTimer = null;
      }, remain);
    } else {
      startSplash(SPLASH_TIMING.holdMs);
    }

    // 首帧后立即在开屏背后挂载课表网格，避免抢占第 0 帧主线程
    if (!gridReady.value) {
      gridMountTimer = setTimeout(() => {
        gridReady.value = true;
        gridMountTimer = null;
      }, 32);
    }
  }

  onUnmounted(() => {
    clearSplashTimers();
    if (gridMountTimer) clearTimeout(gridMountTimer);
    if (pwaUpdateHandler && typeof window !== "undefined") {
      window.removeEventListener("cless-pwa-update", pwaUpdateHandler);
    }
  });

  return {
    splashMounted,
    splashLeaving,
    splashRunKey,
    splashLogoSrc,
    gridReady,
    pwaUpdateReady,
    applyPwaUpdate,
    dismissSplash,
    startSplash,
  };
}
