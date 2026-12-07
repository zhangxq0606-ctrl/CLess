<template>
  <scroll-view class="sub-scroll" scroll-y>
    <view class="sub-body">
      <text class="sv-sec-lbl first">切换方式</text>
      <view class="mode-seg">
        <view
          v-for="m in MODE_OPTIONS"
          :key="m.id"
          class="sv-seg-pill"
          :class="{ active: settings.themeMode === m.id }"
          @click="store.updateSettings({ themeMode: m.id })"
        >
          <text>{{ m.name }}</text>
        </view>
      </view>

      <text class="sv-sec-lbl">浅色皮肤（{{ settings.themeMode === 'dark' ? '浅色时段启用' : '当前槽位' }}）</text>
      <view class="skin-grid">
        <view
          v-for="t in LIGHT_THEMES"
          :key="t.id"
          class="skin-card"
          :class="{ active: settings.lightTheme === t.id }"
          :style="{ background: t.preview || t.swatch, borderColor: settings.lightTheme === t.id ? t.accent : t.accent + '38', color: t.fg, boxShadow: settings.lightTheme === t.id ? '0 0 0 3rpx ' + t.accent + '34' : 'none' }"
          @click="pickLightTheme(t.id)"
        >
          <view class="skin-dot" :style="{ background: t.accent }"></view>
          <view class="skin-text">
            <text class="skin-name">{{ t.name }}</text>
            <text v-if="t.tag" class="skin-tag">{{ t.tag }}</text>
          </view>
          <view v-if="settings.lightTheme === t.id" class="skin-check" :style="{ background: t.accent, borderColor: t.swatch }">
            <text class="skin-check-mark">✓</text>
          </view>
        </view>
      </view>

      <text class="sv-sec-lbl">深色皮肤（{{ settings.themeMode === 'light' ? '深色时段启用' : '当前槽位' }}）</text>
      <view class="skin-grid">
        <view
          v-for="t in DARK_THEMES"
          :key="t.id"
          class="skin-card"
          :class="{ active: settings.darkTheme === t.id }"
          :style="{ background: t.preview || t.swatch, borderColor: settings.darkTheme === t.id ? t.accent : t.accent + '38', color: t.fg, boxShadow: settings.darkTheme === t.id ? '0 0 0 3rpx ' + t.accent + '34' : 'none' }"
          @click="pickDarkTheme(t.id)"
        >
          <view class="skin-dot" :style="{ background: t.accent }"></view>
          <view class="skin-text">
            <text class="skin-name">{{ t.name }}</text>
            <text v-if="t.tag" class="skin-tag">{{ t.tag }}</text>
          </view>
          <view v-if="settings.darkTheme === t.id" class="skin-check" :style="{ background: t.accent, borderColor: t.swatch }">
            <text class="skin-check-mark" style="color: #0c121a">✓</text>
          </view>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { useScheduleStore } from "../../composables/timetable.js";
import { LIGHT_THEMES, DARK_THEMES } from "../../core/schedule.js";

const MODE_OPTIONS = [
  { id: "system", name: "跟随系统" },
  { id: "light", name: "始终浅色" },
  { id: "dark", name: "始终深色" },
];

const store = useScheduleStore();
const { settings, activeTheme } = store;

function pickLightTheme(id) {
  store.updateSettings({ lightTheme: id });
  if (activeTheme.value.isDark) {
    uni.showToast({ title: "已保存，浅色时段自动启用", icon: "none" });
  }
}

function pickDarkTheme(id) {
  store.updateSettings({ darkTheme: id });
  if (!activeTheme.value.isDark) {
    uni.showToast({ title: "已保存，深色时段自动启用", icon: "none" });
  }
}
</script>

<style>
.mode-seg {
  display: flex;
  background: var(--kb-bg-input);
  border-radius: 16rpx;
  padding: 6rpx;
  gap: 6rpx;
  margin-top: 6rpx;
}
.sv-seg-pill {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  border-radius: 12rpx;
  font-size: 25rpx;
  color: var(--kb-text-sub);
  font-weight: 500;
}
.sv-seg-pill.active {
  background: var(--kb-bg-surface);
  color: var(--kb-text-main);
  font-weight: 600;
  box-shadow: var(--kb-shadow);
}
.skin-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 8rpx;
}
.skin-card {
  width: calc(50% - 8rpx);
  border-radius: 20rpx;
  border-width: 2.5rpx;
  border-style: solid;
  padding: 20rpx 18rpx;
  display: flex;
  align-items: center;
  gap: 14rpx;
  position: relative;
  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
}
.skin-card:active {
  transform: scale(0.97);
}
.skin-dot {
  width: 22rpx;
  height: 22rpx;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 10rpx rgba(0, 0, 0, 0.12);
}
.skin-text {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}
.skin-name { font-size: 26rpx; font-weight: 600; line-height: 1.2; }
.skin-tag { font-size: 20rpx; opacity: 0.62; line-height: 1.1; }
/* 选中墨垫徽标：accent 实心底 + 白勾 + 与卡底同色的分离环，浅深卡都清晰 */
.skin-check {
  position: absolute;
  right: 10rpx;
  top: 10rpx;
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 3rpx solid;
  display: flex;
  align-items: center;
  justify-content: center;
}
.skin-check-mark {
  font-size: 22rpx;
  font-weight: 700;
  color: #ffffff;
  line-height: 1;
}
</style>
