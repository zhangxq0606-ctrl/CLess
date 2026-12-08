// 首页底部 AI 液态玻璃胶囊状态机：键盘高度跟拍、Android 视口锁高与 iOS visualViewport 贴底跟踪
import { ref, computed, onUnmounted } from "vue";

export function useAiDock({ hasPendingInput }) {
  const aiExpanded = ref(false);
  const aiScrimOpen = ref(false);
  const aiContentVisible = ref(false);
  const aiAutoFocus = ref(false);
  const inputFocused = ref(false);
  const kbHeight = ref(0);
  const webKbBottom = ref(0);
  const pageLockH = ref(0);

  let blurTimer = null;
  let aiFocusTimer = null;
  let aiShrinkTimer = null;
  let lockTimer = null;
  let kbCollapsePending = false;
  let kbListenerBound = false;
  let vvSyncHandler = null;

  const bottomDockStyle = computed(() => {
    if (webKbBottom.value > 40) {
      return { bottom: `${webKbBottom.value}px` };
    }
    return null;
  });

  const pageLockStyle = computed(() =>
    pageLockH.value ? { height: pageLockH.value + "px" } : null
  );

  function clearAiTimers() {
    if (blurTimer) { clearTimeout(blurTimer); blurTimer = null; }
    if (aiFocusTimer) { clearTimeout(aiFocusTimer); aiFocusTimer = null; }
    if (aiShrinkTimer) { clearTimeout(aiShrinkTimer); aiShrinkTimer = null; }
    if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
  }

  function finishCollapseCapsule() {
    clearAiTimers();
    inputFocused.value = false;
    aiAutoFocus.value = false;
    aiScrimOpen.value = false;
    aiContentVisible.value = false;
    // 先隐掉输入行（40ms），玻璃棒再丝滑缩回小丸，避免宽度收窄时文字被挤折
    aiShrinkTimer = setTimeout(() => {
      aiExpanded.value = false;
      aiShrinkTimer = null;
      lockTimer = setTimeout(() => {
        if (!aiExpanded.value) pageLockH.value = 0;
        lockTimer = null;
      }, 240);
    }, 40);
  }

  function openAiDock() {
    clearAiTimers();
    kbCollapsePending = false;
    if (aiExpanded.value) {
      if (!inputFocused.value) aiAutoFocus.value = true;
      return;
    }
    // 仅 Android App 端（adjustResize）需要锁高防网格跳动；iOS / 网页端走 visualViewport 抬升底栏
    if (typeof plus !== "undefined" && !pageLockH.value) {
      try {
        pageLockH.value = uni.getSystemInfoSync().windowHeight || 0;
      } catch {
        /* 获取窗口高度失败时不锁定页面高度 */
      }
    }
    // 胶囊舒展、轻暗罩与唤起输入法同拍启动，消掉原先 85ms 分段割裂感
    aiExpanded.value = true;
    aiScrimOpen.value = true;
    aiAutoFocus.value = true;
    aiContentVisible.value = false;
    aiFocusTimer = setTimeout(() => {
      aiContentVisible.value = true;
      aiFocusTimer = null;
    }, 36);
  }

  function collapseAiDock(forceCollapse = true) {
    clearAiTimers();
    inputFocused.value = false;
    aiAutoFocus.value = false;
    aiScrimOpen.value = false;
    aiContentVisible.value = false;
    try {
      uni.hideKeyboard?.();
    } catch {
      /* 当前平台不支持主动收起键盘时忽略 */
    }
    if (forceCollapse || !hasPendingInput()) {
      if (kbHeight.value > 0) {
        // 等待真实键盘落底回调立刻触发收拢，同时设 220ms 兜底防极少数输入法不发高度事件
        kbCollapsePending = true;
        lockTimer = setTimeout(() => {
          if (kbCollapsePending) {
            kbCollapsePending = false;
            finishCollapseCapsule();
          }
        }, 220);
      } else {
        finishCollapseCapsule();
      }
    }
  }

  function onInputFocus() {
    if (blurTimer) { clearTimeout(blurTimer); blurTimer = null; }
    kbCollapsePending = false;
    inputFocused.value = true;
    aiScrimOpen.value = true;
    aiContentVisible.value = true;
  }

  function onInputBlur() {
    if (blurTimer) clearTimeout(blurTimer);
    inputFocused.value = false;
    aiAutoFocus.value = false;
    // App 端键盘高度事件已接管收起；仅在无键盘高度变化的环境（如 H5 / 外接键盘）做轻兜底
    blurTimer = setTimeout(() => {
      blurTimer = null;
      if (kbHeight.value === 0 && aiExpanded.value && !inputFocused.value && !hasPendingInput()) {
        finishCollapseCapsule();
      }
    }, 90);
  }

  function handleKeyboardHeightChange(res) {
    const h = Number(res?.height || 0);
    const prev = kbHeight.value;
    kbHeight.value = h;
    // 键盘真正落底：零死等，立刻收拢胶囊
    if (h === 0 && prev > 0 && aiExpanded.value) {
      const shouldCollapse = kbCollapsePending || !hasPendingInput();
      kbCollapsePending = false;
      if (shouldCollapse) {
        finishCollapseCapsule();
      } else {
        inputFocused.value = false;
        aiAutoFocus.value = false;
      }
    }
  }

  try {
    if (typeof uni.onKeyboardHeightChange === "function") {
      uni.onKeyboardHeightChange(handleKeyboardHeightChange);
      kbListenerBound = true;
    }
  } catch {
    /* 部分 H5/小程序运行端不支持键盘高度监听 */
  }

  // iOS Safari / PWA 键盘实时贴底跟踪（visualViewport 解决 fixed 被原生键盘盖住与顶栏飞出）
  if (typeof plus === "undefined" && typeof window !== "undefined" && window.visualViewport) {
    let baseFullH = window.innerHeight;
    vvSyncHandler = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      if (window.innerHeight > baseFullH) baseFullH = window.innerHeight;
      const refH = Math.max(window.innerHeight, baseFullH);
      const rawKb = Math.max(0, Math.round(refH - vv.height - vv.offsetTop));
      const nextKb = rawKb > 40 ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      const prev = webKbBottom.value;
      webKbBottom.value = nextKb;
      // 防止 iOS 弹出键盘时把整页顶栏顶出屏幕
      if (nextKb > 40 && (window.scrollY > 0 || vv.offsetTop > 0)) {
        try {
          window.scrollTo(0, 0);
        } catch {
          /* 部分嵌入式 WebView 不支持 scrollTo */
        }
        webKbBottom.value = Math.max(0, Math.round(window.innerHeight - vv.height));
      }
      if (nextKb === 0 && prev > 40 && aiExpanded.value && !inputFocused.value && !hasPendingInput()) {
        finishCollapseCapsule();
      }
    };
    window.visualViewport.addEventListener("resize", vvSyncHandler);
    window.visualViewport.addEventListener("scroll", vvSyncHandler);
  }

  onUnmounted(() => {
    clearAiTimers();
    if (kbListenerBound && typeof uni.offKeyboardHeightChange === "function") {
      try {
        uni.offKeyboardHeightChange(handleKeyboardHeightChange);
      } catch {
        /* 卸载时注销键盘监听失败可忽略 */
      }
    }
    if (vvSyncHandler && typeof window !== "undefined" && window.visualViewport) {
      window.visualViewport.removeEventListener("resize", vvSyncHandler);
      window.visualViewport.removeEventListener("scroll", vvSyncHandler);
    }
  });

  return {
    aiExpanded,
    aiScrimOpen,
    aiContentVisible,
    aiAutoFocus,
    inputFocused,
    kbHeight,
    webKbBottom,
    bottomDockStyle,
    pageLockStyle,
    openAiDock,
    collapseAiDock,
    onInputFocus,
    onInputBlur,
  };
}
