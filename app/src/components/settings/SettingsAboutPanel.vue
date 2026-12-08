<template>
  <scroll-view class="sub-scroll" scroll-y>
    <view class="sub-body ab-body">
      <view class="ab-hero">
        <view class="ab-badge">
          <view class="cless-mark ab-mark-lg">
            <view class="cless-mark-arc"></view>
            <view class="cless-mark-diamond"></view>
          </view>
        </view>
        <view class="ab-title-row">
          <text class="ab-name kb-serif">CLess</text>
          <text class="ab-ver-pill">{{ APP_VERSION }}</text>
        </view>
        <text class="ab-slogan">课表本该如此 Less</text>
      </view>

      <text class="sv-sec-lbl first">版本与体验</text>
      <view class="sv-row sv-tap-row" @click="handleCheckUpdate">
        <text class="row-title">检查更新</text>
        <view class="ab-entry-right">
          <view v-if="updateInfo && updateInfo.hasUpdate" class="ab-dot"></view>
          <text class="row-val" :class="{ acc: updateInfo && updateInfo.hasUpdate }">
            {{ checkingUpdate ? "检查中…" : updateStatusText }}
          </text>
        </view>
        <text class="row-chev">›</text>
      </view>
      <view class="sv-row sv-tap-row" :class="{ nb: isAndroid }" @click="openChangelogSheet">
        <text class="row-title">更新日志</text>
        <text class="row-val">{{ APP_VERSION }}</text>
        <text class="row-chev">›</text>
      </view>
      <!-- #ifndef APP-PLUS -->
      <view class="sv-row sv-tap-row nb" @click="store.updateSettings({ showSplash: settings.showSplash === false })">
        <view class="row-col">
          <text class="row-title">启动开屏动画</text>
          <text class="row-sub">打开网页版时展示品牌入场动效</text>
        </view>
        <view class="kb-switch" :class="{ on: settings.showSplash !== false }"><view class="kb-knob"></view></view>
      </view>
      <!-- #endif -->

      <text class="sv-sec-lbl">开源与支持</text>
      <view class="sv-row sv-tap-row" @click="openExternalUrl(SITE_URL)">
        <text class="row-title">官方网站</text>
        <text class="row-val">cless.captainxq.me</text>
        <text class="row-chev">›</text>
      </view>
      <view class="sv-row sv-tap-row" @click="openExternalUrl(REPO_URL)">
        <text class="row-title">开源仓库</text>
        <text class="row-val">GitHub</text>
        <text class="row-chev">›</text>
      </view>
      <view class="sv-row sv-tap-row nb" @click="openExternalUrl(ISSUES_URL)">
        <text class="row-title">问题与建议</text>
        <text class="row-val">Issues</text>
        <text class="row-chev">›</text>
      </view>

      <view class="ab-legal">
        <text class="ab-legal-line">基于 GNU AGPL-3.0 协议开源</text>
        <text class="ab-legal-line">零广告 · 纯本地存储 · 数据归你所有</text>
      </view>
    </view>
  </scroll-view>

  <!-- 更新日志抽屉 -->
  <view v-if="changelogOpen" class="sv-sheet-mask" :class="{ open: changelogVisible }" @click="closeChangelogSheet">
    <view class="sv-sheet ab-sheet" @click.stop>
      <view class="sv-ps-head">
        <view class="sv-ps-spacer"></view>
        <text class="sv-ps-title">更新日志</text>
        <view class="sv-ps-close" @click="closeChangelogSheet">×</view>
      </view>
      <scroll-view class="ab-log-scroll" scroll-y>
        <view v-for="rel in CHANGELOG_RELEASES" :key="rel.version" class="ab-log-block">
          <view class="ab-log-head">
            <text class="ab-log-ver kb-serif">{{ rel.version }}</text>
            <text class="ab-log-date">{{ rel.date }}</text>
          </view>
          <view v-for="(it, idx) in rel.items" :key="idx" class="ab-log-item">
            <text class="ab-log-tag">{{ it.tag }}</text>
            <text class="ab-log-txt">{{ it.text }}</text>
          </view>
        </view>
      </scroll-view>
    </view>
  </view>

  <!-- 发现新版本抽屉（Android 同域高速下载覆盖安装 / 网页版自动更新提示） -->
  <view v-if="updateSheetOpen && updateInfo" class="sv-sheet-mask" :class="{ open: updateSheetVisible }" @click="closeUpdateSheet">
    <view class="sv-sheet ab-sheet" @click.stop>
      <view class="sv-ps-head">
        <view class="sv-ps-spacer"></view>
        <text class="sv-ps-title">{{ updateInfo.hasUpdate ? `发现新版本 v${updateInfo.latestVersion}` : "版本信息" }}</text>
        <view class="sv-ps-close" @click="closeUpdateSheet">×</view>
      </view>
      <view class="ab-upd-meta">
        <text class="ab-upd-pill">当前 {{ APP_VERSION }}</text>
        <text class="ab-upd-arrow">→</text>
        <text class="ab-upd-pill acc">最新 v{{ updateInfo.latestVersion }}</text>
        <text v-if="isAndroid && updateInfo.assetSize" class="ab-upd-dim">{{ formatBytesLabel(updateInfo.assetSize) }}</text>
      </view>
      <scroll-view class="ab-upd-notes" scroll-y>
        <text class="ab-upd-text">{{ updateInfo.notes || (isAndroid ? "包含最新功能优化与问题修复，覆盖安装保留本地课表。" : "包含最新优化与问题修复，刷新网页版即可生效并保留本地课表。") }}</text>
      </scroll-view>
      <view v-if="isAndroid && downloadingApk" class="ab-upd-prog">
        <text class="ab-upd-prog-txt">{{ downloadPct >= 100 ? "正在校验安装包完整性…" : `正在下载安装包… ${downloadPct}%` }}</text>
      </view>
      <view class="ab-upd-actions">
        <button
          v-if="isAndroid && updateInfo.apkUrl"
          class="sv-ps-save"
          :disabled="downloadingApk"
          @click="startApkUpdate"
        >
          {{ downloadingApk ? (downloadPct >= 100 ? "校验安装中…" : `下载中 ${downloadPct}%`) : "立即下载安装" }}
        </button>
        <button
          v-else
          class="sv-ps-save"
          @click="refreshWebAppUpdate"
        >
          立即刷新更新
        </button>
        <text
          v-if="isAndroid && updateInfo.releasesUrl"
          class="ab-upd-alt"
          @click="openExternalUrl(updateInfo.releasesUrl)"
        >
          到 GitHub 下载
        </text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from "vue";
import { useScheduleStore, APP_VERSION } from "../../composables/timetable.js";
import {
  SITE_URL,
  REPO_URL,
  ISSUES_URL,
  CHANGELOG_RELEASES,
  latestUpdateRef,
  formatBytesLabel,
  isAndroidAppEnv,
  openExternalUrl,
  checkLatestRelease,
  checkWebAppUpdate,
  applyWebAppRefresh,
  downloadAndInstallApk,
} from "../../composables/updater.js";

const store = useScheduleStore();
const { settings } = store;

const isAndroid = isAndroidAppEnv();
const checkingUpdate = ref(false);
const updateInfo = latestUpdateRef;
const updateSheetOpen = ref(false);
const updateSheetVisible = ref(false);
const downloadingApk = ref(false);
const downloadPct = ref(0);
const changelogOpen = ref(false);
const changelogVisible = ref(false);

let changelogTimer = null;
let updateSheetTimer = null;

onUnmounted(() => {
  if (changelogTimer) clearTimeout(changelogTimer);
  if (updateSheetTimer) clearTimeout(updateSheetTimer);
});

const updateStatusText = computed(() => {
  if (!updateInfo.value) return isAndroid ? "点击检查" : "网页版自动更新";
  if (updateInfo.value.hasUpdate) return `新版本 v${updateInfo.value.latestVersion}`;
  return "已是最新";
});

function openChangelogSheet() {
  if (changelogTimer) { clearTimeout(changelogTimer); changelogTimer = null; }
  changelogOpen.value = true;
  changelogVisible.value = false;
  changelogTimer = setTimeout(() => { changelogVisible.value = true; changelogTimer = null; }, 20);
}

function closeChangelogSheet() {
  if (!changelogOpen.value) return;
  if (changelogTimer) { clearTimeout(changelogTimer); changelogTimer = null; }
  changelogVisible.value = false;
  changelogTimer = setTimeout(() => { changelogOpen.value = false; changelogTimer = null; }, 200);
}

function openUpdateSheet() {
  if (updateSheetTimer) { clearTimeout(updateSheetTimer); updateSheetTimer = null; }
  updateSheetOpen.value = true;
  updateSheetVisible.value = false;
  updateSheetTimer = setTimeout(() => { updateSheetVisible.value = true; updateSheetTimer = null; }, 20);
}

function closeUpdateSheet() {
  if (!updateSheetOpen.value) return;
  if (updateSheetTimer) { clearTimeout(updateSheetTimer); updateSheetTimer = null; }
  updateSheetVisible.value = false;
  updateSheetTimer = setTimeout(() => { updateSheetOpen.value = false; updateSheetTimer = null; }, 200);
}

async function refreshWebAppUpdate() {
  closeUpdateSheet();
  await applyWebAppRefresh();
}

async function handleCheckUpdate() {
  if (checkingUpdate.value) return;
  checkingUpdate.value = true;
  try {
    // 网页 / iPhone PWA 端：只走 Service Worker 与缓存刷新通道，绝不引导下载 Android APK
    if (!isAndroid && typeof window !== "undefined") {
      const swState = await checkWebAppUpdate();
      if (swState.ready) {
        checkingUpdate.value = false;
        uni.showModal({
          title: "发现新版本",
          content: "新版网页应用已在后台就绪，立即刷新即可生效（保留本地课表）。",
          confirmText: "立即刷新",
          success: (res) => { if (res.confirm) applyWebAppRefresh(); },
        });
        return;
      }
      const info = await checkLatestRelease(APP_VERSION);
      updateInfo.value = info;
      if (info.hasUpdate) {
        openUpdateSheet();
      } else {
        uni.showToast({ title: `当前已是最新网页版 ${APP_VERSION}`, icon: "none" });
      }
      return;
    }

    const info = await checkLatestRelease(APP_VERSION);
    updateInfo.value = info;
    if (info.hasUpdate) {
      openUpdateSheet();
    } else if (!info.hasRelease) {
      uni.showToast({ title: `当前 ${APP_VERSION}（暂未发布新包）`, icon: "none" });
    } else {
      uni.showToast({ title: `当前已是最新版本 ${APP_VERSION}`, icon: "none" });
    }
  } catch (e) {
    uni.showToast({ title: String(e.message || e).slice(0, 40), icon: "none" });
  } finally {
    checkingUpdate.value = false;
  }
}

async function startApkUpdate() {
  if (downloadingApk.value || !updateInfo.value?.apkUrl) return;
  downloadingApk.value = true;
  downloadPct.value = 0;
  try {
    await downloadAndInstallApk(updateInfo.value.apkUrl, (pct) => { downloadPct.value = pct; });
  } catch (e) {
    const fallback = updateInfo.value.githubUrl || updateInfo.value.releasesUrl || updateInfo.value.apkUrl;
    uni.showModal({
      title: "应用内下载受阻",
      content: `${String(e.message || e).slice(0, 140)}。是否到 GitHub 下载安装包？`,
      confirmText: "浏览器下载",
      success: (res) => { if (res.confirm && fallback) openExternalUrl(fallback); },
    });
  } finally {
    downloadingApk.value = false;
  }
}

defineExpose({
  openUpdateSheet,
  handleBack() {
    if (updateSheetOpen.value) { closeUpdateSheet(); return true; }
    if (changelogOpen.value) { closeChangelogSheet(); return true; }
    return false;
  },
});
</script>

<style>
.ab-hero {
  padding: 28rpx 0 42rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.ab-badge {
  width: 140rpx;
  height: 140rpx;
  border-radius: 38rpx;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  border: 1rpx solid var(--kb-glass-border);
  box-shadow: var(--kb-glass-rim);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 26rpx;
}
.ab-mark-lg {
  width: 92rpx;
  height: 92rpx;
}
.ab-title-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.ab-name {
  font-size: 46rpx;
  font-weight: 600;
  color: var(--kb-text-main);
  letter-spacing: 1rpx;
}
.ab-ver-pill {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  border: 1rpx solid var(--kb-border);
  padding: 4rpx 16rpx;
  border-radius: 99rpx;
}
.ab-slogan {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--kb-text-muted);
  letter-spacing: 1.5rpx;
}
.ab-legal {
  margin-top: 56rpx;
  padding-bottom: 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.ab-legal-line {
  font-size: 21.5rpx;
  color: var(--kb-text-muted);
  opacity: 0.78;
}
.ab-sheet {
  padding-bottom: calc(36rpx + env(safe-area-inset-bottom, 0px));
}
.ab-log-scroll {
  max-height: 62vh;
  margin-top: 12rpx;
}
.ab-log-block {
  padding: 10rpx 0 24rpx;
}
.ab-log-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 14rpx;
  border-bottom: 1rpx solid var(--kb-border);
  margin-bottom: 16rpx;
}
.ab-log-ver {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--kb-text-main);
}
.ab-log-date {
  font-size: 22rpx;
  color: var(--kb-text-muted);
}
.ab-log-item {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  margin-bottom: 14rpx;
}
.ab-log-tag {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  padding: 3rpx 12rpx;
  border-radius: 8rpx;
  margin-top: 4rpx;
}
.ab-log-txt {
  flex: 1;
  font-size: 25rpx;
  color: var(--kb-text-sub);
  line-height: 1.55;
}
.ab-upd-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin: 14rpx 0 20rpx;
}
.ab-upd-pill {
  font-size: 22rpx;
  color: var(--kb-text-sub);
  background: var(--kb-bg-subtle);
  padding: 5rpx 14rpx;
  border-radius: 99rpx;
}
.ab-upd-pill.acc {
  color: var(--kb-accent);
  font-weight: 600;
}
.ab-upd-arrow {
  font-size: 22rpx;
  color: var(--kb-text-muted);
}
.ab-upd-dim {
  font-size: 22rpx;
  color: var(--kb-text-muted);
  margin-left: 4rpx;
}
.ab-upd-notes {
  max-height: 36vh;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  background: var(--kb-bg-subtle);
  margin-bottom: 24rpx;
}
.ab-upd-text {
  font-size: 24.5rpx;
  color: var(--kb-text-main);
  line-height: 1.6;
  white-space: pre-wrap;
}
.ab-upd-prog {
  margin-bottom: 16rpx;
  text-align: center;
}
.ab-upd-prog-txt {
  font-size: 23rpx;
  color: var(--kb-accent);
}
.ab-upd-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
}
.ab-upd-alt {
  font-size: 23rpx;
  color: var(--kb-text-muted);
  padding: 8rpx 16rpx;
}
</style>
