<template>
  <view class="editor-page">
    <view class="ed-topbar">
      <view class="ed-left" @click="onBackClick">
        <text class="ed-back-ico">‹</text>
        <text class="ed-title">{{ editId ? "编辑课程" : "添加课程" }}</text>
      </view>
      <text class="ed-save" @click="saveAll">保存</text>
    </view>

    <scroll-view class="ed-scroll" scroll-y>
      <view class="ed-body">
        <!-- 核心：课程名称 + 上课地点（无框直接落背景） -->
        <view class="line-row name-row">
          <view class="ce-ico-box acc">
            <view class="kb-ico kb-ico-book"></view>
          </view>
          <input
            class="ce-line-inp"
            :value="courseName"
            @input="courseName = $event.detail.value"
            placeholder="课程名称"
            confirm-type="next"
          />
        </view>

        <!-- 已有课程点选快捷入口已按船长要求移除：课程名一律手填 -->

        <view class="line-row">
          <view class="ce-ico-box acc">
            <view class="kb-ico kb-ico-pin"></view>
          </view>
          <input
            class="ce-line-inp"
            :value="location"
            @input="location = $event.detail.value"
            placeholder="上课地点"
            confirm-type="done"
          />
        </view>

        <!-- 时间段（支持多时段拆分不同周次与时间） -->
        <view class="sec-split">
          <view class="sec-head">
            <text class="ce-sec-lbl">时间段</text>
            <text class="sec-add" @click="addTimeSlot">+ 添加时段</text>
          </view>

          <view v-for="(slot, idx) in slots" :key="slot.uid" class="slot-group" :class="{ multi: slots.length > 1 }">
            <view v-if="slots.length > 1" class="slot-subhead">
              <text class="slot-idx-txt">时段 {{ idx + 1 }}</text>
              <text class="slot-del" @click="removeSlot(idx)">删除</text>
            </view>

            <view class="line-row ce-tap-row" @click="openWeekModal(idx)">
              <view class="ce-ico-box">
                <view class="kb-ico kb-ico-cal"></view>
              </view>
              <text class="row-val-main">{{ formatWeeksText(slot.weekNums) || "选择周数" }}</text>
              <text class="row-chevron">›</text>
            </view>

            <view class="line-row ce-tap-row" @click="openTimeModal(idx)">
              <view class="ce-ico-box">
                <view class="kb-ico kb-ico-clock"></view>
              </view>
              <text class="row-val-main">{{ WEEK_NAMES[slot.weekday - 1] }} · 第{{ slot.startSection }}-{{ slot.endSection }}节</text>
              <text class="row-right">{{ sectionTimeText(settings, slot.startSection, slot.endSection) }} ›</text>
            </view>
          </view>
        </view>

        <!-- 选填区默认折叠；折叠行伪行化：与其他行同语言，色点复用配色预览 -->
        <view class="sec-split opt-wrap">
          <view class="line-row ce-tap-row fold-row" @click="optOpen = !optOpen">
            <view class="ce-ico-box">
              <view class="color-dot-lead" :class="'c-' + previewColorIndex"></view>
            </view>
            <text class="fold-title">配色 · 授课老师 · 备注</text>
            <text class="fold-optional">选填</text>
            <text class="fold-state">{{ optOpen ? "收起" : "展开" }}</text>
            <text class="row-chevron">{{ optOpen ? "▴" : "›" }}</text>
          </view>

          <view v-if="optOpen" class="opt-body">
            <view class="line-row ce-tap-row" @click="colorModalOpen = true">
              <view class="ce-ico-box">
                <view class="color-dot-lead" :class="'c-' + previewColorIndex"></view>
              </view>
              <text class="row-val-sub">卡片配色</text>
              <text class="row-right">{{ customColorIndex === null ? "自动避重" : "已自选" }} ›</text>
            </view>
            <view class="line-row">
              <view class="ce-ico-box"><view class="kb-ico kb-ico-user"></view></view>
              <input class="ce-line-inp" :value="teacher" @input="teacher = $event.detail.value" placeholder="授课老师（选填）" />
            </view>
            <view class="line-row">
              <view class="ce-ico-box"><view class="kb-ico kb-ico-note"></view></view>
              <input class="ce-line-inp" :value="note" @input="note = $event.detail.value" placeholder="备注（选填）" />
            </view>
          </view>
        </view>

        <view v-if="editId" class="ed-del-zone">
          <button class="ed-del-btn" @click="confirmDeleteCourse">删除该课程</button>
        </view>
      </view>
    </scroll-view>

    <!-- 居中周数滚轮弹窗（三列滚轮 + 仅遇断开周点 + 加一段） -->
    <view v-if="weekModalIdx !== null" class="pop-mask" @click="weekModalIdx = null">
      <view class="pop-dialog" :class="{ dark: activeTheme.isDark }" @click.stop>
        <view class="pop-head">
          <text class="pop-title">{{ weekPreviewLabel }}</text>
          <text class="pop-act-sm" @click="commitCurrentSegment">+ 加一段</text>
        </view>

        <view v-if="weekSegments.length > 0" class="seg-chips">
          <view
            v-for="(seg, sIdx) in weekSegments"
            :key="sIdx"
            class="seg-pill"
            @click="removeWeekSegment(sIdx)"
          >
            <text>{{ formatWeeksText(seg) }} ×</text>
          </view>
        </view>

        <picker-view
          class="wheel-picker"
          :value="weekWheelVal"
          @change="onWeekWheelChange"
          :indicator-style="pickerIndicatorStyle"
          :mask-style="pickerMaskStyle"
        >
          <picker-view-column>
            <view v-for="w in settings.totalWeeks" :key="'ws-' + w" class="wheel-item">第 {{ w }} 周</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="w in settings.totalWeeks" :key="'we-' + w" class="wheel-item">至 {{ w }} 周</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="m in STEP_MODES" :key="m" class="wheel-item">{{ m }}</view>
          </picker-view-column>
        </picker-view>

        <view class="pop-foot">
          <text class="pop-btn" @click="weekModalIdx = null">取消</text>
          <text class="pop-btn ok" @click="confirmWeekModal">确定</text>
        </view>
      </view>
    </view>

    <!-- 居中上课时间三列滚轮弹窗 -->
    <view v-if="timeModalIdx !== null" class="pop-mask" @click="timeModalIdx = null">
      <view class="pop-dialog" :class="{ dark: activeTheme.isDark }" @click.stop>
        <view class="pop-head">
          <text class="pop-title">选择上课时间</text>
          <text class="pop-sub-txt">{{ sectionTimeText(settings, timeWheelVal[1] + 1, timeWheelVal[2] + 1) }}</text>
        </view>

        <picker-view
          class="wheel-picker"
          :value="timeWheelVal"
          @change="onTimeWheelChange"
          :indicator-style="pickerIndicatorStyle"
          :mask-style="pickerMaskStyle"
        >
          <picker-view-column>
            <view v-for="wd in WEEK_NAMES" :key="wd" class="wheel-item">{{ wd }}</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="sec in maxSecOption" :key="'ts-' + sec" class="wheel-item">第 {{ sec }} 节</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="sec in maxSecOption" :key="'te-' + sec" class="wheel-item">至第 {{ sec }} 节</view>
          </picker-view-column>
        </picker-view>

        <view class="pop-foot">
          <text class="pop-btn" @click="timeModalIdx = null">取消</text>
          <text class="pop-btn ok" @click="confirmTimeModal">确定</text>
        </view>
      </view>
    </view>

    <!-- 居中 12 色选择弹窗 -->
    <view v-if="colorModalOpen" class="pop-mask" @click="colorModalOpen = false">
      <view class="pop-dialog" :class="{ dark: activeTheme.isDark }" @click.stop>
        <view class="pop-head">
          <text class="pop-title">选择卡片配色</text>
          <text class="pop-act-sm" @click="pickCustomColor(null)">恢复自动</text>
        </view>

        <view class="color-grid">
          <view
            v-for="idx in COURSE_PALETTE_SIZE"
            :key="idx"
            class="color-swatch"
            :class="['c-' + (idx - 1), { selected: previewColorIndex === idx - 1 }]"
            @click="pickCustomColor(idx - 1)"
          >
            <text v-if="previewColorIndex === idx - 1">✓</text>
          </view>
        </view>

        <view class="pop-foot">
          <text class="pop-btn ok" @click="colorModalOpen = false">完成</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from "vue";
import { useScheduleStore, WEEK_NAMES } from "../composables/timetable.js";
import {
  COURSE_PALETTE_SIZE,
  pickCourseColorIndex,
  sectionTimeText,
  formatWeeksText,
  weeksArrayFromBitmap,
  makeWeeksClamped,
} from "../core/schedule.js";

const STEP_MODES = ["全周", "单周", "双周"];

const props = defineProps({
  initialDraft: { type: Object, default: () => ({}) },
});
const emit = defineEmits(["back", "saved", "deleted"]);

const store = useScheduleStore();
const { settings, bases, activeTheme } = store;

const pickerMaskStyle = computed(() => activeTheme.value.isDark
  ? "background-image: linear-gradient(180deg, rgba(21,27,43,0.92), rgba(21,27,43,0.18)), linear-gradient(0deg, rgba(21,27,43,0.92), rgba(21,27,43,0.18));"
  : "background-image: linear-gradient(180deg, rgba(255,255,255,0.94), rgba(255,255,255,0.22)), linear-gradient(0deg, rgba(255,255,255,0.94), rgba(255,255,255,0.22));"
);
const pickerIndicatorStyle = computed(() => activeTheme.value.isDark
  ? "height: 44px; border-top: 1px solid rgba(255,255,255,0.14); border-bottom: 1px solid rgba(255,255,255,0.14);"
  : "height: 44px; border-top: 1px solid rgba(31,36,33,0.1); border-bottom: 1px solid rgba(31,36,33,0.1);"
);

const editId = ref(props.initialDraft?.id || null);
const source = ref(props.initialDraft?.source || "manual");
const courseName = ref(props.initialDraft?.course || "");
const location = ref(props.initialDraft?.location || "");
const teacher = ref(props.initialDraft?.teacher || "");
const note = ref(props.initialDraft?.note || "");
const customColorIndex = ref(
  Number.isInteger(props.initialDraft?.colorIndex) ? props.initialDraft.colorIndex : null
);
const optOpen = ref(false);

const allWeekNums = (total) => Array.from({ length: total }, (_, i) => i + 1);

function initSlots() {
  const total = settings.value.totalWeeks;
  const d = props.initialDraft || {};
  const weeksRaw = d.weeks ? weeksArrayFromBitmap(d.weeks) : allWeekNums(total);
  return [{
    uid: 1,
    weekday: d.weekday || 1,
    startSection: d.startSection || 1,
    endSection: d.endSection || Math.min(2, settings.value.sectionsCount),
    weekNums: weeksRaw.length ? weeksRaw : allWeekNums(total),
  }];
}

let slotSeed = 2;
const slots = ref(initSlots());

const maxSecOption = computed(() => Math.max(settings.value.sectionsCount, 12));

const previewColorIndex = computed(() => {
  if (Number.isInteger(customColorIndex.value)) return customColorIndex.value;
  return pickCourseColorIndex(courseName.value || "新课程", bases.value);
});

function addTimeSlot() {
  const last = slots.value[slots.value.length - 1];
  const nextWd = last ? ((last.weekday % 7) + 1) : 1;
  slots.value.push({
    uid: slotSeed++,
    weekday: nextWd,
    startSection: last?.startSection || 1,
    endSection: last?.endSection || 2,
    weekNums: last ? [...last.weekNums] : allWeekNums(settings.value.totalWeeks),
  });
}

function removeSlot(idx) {
  if (slots.value.length <= 1) return;
  slots.value.splice(idx, 1);
}

// ---------- 周数三列分段滚轮 ----------
const weekModalIdx = ref(null);
const weekSegments = ref([]);
const weekWheelVal = ref([0, 0, 0]);

function buildRangeFromWheel(val) {
  const s = (val[0] || 0) + 1;
  const e = Math.max(s, (val[1] || 0) + 1);
  const stepMode = val[2] || 0;
  const arr = [];
  for (let w = s; w <= e; w++) {
    if (stepMode === 1 && w % 2 === 0) continue;
    if (stepMode === 2 && w % 2 === 1) continue;
    arr.push(w);
  }
  return arr;
}

function splitWeeksToInitialSegments(nums) {
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  if (sorted.length === 0) return { segments: [], wheel: [0, settings.value.totalWeeks - 1, 0] };
  const odd = sorted.length > 1 && sorted.every(n => n % 2 === 1);
  const even = sorted.length > 1 && sorted.every(n => n % 2 === 0);
  if ((odd || even) && sorted.every((n, i) => i === 0 || n - sorted[i - 1] === 2)) {
    return {
      segments: [],
      wheel: [sorted[0] - 1, sorted[sorted.length - 1] - 1, odd ? 1 : 2],
    };
  }
  const runs = [];
  let s0 = sorted[0], prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) { prev = sorted[i]; continue; }
    runs.push([s0, prev]);
    s0 = prev = sorted[i];
  }
  runs.push([s0, prev]);
  const lastRun = runs.pop();
  const segments = runs.map(([a, b]) => {
    const seg = [];
    for (let w = a; w <= b; w++) seg.push(w);
    return seg;
  });
  return { segments, wheel: [lastRun[0] - 1, lastRun[1] - 1, 0] };
}

function openWeekModal(idx) {
  const slot = slots.value[idx];
  const init = splitWeeksToInitialSegments(slot.weekNums);
  weekSegments.value = init.segments;
  weekWheelVal.value = init.wheel;
  weekModalIdx.value = idx;
}

function onWeekWheelChange(e) {
  const raw = e.detail.value || [0, 0, 0];
  const s = raw[0] || 0;
  const end = Math.max(s, raw[1] || 0);
  weekWheelVal.value = [s, end, raw[2] || 0];
}

function mergedModalWeeks() {
  const set = new Set();
  for (const seg of weekSegments.value) {
    for (const w of seg) set.add(w);
  }
  for (const w of buildRangeFromWheel(weekWheelVal.value)) set.add(w);
  return [...set].sort((a, b) => a - b);
}

const weekPreviewLabel = computed(() => {
  const text = formatWeeksText(mergedModalWeeks());
  return text ? `已选 ${text}` : "选择周数";
});

function commitCurrentSegment() {
  const seg = buildRangeFromWheel(weekWheelVal.value);
  if (seg.length === 0) {
    uni.showToast({ title: "当前区间内无符合单双条件的周", icon: "none" });
    return;
  }
  weekSegments.value.push(seg);
  const nextStart = Math.min(seg[seg.length - 1] + 1, settings.value.totalWeeks - 1);
  weekWheelVal.value = [nextStart, settings.value.totalWeeks - 1, 0];
}

function removeWeekSegment(sIdx) {
  weekSegments.value.splice(sIdx, 1);
}

function confirmWeekModal() {
  const nums = mergedModalWeeks();
  if (nums.length === 0) {
    uni.showToast({ title: "请至少保留 1 周", icon: "none" });
    return;
  }
  if (weekModalIdx.value !== null && slots.value[weekModalIdx.value]) {
    slots.value[weekModalIdx.value].weekNums = nums;
  }
  weekModalIdx.value = null;
}

// ---------- 上课时间三列滚轮 ----------
const timeModalIdx = ref(null);
const timeWheelVal = ref([0, 0, 1]);

function openTimeModal(idx) {
  const s = slots.value[idx];
  timeWheelVal.value = [
    Math.max(0, (s.weekday || 1) - 1),
    Math.max(0, (s.startSection || 1) - 1),
    Math.max(0, (s.endSection || 1) - 1),
  ];
  timeModalIdx.value = idx;
}

function onTimeWheelChange(e) {
  const raw = e.detail.value || [0, 0, 0];
  const wd = raw[0] || 0;
  const s1 = raw[1] || 0;
  const s2 = Math.max(s1, raw[2] || 0);
  timeWheelVal.value = [wd, s1, s2];
}

function confirmTimeModal() {
  if (timeModalIdx.value !== null && slots.value[timeModalIdx.value]) {
    const slot = slots.value[timeModalIdx.value];
    slot.weekday = timeWheelVal.value[0] + 1;
    slot.startSection = timeWheelVal.value[1] + 1;
    slot.endSection = timeWheelVal.value[2] + 1;
  }
  timeModalIdx.value = null;
}

// ---------- 12 色自选 ----------
const colorModalOpen = ref(false);
function pickCustomColor(idxOrNull) {
  customColorIndex.value = idxOrNull;
  if (idxOrNull === null) colorModalOpen.value = false;
}

// ---------- 保存与返回拦截 ----------
function saveAll() {
  if (!courseName.value.trim()) {
    uni.showToast({ title: "请填写课程名称", icon: "none" });
    return;
  }
  const total = settings.value.totalWeeks;
  const builtSlots = slots.value.map(s => ({
    weekday: s.weekday,
    startSection: s.startSection,
    endSection: s.endSection,
    weeks: makeWeeksClamped(total, s.weekNums),
  }));
  store.saveCourseSlots({
    editId: editId.value,
    course: courseName.value,
    location: location.value,
    teacher: teacher.value,
    note: note.value,
    colorIndex: customColorIndex.value,
    source: source.value,
    slots: builtSlots,
  });
  store.updateSettings({ hasCompletedOnboarding: true });
  emit("saved", editId.value ? "课程已更新 ✓" : "课程已保存 ✓");
}

function onBackClick() {
  emit("back");
}

function confirmDeleteCourse() {
  if (!editId.value) return;
  const title = courseName.value.trim() || "该课程";
  uni.showModal({
    title: "删除课程",
    content: `确定从全学期课表删除「${title}」？`,
    success: (res) => {
      if (!res.confirm) return;
      store.deleteBaseCourse(editId.value);
      emit("deleted");
    },
  });
}

defineExpose({
  handleBack() {
    if (colorModalOpen.value) { colorModalOpen.value = false; return true; }
    if (timeModalIdx.value !== null) { timeModalIdx.value = null; return true; }
    if (weekModalIdx.value !== null) { weekModalIdx.value = null; return true; }
    return false;
  },
});
</script>

<style>
.editor-page {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding-top: max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px));
}
.ed-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 28rpx 22rpx;
}
.ed-left {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 28rpx 12rpx 4rpx;
}
.ed-back-ico {
  font-size: 58rpx;
  line-height: 1;
  color: var(--kb-text-main);
  padding-right: 12rpx;
  margin-top: -6rpx;
}
.ed-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--kb-text-main);
}
.ed-save {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--kb-accent);
  padding: 8rpx 6rpx;
}

.ed-scroll { flex: 1; height: 0; min-height: 0; }
.ed-body { padding: 22rpx 34rpx 96rpx; display: flex; flex-direction: column; }

.line-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 26rpx 0;
}
.name-row { padding-top: 16rpx; }
.ce-tap-row:active { opacity: 0.65; }

.ce-ico-box {
  width: 38rpx;
  height: 38rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--kb-text-muted);
}
.ce-ico-box.acc {
  color: var(--kb-accent);
}

.ce-line-inp {
  flex: 1;
  font-size: 28rpx;
  height: 56rpx;
  line-height: 56rpx;
  color: var(--kb-text-main);
  padding: 0;
}

.sec-split {
  border-top: 1rpx solid var(--kb-border);
  margin-top: 12rpx;
  padding-top: 24rpx;
}
.sec-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6rpx;
}
.ce-sec-lbl { font-size: 23rpx; color: var(--kb-text-muted); font-weight: 500; }
.sec-add { font-size: 24rpx; color: var(--kb-accent); font-weight: 600; padding: 4rpx 0; }

.slot-group.multi {
  padding-bottom: 10rpx;
  margin-bottom: 10rpx;
  border-bottom: 1rpx dashed var(--kb-border);
}
.slot-group.multi:last-child { border-bottom: none; margin-bottom: 0; }
.slot-subhead {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8rpx;
}
.slot-idx-txt { font-size: 22rpx; color: var(--kb-accent); font-weight: 600; }
.slot-del { font-size: 22rpx; color: var(--kb-danger); padding: 4rpx 8rpx; }

.row-val-main { flex: 1; font-size: 28rpx; color: var(--kb-text-main); }
.row-val-sub { flex: 1; font-size: 27rpx; color: var(--kb-text-sub); }
.row-right { font-size: 23rpx; color: var(--kb-text-muted); }
.row-chevron { font-size: 28rpx; color: var(--kb-text-muted); }

.opt-wrap { margin-top: 18rpx; padding-top: 8rpx; }
/* 折叠行伪行化：与其他行同语言（图标位 + 主文字 + 箭头） */
.fold-row { min-height: 56rpx; }
.fold-title { flex: 1; font-size: 28rpx; color: var(--kb-text-main); }
.fold-optional {
  font-size: 21rpx;
  color: var(--kb-text-muted);
  border: 1rpx solid var(--kb-border);
  border-radius: 99rpx;
  padding: 2rpx 14rpx;
  margin-right: 16rpx;
}
.fold-state { font-size: 24rpx; color: var(--kb-text-sub); margin-right: 8rpx; }
.opt-body { display: flex; flex-direction: column; }

.color-dot-lead {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  flex-shrink: 0;
  border: 2rpx solid var(--kb-border);
}

@keyframes kbPopFade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes kbPopZoom {
  from { opacity: 0; transform: scale(0.95) translateY(12rpx); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

/* 居中弹窗 */
.pop-mask {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(10, 15, 28, 0.52);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  animation: kbPopFade 0.18s ease forwards;
}
.pop-dialog {
  width: 100%;
  background: var(--kb-bg-surface);
  border-radius: 32rpx;
  padding: 30rpx 28rpx 18rpx;
  box-shadow: var(--kb-shadow);
  border: 1rpx solid var(--kb-border);
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  animation: kbPopZoom 0.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.pop-dialog.dark {
  background: #151c2e;
}
.pop-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
}
.pop-title { font-size: 29rpx; font-weight: 600; color: var(--kb-text-main); flex: 1; }
.pop-act-sm { font-size: 25rpx; font-weight: 600; color: var(--kb-accent); flex-shrink: 0; padding: 4rpx 8rpx; }
.pop-sub-txt { font-size: 24rpx; color: var(--kb-accent); font-weight: 600; flex-shrink: 0; }

.seg-chips { display: flex; flex-wrap: wrap; gap: 10rpx; }
.seg-pill {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  padding: 6rpx 18rpx;
  border-radius: 99rpx;
}

.wheel-picker { width: 100%; height: 420rpx; }
.wheel-item {
  line-height: 44px;
  text-align: center;
  font-size: 30rpx;
  color: var(--kb-text-main);
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  row-gap: 24rpx;
  column-gap: 16rpx;
  justify-items: center;
  padding: 14rpx 6rpx;
}
.color-swatch {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 700;
  border: 3rpx solid transparent;
}
.color-swatch.selected {
  border-color: var(--kb-text-main);
  transform: scale(1.08);
}

.pop-foot {
  display: flex;
  border-top: 1rpx solid var(--kb-border);
  padding-top: 16rpx;
}
.pop-btn {
  flex: 1;
  text-align: center;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--kb-text-sub);
  padding: 12rpx 0;
}
.pop-btn.ok { color: var(--kb-accent); }

.ed-del-zone {
  margin-top: 44rpx;
}
.ed-del-btn {
  width: 100%;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 20rpx;
  background: var(--kb-danger-bg);
  color: var(--kb-danger);
  font-size: 28rpx;
  font-weight: 600;
  margin: 0;
}
</style>
