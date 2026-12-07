<template>
  <scroll-view class="sub-scroll" scroll-y>
    <view class="sub-body cm-body">
      <!-- 极轻下划线双 Tab -->
      <view class="cm-tabs">
        <view class="cm-tab" :class="{ active: courseTab === 'courses' }" @click="switchCourseTab('courses')">
          <text class="cm-tab-lbl">课程</text>
          <text class="cm-tab-num kb-serif">{{ courseGroupsAll.length }}</text>
          <view v-if="courseTab === 'courses'" class="cm-tab-bar"></view>
        </view>
        <view class="cm-tab" :class="{ active: courseTab === 'adjustments' }" @click="switchCourseTab('adjustments')">
          <text class="cm-tab-lbl">调课</text>
          <text class="cm-tab-num kb-serif">{{ activeAdjustments.length }}</text>
          <view v-if="courseTab === 'adjustments'" class="cm-tab-bar"></view>
        </view>
      </view>

      <template v-if="courseTab === 'courses'">
        <!-- 按需展开的轻搜索条 -->
        <view v-if="searchOpen" class="cm-search-bar">
          <input
            class="cm-search-inp"
            :focus="searchOpen"
            :value="courseQuery"
            @input="courseQuery = $event.detail.value"
            placeholder="搜索课程名或教室"
          />
          <text class="cm-search-cancel" @click="closeSearch">取消</text>
        </view>

        <view v-if="filteredCourseGroups.length === 0" class="cm-empty">
          <text class="cm-empty-txt">{{ courseQuery.trim() ? "没有匹配的课程" : "还没有添加课程" }}</text>
        </view>

        <view v-for="(g, idx) in filteredCourseGroups" :key="g.key" class="cm-group" :class="{ nb: idx === filteredCourseGroups.length - 1 }">
          <view class="cm-row" @click="toggleCourseGroup(g.key)">
            <view class="cm-bar" :style="{ background: 'var(--kb-c' + g.colorIndex + '-bd)' }"></view>
            <view class="cm-info">
              <view class="cm-title-line">
                <text class="cm-name">{{ g.course }}</text>
                <text v-if="g.hasManual" class="cm-tag">自建</text>
              </view>
              <text class="cm-meta">{{ g.summary }}</text>
            </view>
            <text class="cm-chev" :class="{ open: expandedCourseKey === g.key }">›</text>
          </view>

          <!-- 展开区：单节列表与删除动作 -->
          <view v-if="expandedCourseKey === g.key" class="cm-expand">
            <view v-for="(b, si) in g.items" :key="b.id" class="cm-slot-row" :class="{ nb: si === g.items.length - 1 }">
              <view class="cm-slot-info">
                <text class="cm-slot-time">{{ WEEK_NAMES[b.weekday - 1] }} 第{{ b.startSection }}-{{ b.endSection }}节 · {{ formatWeeksText(b.weeks) }}</text>
                <text v-if="b.location || b.teacher" class="cm-slot-loc">
                  {{ [b.location, b.teacher].filter(Boolean).join(" · ") }}
                </text>
              </view>
              <text v-if="g.items.length > 1" class="cm-slot-del" @click.stop="confirmDeleteBase(b)">删此节</text>
            </view>
            <view class="cm-expand-foot">
              <text class="cm-del-all" @click.stop="confirmDeleteCourseGroup(g)">
                {{ g.items.length > 1 ? `删除整门课（共 ${g.items.length} 个时段）` : "删除该课程" }}
              </text>
            </view>
          </view>
        </view>
      </template>

      <template v-else>
        <view v-if="activeAdjustments.length === 0" class="cm-empty">
          <text class="cm-empty-txt">暂无生效中的调课记录</text>
          <text class="cm-empty-sub">在首页底部说一句话即可快速调课</text>
        </view>
        <view v-for="(a, idx) in activeAdjustments" :key="a.id" class="cm-adj-row" :class="{ nb: idx === activeAdjustments.length - 1 }">
          <view class="cm-bar cm-bar-warn"></view>
          <view class="cm-info">
            <text class="cm-name">{{ adjTitle(a) }}</text>
            <text class="cm-meta">{{ adjMeta(a) }}</text>
          </view>
          <text class="cm-undo" @click="undoOneAdjustment(a.id)">撤销</text>
        </view>
      </template>
    </view>
  </scroll-view>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { useScheduleStore, WEEK_NAMES } from "../../composables/timetable.js";
import { formatWeeksText } from "../../core/schedule.js";

const props = defineProps({
  courseTab: { type: String, default: "courses" },
  searchOpen: { type: Boolean, default: false },
});

const emit = defineEmits(["update:courseTab", "update:searchOpen"]);

const store = useScheduleStore();
const { settings, bases, adjustments } = store;

const courseQuery = ref("");
const expandedCourseKey = ref("");

watch(() => props.searchOpen, (open) => {
  if (!open) courseQuery.value = "";
});

function closeSearch() {
  courseQuery.value = "";
  emit("update:searchOpen", false);
}

function switchCourseTab(tab) {
  emit("update:courseTab", tab);
  if (tab !== "courses") {
    closeSearch();
  }
}

function buildCourseGroups(list) {
  const sorted = [...list].sort((a, b) => a.weekday - b.weekday || a.startSection - b.startSection);
  const map = new Map();
  for (const b of sorted) {
    const key = String(b.course || "").trim() || b.id;
    if (!map.has(key)) {
      map.set(key, {
        key,
        course: b.course,
        colorIndex: (Number(b.colorIndex) || 0) % 12,
        hasManual: b.source === "manual",
        items: [],
      });
    }
    const g = map.get(key);
    if (b.source === "manual") g.hasManual = true;
    g.items.push(b);
  }
  const out = [];
  for (const g of map.values()) {
    if (g.items.length === 1) {
      const b = g.items[0];
      g.summary = `${WEEK_NAMES[b.weekday - 1]} 第${b.startSection}-${b.endSection}节 · ${formatWeeksText(b.weeks)}${b.location ? " · " + b.location : ""}`;
    } else {
      const mergedWeeks = new Set();
      for (const b of g.items) {
        if (Array.isArray(b.weeks)) {
          for (let i = 0; i < b.weeks.length; i++) if (b.weeks[i]) mergedWeeks.add(i + 1);
        }
      }
      const maxW = Math.max(settings.value.totalWeeks || 20, ...mergedWeeks, 0);
      const mask = Array.from({ length: maxW }, (_, i) => (mergedWeeks.has(i + 1) ? 1 : 0));
      const wkStr = formatWeeksText(mask);
      g.summary = `${g.items.length} 个时段${wkStr ? " · " + wkStr : ""}`;
    }
    out.push(g);
  }
  return out;
}

const courseGroupsAll = computed(() => buildCourseGroups(bases.value));

const filteredCourseGroups = computed(() => {
  const q = courseQuery.value.trim().toLowerCase();
  if (!q) return courseGroupsAll.value;
  return courseGroupsAll.value.filter(g => {
    if (g.course.toLowerCase().includes(q)) return true;
    return g.items.some(b => ((b.location || "") + " " + (b.teacher || "")).toLowerCase().includes(q));
  });
});

function toggleCourseGroup(key) {
  expandedCourseKey.value = expandedCourseKey.value === key ? "" : key;
}

const activeAdjustments = computed(() =>
  [...adjustments.value].filter(a => a.status === "active").reverse()
);

function adjTitle(a) {
  const actMap = { reschedule: "调课", cancel: "停课", swap: "对调", add: "加课" };
  const targetName = a.target?.course || a.change?.course || bases.value.find(b => b.id === a.target?.sessionId)?.course || "课程";
  if (a.type === "swap") {
    const swapName = bases.value.find(b => b.id === a.swapWith?.sessionId)?.course || "另一门课";
    return `对调 · ${targetName} ↔ ${swapName}`;
  }
  return `${actMap[a.type] || "调整"} · ${targetName}`;
}

function adjMeta(a) {
  const scopeText = a.scope?.kind === "from_now_on"
    ? `第 ${a.scope.startWeek} 周起`
    : a.scope?.kind === "specific_weeks"
      ? formatWeeksText(a.scope.weeks)
      : `仅第 ${a.anchorWeek} 周`;
  if ((a.type === "reschedule" || a.type === "add") && a.change?.weekday) {
    const loc = a.change.location ? ` · ${a.change.location}` : "";
    return `${scopeText} · ${WEEK_NAMES[a.change.weekday - 1]} 第${a.change.startSection}-${a.change.endSection}节${loc}`;
  }
  return scopeText;
}

function undoOneAdjustment(adjId) {
  store.revertAdjustment(adjId);
  uni.showToast({ title: "已撤销", icon: "none" });
}

function confirmDeleteBase(b) {
  uni.showModal({
    title: "删除该时段",
    content: `确定删除「${b.course}」的 ${WEEK_NAMES[b.weekday - 1]} 第${b.startSection}-${b.endSection}节？`,
    success: (res) => { if (res.confirm) store.deleteBaseCourse(b.id); },
  });
}

function confirmDeleteCourseGroup(g) {
  const n = g.items.length;
  uni.showModal({
    title: n > 1 ? "删除整门课" : "删除课程",
    content: n > 1 ? `确定删除「${g.course}」的全部 ${n} 个时段？` : `确定删除「${g.course}」？`,
    success: (res) => {
      if (!res.confirm) return;
      for (const b of g.items) store.deleteBaseCourse(b.id);
      if (expandedCourseKey.value === g.key) expandedCourseKey.value = "";
    },
  });
}
</script>

<style>
.cm-body {
  padding-top: 4rpx;
}
.cm-tabs {
  display: flex;
  align-items: center;
  gap: 44rpx;
  border-bottom: 1rpx solid var(--kb-border);
  margin-bottom: 16rpx;
}
.cm-tab {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  padding: 16rpx 4rpx 22rpx;
  color: var(--kb-text-muted);
}
.cm-tab.active {
  color: var(--kb-text-main);
}
.cm-tab-lbl {
  font-size: 28rpx;
  font-weight: 600;
}
.cm-tab-num {
  font-size: 24rpx;
  opacity: 0.78;
}
.cm-tab.active .cm-tab-num {
  color: var(--kb-accent);
  opacity: 1;
}
.cm-tab-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1rpx;
  height: 4rpx;
  border-radius: 99rpx;
  background: var(--kb-accent);
}

.cm-search-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 4rpx 0 18rpx;
}
.cm-search-inp {
  flex: 1;
  height: 68rpx;
  line-height: 68rpx;
  padding: 0 24rpx;
  border-radius: 99rpx;
  background: var(--kb-bg-input);
  font-size: 25rpx;
  color: var(--kb-text-main);
}
.cm-search-cancel {
  font-size: 25rpx;
  color: var(--kb-text-muted);
  padding: 10rpx 6rpx;
}

.cm-empty {
  padding: 140rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
}
.cm-empty-txt {
  font-size: 27rpx;
  color: var(--kb-text-sub);
}
.cm-empty-sub {
  font-size: 22.5rpx;
  color: var(--kb-text-muted);
}

.cm-group {
  border-bottom: 1rpx solid var(--kb-border);
}
.cm-group.nb { border-bottom: none; }
.cm-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 26rpx 0;
}
.cm-bar {
  width: 8rpx;
  height: 42rpx;
  border-radius: 99rpx;
  flex-shrink: 0;
}
.cm-bar-warn {
  background: var(--kb-warn-border);
}
.cm-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.cm-title-line {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}
.cm-name {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--kb-text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cm-tag {
  font-size: 19rpx;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  padding: 2rpx 10rpx;
  border-radius: 99rpx;
  flex-shrink: 0;
}
.cm-meta {
  font-size: 22.5rpx;
  color: var(--kb-text-sub);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cm-chev {
  font-size: 30rpx;
  color: var(--kb-text-muted);
  opacity: 0.7;
  padding: 0 4rpx;
  flex-shrink: 0;
  transition: transform 0.18s ease;
}
.cm-chev.open {
  transform: rotate(90deg);
}

.cm-expand {
  margin: 0 0 22rpx 28rpx;
  padding: 8rpx 0 4rpx 22rpx;
  border-left: 2rpx solid var(--kb-border-strong);
  display: flex;
  flex-direction: column;
}
.cm-slot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.cm-slot-row.nb { border-bottom: none; }
.cm-slot-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}
.cm-slot-time {
  font-size: 24rpx;
  color: var(--kb-text-main);
}
.cm-slot-loc {
  font-size: 21.5rpx;
  color: var(--kb-text-muted);
}
.cm-slot-del {
  font-size: 22rpx;
  color: var(--kb-text-muted);
  padding: 8rpx 6rpx;
  flex-shrink: 0;
}
.cm-expand-foot {
  padding-top: 12rpx;
  margin-top: 4rpx;
  border-top: 1rpx solid var(--kb-border);
  display: flex;
  justify-content: flex-end;
}
.cm-del-all {
  font-size: 23rpx;
  color: var(--kb-danger);
  opacity: 0.88;
  padding: 6rpx 4rpx;
}

.cm-adj-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.cm-adj-row.nb { border-bottom: none; }
.cm-undo {
  font-size: 24rpx;
  color: var(--kb-accent);
  font-weight: 600;
  padding: 8rpx 6rpx;
  flex-shrink: 0;
}
</style>
