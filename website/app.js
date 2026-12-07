(function () {
  var THEMES = {
    seafoam: { name: "海盐薄荷", color: "#EDF5F5", dark: false },
    sakura: { name: "樱雪落霞", color: "#F8F0F2", dark: false },
    starry: { name: "静谧星空", color: "#0E1320", dark: true },
    twilight: { name: "蓝调余晖", color: "#121424", dark: true },
  };

  var html = document.documentElement;
  var metaTheme = document.querySelector('meta[name="theme-color"]');
  var topbar = document.getElementById("topbar");
  var modeToggle = document.getElementById("modeToggle");
  var heroSkinName = document.getElementById("heroSkinName");
  var themeDots = document.querySelectorAll(".t-dot");
  var skinShots = document.querySelectorAll(".skin-shot");

  var lastLight = "seafoam";
  var lastDark = "starry";

  function applyTheme(id, save) {
    var key = THEMES[id] ? id : "seafoam";
    var t = THEMES[key];
    if (t.dark) lastDark = key;
    else lastLight = key;
    html.setAttribute("data-theme", key);
    if (metaTheme) metaTheme.setAttribute("content", t.color);
    if (heroSkinName) heroSkinName.textContent = t.name;
    themeDots.forEach(function (dot) {
      dot.setAttribute("aria-pressed", dot.dataset.skin === key ? "true" : "false");
    });
    skinShots.forEach(function (img) {
      img.classList.toggle("is-shown", img.dataset.shotSkin === key);
    });
    if (save) {
      try {
        localStorage.setItem("cless_site_theme", key);
      } catch {
        /* 隐私模式或存储禁用时跳过主题记忆 */
      }
    }
  }

  applyTheme(html.getAttribute("data-theme") || "seafoam", false);

  themeDots.forEach(function (dot) {
    dot.addEventListener("click", function () {
      applyTheme(dot.dataset.skin, true);
    });
  });

  if (modeToggle) {
    modeToggle.addEventListener("click", function () {
      var cur = html.getAttribute("data-theme") || "seafoam";
      var isDark = THEMES[cur] && THEMES[cur].dark;
      applyTheme(isDark ? lastLight : lastDark, true);
    });
  }

  // Sheet switcher in Act 2 (调整课程 <-> 新增事项)
  var sheetTabs = document.querySelectorAll(".sheet-tab");
  var sheetShots = document.querySelectorAll(".float-sheet-shot");
  sheetTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var key = tab.dataset.sheet;
      sheetTabs.forEach(function (t) {
        var on = t.dataset.sheet === key;
        t.classList.toggle("is-on", on);
        t.setAttribute("aria-selected", String(on));
      });
      sheetShots.forEach(function (img) {
        img.classList.toggle("is-shown", img.dataset.sheetShot === key);
      });
    });
  });

  // OS auto-detect & dual-track onboarding
  var ua = navigator.userAgent || "";
  var isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isInApp = /MicroMessenger|QQ\/|Weibo|DingTalk/i.test(ua);

  var tabAndroid = document.getElementById("tabAndroid");
  var tabIos = document.getElementById("tabIos");
  var panelAndroid = document.getElementById("panelAndroid");
  var panelIos = document.getElementById("panelIos");
  var inappBanner = document.getElementById("inappBanner");
  var inappDesc = document.getElementById("inappDesc");

  function selectOs(os) {
    var showIos = os === "ios";
    if (tabAndroid) { tabAndroid.classList.toggle("is-active", !showIos); tabAndroid.setAttribute("aria-selected", String(!showIos)); }
    if (tabIos) { tabIos.classList.toggle("is-active", showIos); tabIos.setAttribute("aria-selected", String(showIos)); }
    if (panelAndroid) panelAndroid.hidden = showIos;
    if (panelIos) panelIos.hidden = !showIos;
    if (inappDesc) {
      inappDesc.textContent = showIos
        ? "内置浏览器无法添加到桌面。请先点右上角「···」，选择「在默认浏览器（Safari）中打开」，再按下方 3 步操作。"
        : "内置浏览器通常会拦截 APK 安装包下载。请先点右上角「···」，选择「在默认浏览器中打开」后再点击下载。";
    }
  }

  selectOs(isIos ? "ios" : "android");
  if (isInApp && inappBanner) inappBanner.hidden = false;

  if (tabAndroid) tabAndroid.addEventListener("click", function () { selectOs("android"); });
  if (tabIos) tabIos.addEventListener("click", function () { selectOs("ios"); });

  // Android download status & side-load drawer
  var dlBtn = document.getElementById("androidDlBtn");
  var dlStatus = document.getElementById("dlStatus");
  if (dlBtn && dlStatus) {
    dlBtn.addEventListener("click", function () { dlStatus.hidden = false; });
  }

  var guideToggle = document.getElementById("androidGuideToggle");
  var guideDrawer = document.getElementById("androidGuideDrawer");
  if (guideToggle && guideDrawer) {
    guideToggle.addEventListener("click", function () {
      var next = guideToggle.getAttribute("aria-expanded") !== "true";
      guideToggle.setAttribute("aria-expanded", String(next));
      guideDrawer.hidden = !next;
    });
  }

  // Sync iOS swipe dots
  var iosSteps = document.getElementById("iosSteps");
  var iosDots = document.querySelectorAll("#iosDots span");
  if (iosSteps && iosDots.length) {
    iosSteps.addEventListener("scroll", function () {
      var card = iosSteps.querySelector(".ios-step-card");
      if (!card) return;
      var idx = Math.round(iosSteps.scrollLeft / (card.offsetWidth + 16));
      idx = Math.max(0, Math.min(iosDots.length - 1, idx));
      iosDots.forEach(function (d, i) { d.classList.toggle("is-on", i === idx); });
    }, { passive: true });
  }

  // 3D Scroll-Driven Three-Beat AI Theatre
  var aiTheatre = document.getElementById("aiTheatre");
  var aiStage = document.getElementById("aiStage");
  var aiSticky = aiTheatre ? aiTheatre.querySelector(".ai-sticky") : null;
  var aiStepPills = document.querySelectorAll(".ai-step-pill");
  var aiCaps = document.querySelectorAll(".ai-cap");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var currentBeat = -1;

  function setAiBeat(idx) {
    var next = Math.max(0, Math.min(2, idx));
    if (next === currentBeat) return;
    currentBeat = next;
    if (aiStage) aiStage.setAttribute("data-beat", String(next));
    aiStepPills.forEach(function (pill) {
      var on = Number(pill.dataset.aiStep) === next;
      pill.classList.toggle("is-on", on);
      pill.setAttribute("aria-selected", String(on));
    });
    aiCaps.forEach(function (cap) {
      cap.classList.toggle("is-active", Number(cap.dataset.cap) === next);
    });
  }

  function syncAiBeatFromScroll() {
    if (!aiTheatre || !aiSticky || reduceMotion) return;
    var scrollable = Math.max(1, aiTheatre.offsetHeight - aiSticky.offsetHeight - 56);
    var rect = aiTheatre.getBoundingClientRect();
    var p = Math.max(0, Math.min(1, (72 - rect.top) / scrollable));
    var beat = p < 0.34 ? 0 : (p < 0.68 ? 1 : 2);
    setAiBeat(beat);
  }

  setAiBeat(0);

  aiStepPills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      var step = Number(pill.dataset.aiStep) || 0;
      setAiBeat(step);
      if (aiTheatre && aiSticky && !reduceMotion) {
        var scrollable = Math.max(1, aiTheatre.offsetHeight - aiSticky.offsetHeight - 56);
        var ratios = [0.06, 0.5, 0.92];
        var theatreTop = aiTheatre.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: Math.max(0, theatreTop - 64 + scrollable * ratios[step]),
          behavior: "smooth",
        });
      }
    });
  });

  // Topbar floating pill & scroll-driven stage sync (rAF-throttled)
  var scrollRaf = 0;
  function onScrollFrame() {
    scrollRaf = 0;
    if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 18);
    syncAiBeatFromScroll();
  }
  function onScroll() {
    if (!scrollRaf) scrollRaf = window.requestAnimationFrame(onScrollFrame);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScrollFrame();
})();
