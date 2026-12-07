<template>
  <page-meta :page-style="'background-color:' + activeTheme.nativeBg + ';'" />
  <view class="app-root" :class="activeTheme.themeClass">
    <view class="page" :style="pageLockStyle">
      <!-- 顶部栏 -->
      <view class="topbar">
        <view class="week-trigger" @click="toggleWeekDrawer">
          <view class="week-main-row">
            <text class="week-num kb-serif">第{{ viewWeek }}周</text>
            <text v-if="viewWeek === currentWeek" class="week-today">{{ WEEK_NAMES[todayWeekday - 1] }}</text>
            <text v-else class="back-pill" @click.stop="backToCurrentWeek">回本周</text>
          </view>
          <view class="week-sub-row">
            <text class="week-dates">{{ viewWeek === currentWeek ? todayDotDate : weekRangeText }}</text>
          </view>
        </view>

        <view class="top-actions">
          <view class="icon-btn" @click="openNewCourse(todayWeekday, 1)">
            <view class="kb-ico kb-ico-lg kb-ico-plus"></view>
          </view>
          <view class="icon-btn" @click="goImport">
            <view class="kb-ico kb-ico-lg kb-ico-import"></view>
          </view>
          <view class="icon-btn" @click="goSettings">
            <view class="kb-ico kb-ico-lg kb-ico-sliders"></view>
            <view v-if="hasAvailableUpdate" class="top-upd-dot"></view>
          </view>
        </view>
      </view>

      <!-- 周次快速选择浮层（不挤动下方课表） -->
      <view v-if="weekDrawerMounted" class="week-drawer-mask" :class="{ open: weekDrawerOpen }" @click="closeWeekDrawer">
        <view class="week-drawer" @click.stop>
          <view class="drawer-head">
            <text class="drawer-title">切换周次 · 共 {{ settings.totalWeeks }} 周</text>
            <text class="drawer-back" @click="backToCurrentWeek">回到本周</text>
          </view>
          <view class="week-grid">
            <view
              v-for="w in settings.totalWeeks"
              :key="w"
              class="week-chip"
              :class="{ active: w === viewWeek, current: w === currentWeek }"
              @click="selectWeek(w)"
            >
              <text>{{ w }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 主体：始终直接呈现周视图网格工作面（首帧延迟 1 帧挂载网格，保开屏满帧零抢主线程） -->
      <view class="schedule-stage">
        <swiper
          v-if="gridReady"
          class="week-swiper"
          :current="viewWeek - 1"
          :duration="220"
          @change="onWeekSwiperChange"
        >
          <swiper-item v-for="w in settings.totalWeeks" :key="w" class="week-slide">
            <view v-if="Math.abs(w - viewWeek) <= 1" class="slide-inner">
              <view class="day-header">
                <view class="axis-spacer">
                  <view class="axis-origin"></view>
                </view>
                <view
                  v-for="wd in visibleWeekdays"
                  :key="wd"
                  class="day-col-head"
                  :class="{ today: w === currentWeek && wd === todayWeekday }"
                >
                  <text class="day-name">{{ WEEK_SHORT[wd - 1] }}</text>
                  <text class="day-date kb-serif">{{ dateLabel(w, wd) }}</text>
                  <view class="today-dot" :class="{ show: w === currentWeek && wd === todayWeekday }"></view>
                </view>
              </view>

              <scroll-view class="grid-scroll" scroll-y>
                <view class="grid-body" :style="{ height: totalGridHeightRpx(displaySectionsCountOf(w)) + 'rpx' }" @click="onGridAreaTap">
                  <!-- 左侧节次时间轴（节体高度+节间空隙，每4节后放大空隙分早中晚） -->
                  <view class="sec-axis">
                    <view
                      v-for="sec in displaySectionsCountOf(w)"
                      :key="sec"
                      class="sec-cell"
                      :style="{
                        height: SEC_H_RPX + 'rpx',
                        marginBottom: sec < displaySectionsCountOf(w) ? sectionGapAfter(sec) + 'rpx' : '0rpx'
                      }"
                    >
                      <text class="sec-idx kb-serif">{{ sec }}</text>
                      <view class="sec-times">
                        <text class="sec-t">{{ sectionStart(sec) }}</text>
                        <text class="sec-t">{{ sectionEnd(sec) }}</text>
                      </view>
                    </view>
                  </view>

                  <!-- 星期列（空位不响应点击，防误触） -->
                  <view
                    v-for="wd in visibleWeekdays"
                    :key="wd"
                    class="day-col"
                  >
                    <view
                      v-for="item in layoutForWeek(w)[wd] || []"
                      :key="item.id + '-' + item.startSection"
                      class="course-wrap"
                      :style="cardPositionStyle(item, displaySectionsCountOf(w))"
                      @click.stop="openDetail(item)"
                    >
                      <view
                        class="course-card"
                        :class="[
                          item.isNonCurrent ? 'card-nonweek' : 'c-' + ((item.colorIndex || 0) % 12),
                          item.from && item.from.startsWith('adj:') ? 'card-adjusted' : '',
                          item.kind === 'event' ? 'card-event' : '',
                          item.hasConflict && !item.isNonCurrent ? 'card-conflict' : ''
                        ]"
                      >
                        <view
                          v-if="(item.hasConflict && !item.isNonCurrent) || (item.from && item.from.startsWith('adj:'))"
                          class="corner-dot"
                          :class="item.hasConflict && !item.isNonCurrent ? 'dot-conflict' : 'dot-adj'"
                        ></view>
                        <text v-if="item.kind === 'event'" class="c-event-tag">事项</text>
                        <view class="c-name-wrap">
                          <text class="c-title" :style="cardTitleClampStyle(item)">{{ item.course }}</text>
                        </view>
                        <text v-if="item.location" class="c-loc">{{ item.location }}</text>
                      </view>
                    </view>
                  </view>
                </view>
              </scroll-view>
            </view>
          </swiper-item>
        </swiper>

        <!-- 空课表极简浮印（1 句轻语 + 1 枚按钮，AI 胶囊展开时自动隐去防重合） -->
        <view v-if="isEmptySchedule" class="empty-canvas-hint" :class="{ hidden: aiExpanded }">
          <view class="empty-canvas-inner">
            <text class="empty-canvas-copy">导一份课表，开启这学期</text>
            <view class="empty-import-pill" @click="goImport">
              <text>导入课表</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 输入聚焦柔和暗底遮罩 -->
      <view v-if="aiExpanded" class="ai-scrim" :class="{ open: aiScrimOpen }" @click="collapseAiDock"></view>

      <!-- 底部 A2 液态玻璃灵动对话胶囊 -->
      <view class="bottom-dock" :class="{ 'kb-up': kbHeight > 0 || webKbBottom > 40 }" :style="bottomDockStyle">
        <view v-if="pwaUpdateReady" class="undo-pill dock-interactive">
          <text class="undo-info">新版本已就绪</text>
          <view class="undo-right">
            <text class="undo-action" @click="applyPwaUpdate">点此刷新</text>
            <text class="pill-close" @click="pwaUpdateReady = false">×</text>
          </view>
        </view>

        <view v-else-if="undoToast" class="undo-pill dock-interactive">
          <text class="undo-info">{{ undoToast.text }}</text>
          <view class="undo-right">
            <text class="undo-action" @click="undoToastAction">撤销</text>
            <text class="pill-close" @click="dismissUndoToast">×</text>
          </view>
        </view>

        <view v-else-if="feedback" class="feedback-bar dock-interactive" :class="{ err: feedbackIsError }">
          <text class="fb-text">{{ feedback }}</text>
          <text v-if="needKeyGuide" class="fb-link" @click="goSettings">去配置</text>
          <text class="pill-close" @click="clearFeedback">×</text>
        </view>

        <view v-else-if="showHomeUpdatePill && latestUpdateRef" class="undo-pill dock-interactive">
          <text class="undo-info">发现新版本 v{{ latestUpdateRef.latestVersion }}</text>
          <view class="undo-right">
            <text class="undo-action" @click="openSettingsUpdate">查看</text>
            <text class="pill-close" @click="dismissHomeUpdatePill">×</text>
          </view>
        </view>

        <view class="dock-center">
          <view
            class="island-capsule dock-interactive"
            :class="{ expanded: aiExpanded, focused: inputFocused }"
            @click="openAiDock"
          >
            <text class="ai-spark">✦</text>
            <text v-if="!aiExpanded" class="island-hint">一句话改课</text>
            <view v-else class="ai-input-row" :class="{ show: aiContentVisible }">
              <input
                class="ai-input"
                :focus="aiAutoFocus"
                :value="phrase"
                @input="phrase = $event.detail.value"
                @focus="onInputFocus"
                @blur="onInputBlur"
                placeholder="说一句话改课表"
                confirm-type="send"
                @confirm="submitPhrase()"
              />
              <view
                class="send-circle"
                :class="{ ready: Boolean(phrase.trim()), busy: busy }"
                @click.stop="submitPhrase()"
              >
                <view v-if="!busy" class="arrow-up"></view>
                <text v-else class="busy-dots">···</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- AI 确认 / 撞名多选 / 追问 / 查课浮层（对齐详情抽屉轻盈工艺） -->
      <view v-if="pending" class="modal-mask" :class="{ open: pendingSheetOpen }" @click="dismissPending">
        <view class="sheet-card ai-sheet" @click.stop>
          <view class="grab-bar"></view>

          <template v-if="pending.needPickTarget">
            <text class="ai-eyebrow">✦ 请确认目标</text>
            <text class="sheet-title ai-sheet-title kb-serif">选择要调整的课程</text>
            <view class="cand-list">
              <view
                v-for="c in pending.needPickTarget"
                :key="c.id"
                class="cand-item"
                @click="pickCandidate('target', c.id)"
              >
                <text class="cand-name">{{ c.course }}</text>
                <text class="cand-meta">{{ WEEK_NAMES[c.weekday - 1] }} 第{{ c.startSection }}-{{ c.endSection }}节{{ c.location ? " · " + c.location : "" }}</text>
              </view>
            </view>
            <button class="btn ai-btn-cancel full" @click="dismissPending">取消</button>
          </template>

          <template v-else-if="pending.needPickSwap">
            <text class="ai-eyebrow">✦ 课程对调</text>
            <text class="sheet-title ai-sheet-title kb-serif">选择要对调的课程</text>
            <view class="cand-list">
              <view
                v-for="c in pending.needPickSwap"
                :key="c.id"
                class="cand-item"
                @click="pickCandidate('swap', c.id)"
              >
                <text class="cand-name">{{ c.course }}</text>
                <text class="cand-meta">{{ WEEK_NAMES[c.weekday - 1] }} 第{{ c.startSection }}-{{ c.endSection }}节{{ c.location ? " · " + c.location : "" }}</text>
              </view>
            </view>
            <button class="btn ai-btn-cancel full" @click="dismissPending">取消</button>
          </template>

          <template v-else-if="pending.needPickRevert">
            <text class="ai-eyebrow">✦ 撤销记录</text>
            <text class="sheet-title ai-sheet-title kb-serif">选择要撤销的调整</text>
            <view class="cand-list">
              <view
                v-for="c in pending.needPickRevert"
                :key="c.id"
                class="cand-item"
                @click="pickCandidate('revert', c.id)"
              >
                <text class="cand-name">{{ c.course }}</text>
                <text class="cand-meta">{{ c.summary }}</text>
              </view>
            </view>
            <button class="btn ai-btn-cancel full" @click="dismissPending">取消</button>
          </template>

          <template v-else-if="pending.question">
            <text class="ai-eyebrow">✦ 需要补充</text>
            <text class="sheet-title ai-sheet-title kb-serif">还差一点信息</text>
            <text class="sheet-desc">{{ pending.question }}</text>
            <view class="follow-pill">
              <input
                class="follow-input"
                :value="reply"
                @input="reply = $event.detail.value"
                placeholder="补充课程名、星期或节次"
                confirm-type="send"
                @confirm="submitPhrase(true)"
              />
              <view
                class="send-circle"
                :class="{ ready: Boolean(reply.trim()), busy: busy }"
                @click.stop="submitPhrase(true)"
              >
                <view v-if="!busy" class="arrow-up"></view>
                <text v-else class="busy-dots">···</text>
              </view>
            </view>
            <button class="btn ai-btn-cancel full" style="margin-top: 22rpx;" @click="dismissPending">取消</button>
          </template>

          <template v-else-if="pending.queryReply">
            <text class="ai-eyebrow">✦ 课表查询</text>
            <text class="ai-query-text">{{ pending.queryReply }}</text>
            <button class="btn ai-btn-ok full" style="margin-top: 30rpx;" @click="dismissPending">知道了</button>
          </template>

          <template v-else-if="pendingConfirmView">
            <text class="ai-eyebrow">✦ {{ pendingConfirmView.eyebrow }}</text>
            <view class="detail-head ai-confirm-head">
              <view class="detail-bar" :class="pendingConfirmView.barClass"></view>
              <text class="sheet-title detail-title-txt kb-serif">{{ pendingConfirmView.title }}</text>
              <text v-if="pendingConfirmView.isEvent" class="detail-event-tag">事项</text>
            </view>

            <view v-if="pendingConfirmView.revertLines.length" class="ai-revert-list">
              <text v-for="(line, i) in pendingConfirmView.revertLines" :key="i" class="ai-revert-line">{{ line }}</text>
            </view>

            <view v-else class="detail-hero ai-confirm-rows">
              <view v-if="pendingConfirmView.timeText" class="detail-line">
                <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-clock"></view></view>
                <view class="d-time-wrap">
                  <text class="d-val-main">{{ pendingConfirmView.timeText }}</text>
                  <text v-if="pendingConfirmView.timeSub" class="d-val-dim">{{ pendingConfirmView.timeSub }}</text>
                </view>
              </view>

              <view v-if="pendingConfirmView.location" class="detail-line">
                <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-pin"></view></view>
                <text class="d-val-main">{{ pendingConfirmView.location }}</text>
              </view>

              <view v-if="pendingConfirmView.scopeText" class="detail-line">
                <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-cal"></view></view>
                <text class="d-val-main">{{ pendingConfirmView.scopeText }}</text>
              </view>
            </view>

            <view v-if="pending.conflictWarning" class="conflict-warn">
              <text>{{ pending.conflictWarning }}</text>
            </view>

            <view class="sheet-actions ai-sheet-actions">
              <button class="btn ai-btn-cancel flex1" @click="dismissPending">取消</button>
              <button class="btn ai-btn-ok flex1" @click="applyPending">{{ pending.isRevert ? "确认撤销" : "确认" }}</button>
            </view>
          </template>
        </view>
      </view>

      <!-- 课程详情抽屉（方案 A 舒展留白 + 双大钮，删除收进编辑页） -->
      <view v-if="detailItem" class="modal-mask" :class="{ open: detailSheetOpen }" @click="closeDetail">
        <view class="sheet-card detail-sheet" @click.stop>
          <view class="grab-bar"></view>
          <view class="detail-head">
            <view class="detail-bar" :class="detailItem.isNonCurrent ? 'card-nonweek' : 'c-' + ((detailItem.colorIndex || 0) % 12)"></view>
            <text class="sheet-title detail-title-txt kb-serif">{{ detailItem.course }}</text>
            <text v-if="detailItem.kind === 'event'" class="detail-event-tag">事项</text>
          </view>

          <view class="detail-hero">
            <view class="detail-line">
              <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-cal"></view></view>
              <text class="d-val-main">{{ detailWeeksText }}</text>
            </view>

            <view class="detail-line">
              <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-clock"></view></view>
              <view class="d-time-wrap">
                <text class="d-val-main">{{ WEEK_NAMES[(detailItem.weekday || 1) - 1] }} 第{{ detailItem.startSection }}-{{ detailItem.endSection }}节</text>
                <text class="d-val-dim">{{ sectionTimeText(settings, detailItem.startSection, detailItem.endSection) }}</text>
              </view>
            </view>

            <view class="detail-line">
              <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-pin"></view></view>
              <text class="d-val-main" :class="{ ph: !detailItem.location }">{{ detailItem.location || (detailItem.kind === "event" ? "未填地点" : "未填教室") }}</text>
            </view>

            <view v-if="detailItem.note" class="detail-line">
              <view class="d-ico-box"><view class="kb-ico kb-ico-sm kb-ico-note"></view></view>
              <text class="d-val-note">{{ detailItem.note }}</text>
            </view>
          </view>

          <view class="sheet-actions detail-actions">
            <button v-if="detailCanEditBase" class="btn detail-btn-edit flex1" @click="openEditFromDetail">编辑</button>
            <button v-if="detailRightActionLabel" class="btn detail-btn-stop flex1" @click="removeFromDetail">{{ detailRightActionLabel }}</button>
          </view>
        </view>
      </view>
    </view>

    <!-- 二级全屏滑入层（首页常驻保活，右进右出平滑转场） -->
    <view v-if="mountedView" class="subview-overlay" :class="{ open: viewOpen }">
      <ImportView
        v-if="mountedView === 'import'"
        @back="closeSubView"
        @goSettings="openSubView('settings')"
      />
      <SettingsView
        v-else-if="mountedView === 'settings'"
        ref="settingsRef"
        @back="closeSubView"
      />
      <CourseEditorView
        v-else-if="mountedView === 'editor'"
        ref="editorRef"
        :initialDraft="editorDraft"
        @back="closeSubView"
        @saved="onEditorSaved"
        @deleted="onEditorDeleted"
      />
    </view>

    <!-- #ifndef APP-PLUS -->
    <!-- CLess 网页版/iOS PWA 自适应深浅开屏层（静态玻璃展台 + 两拍接力，可在关于页关闭） -->
    <view
      v-if="splashMounted"
      :key="splashRunKey"
      class="splash-overlay"
      :class="{ leave: splashLeaving }"
      @click="dismissSplash"
    >
      <view class="splash-hero">
        <view class="splash-logo-wrap">
          <image class="splash-logo-img" :src="splashLogoSrc" mode="aspectFit" />
        </view>
        <view class="splash-text-group">
          <text class="splash-wordmark kb-serif">CLess</text>
          <view class="splash-tagline">
            <text class="splash-slogan">课表本该如此</text>
            <text class="splash-slogan-less kb-serif">Less</text>
          </view>
        </view>
      </view>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from "vue";
import { onBackPress, onShow } from "@dcloudio/uni-app";
// #ifdef H5
import { defineAsyncComponent } from "vue";
const ImportView = defineAsyncComponent(() => import("../../components/ImportView.vue"));
const SettingsView = defineAsyncComponent(() => import("../../components/SettingsView.vue"));
const CourseEditorView = defineAsyncComponent(() => import("../../components/CourseEditorView.vue"));
// #endif
// #ifndef H5
import ImportView from "../../components/ImportView.vue";
import SettingsView from "../../components/SettingsView.vue";
import CourseEditorView from "../../components/CourseEditorView.vue";
// #endif
import { useScheduleStore, WEEK_NAMES, APP_VERSION } from "../../composables/timetable.js";
import { runScheduleAi, evaluateAiInstruction } from "../../composables/ai.js";
import {
  latestUpdateRef,
  hasAvailableUpdate,
  showHomeUpdatePill,
  dismissHomeUpdatePill,
  silentCheckAndroidUpdate,
} from "../../composables/updater.js";
import {
  dateOfWeek,
  weekDateRange,
  sectionTimeText,
  layoutDayColumns,
  resolveWeek,
  formatWeeksText,
  nextAdjId,
} from "../../core/schedule.js";

const SEC_H_RPX = 92;
const SEC_GAP_RPX = 10;
const BREAK_GAP_RPX = 28;
const WEEK_SHORT = ["一", "二", "三", "四", "五", "六", "日"];

const store = useScheduleStore();
const { settings, bases, adjustments, activeTheme, todayStr, currentWeek, todayWeekday } = store;

onShow(() => {
  store.refreshToday();
});

const mountedView = ref(null);
const viewOpen = ref(false);
const settingsRef = ref(null);
const editorRef = ref(null);
const editorDraft = ref({});
const viewWeek = ref(currentWeek.value);
watch(currentWeek, (nw) => {
  if (viewWeek.value > settings.value.totalWeeks) viewWeek.value = nw;
});

const weekDrawerMounted = ref(false);
const weekDrawerOpen = ref(false);
const phrase = ref("");
const reply = ref("");
const feedback = ref("");
const feedbackIsError = ref(false);
const needKeyGuide = ref(false);
const busy = ref(false);
const pending = ref(null);
const pendingSheetOpen = ref(false);
const detailItem = ref(null);
const detailSheetOpen = ref(false);
const aiExpanded = ref(false);
const aiScrimOpen = ref(false);
const aiContentVisible = ref(false);
const aiAutoFocus = ref(false);
const inputFocused = ref(false);
const kbHeight = ref(0);
const webKbBottom = ref(0);
const pageLockH = ref(0);
const pwaUpdateReady = ref(false);
const isEmptySchedule = computed(() =>
  bases.value.length === 0 && !adjustments.value.some(a => a && a.status === "active")
);
const bottomDockStyle = computed(() => {
  if (webKbBottom.value > 40) {
    return { bottom: `${webKbBottom.value}px` };
  }
  return null;
});
const SPLASH_TIMING = {
  holdMs: 2020, // 第一拍写 C+亮菱形(0.90s) → 顿点 → 第二拍整体静显(1.32s) → 静停(0.70s)
  fadeMs: 420,  // 纯透明度柔化淡出，课表静止承接
};
const htmlBootActive = typeof window !== "undefined" && Boolean(window.__clessBootActive);
const splashMounted = ref(false);
const splashLeaving = ref(false);
const splashRunKey = ref(1);
// #ifdef APP-PLUS
const gridReady = ref(true);
// #endif
// #ifndef APP-PLUS
const gridReady = ref(settings.value.showSplash === false);
// #endif
const undoToast = ref(null);
let splashHoldTimer = null;
let splashOutTimer = null;
let undoTimer = null;
let gridMountTimer = null;

// 按当前皮肤生成「从容逆时针写 C + 收笔轻点亮微菱形」矢量动画 SVG（无多余缩放旋转）
const splashLogoSrc = computed(() => {
  const t = activeTheme.value || {};
  const arcColor = t.accent || "#7CB3F8";
  const diamondColor = t.isDark ? "#EBF4FF" : arcColor;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none"><style>@keyframes drawC{from{stroke-dashoffset:74}to{stroke-dashoffset:0}}@keyframes glowD{from{opacity:0}to{opacity:1}}.c{stroke-dasharray:74;stroke-dashoffset:74;animation:drawC .64s cubic-bezier(.38,.02,.2,1) .10s forwards}.d{opacity:0;animation:glowD .24s ease-out .68s forwards}</style><path class="c" d="M35.15 13.96A15 15 0 1 0 35.15 34.04" stroke="${arcColor}" stroke-width="4.2" stroke-linecap="round"/><rect class="d" x="30.2" y="20.2" width="7.6" height="7.6" rx="1.6" transform="rotate(45 34 24)" fill="${diamondColor}"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
});
let feedbackTimer = null;
let blurTimer = null;
let viewTimer = null;
let drawerTimer = null;
let detailTimer = null;
let pendingTimer = null;
let aiFocusTimer = null;
let aiShrinkTimer = null;
let lockTimer = null;
let kbCollapsePending = false;
let kbListenerBound = false;

function handleKeyboardHeightChange(res) {
  const h = Number(res?.height || 0);
  const prev = kbHeight.value;
  kbHeight.value = h;
  // 键盘真正落底：零死等，立刻收拢胶囊
  if (h === 0 && prev > 0 && aiExpanded.value) {
    const shouldCollapse = kbCollapsePending || (!phrase.value.trim() && !busy.value);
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
let vvSyncHandler = null;
let pwaUpdateHandler = null;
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
  if (window.visualViewport) {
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
      if (nextKb === 0 && prev > 40 && aiExpanded.value && !inputFocused.value && !phrase.value.trim() && !busy.value) {
        finishCollapseCapsule();
      }
    };
    window.visualViewport.addEventListener("resize", vvSyncHandler);
    window.visualViewport.addEventListener("scroll", vvSyncHandler);
  }
  pwaUpdateHandler = () => { pwaUpdateReady.value = true; };
  window.addEventListener("cless-pwa-update", pwaUpdateHandler);
  if (window.__clessUpdateWaiting) pwaUpdateReady.value = true;
}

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

// #ifndef APP-PLUS
// 仅 H5 / iOS PWA 支持入场动画（默认开启，可在关于页关闭）；Android App 由原生静态品牌启动屏直入课表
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
// #endif

// Android App 端延迟 3.2 秒静默检查更新（24 小时限频，失败静默）
silentCheckAndroidUpdate(APP_VERSION);

onUnmounted(() => {
  clearSplashTimers();
  if (gridMountTimer) clearTimeout(gridMountTimer);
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
  if (pwaUpdateHandler && typeof window !== "undefined") {
    window.removeEventListener("cless-pwa-update", pwaUpdateHandler);
  }
  if (undoTimer) clearTimeout(undoTimer);
  if (feedbackTimer) clearTimeout(feedbackTimer);
  if (blurTimer) clearTimeout(blurTimer);
  if (viewTimer) clearTimeout(viewTimer);
  if (drawerTimer) clearTimeout(drawerTimer);
  if (detailTimer) clearTimeout(detailTimer);
  if (pendingTimer) clearTimeout(pendingTimer);
  if (aiFocusTimer) clearTimeout(aiFocusTimer);
  if (aiShrinkTimer) clearTimeout(aiShrinkTimer);
  if (lockTimer) clearTimeout(lockTimer);
});

const pageLockStyle = computed(() =>
  pageLockH.value ? { height: pageLockH.value + "px" } : null
);

function safeResolveForWeek(w) {
  try {
    return store.resolveForWeek(w);
  } catch {
    try {
      return resolveWeek(bases.value, [], settings.value, w);
    } catch {
      return { sessions: [], nonCurrentSessions: [], conflicts: [] };
    }
  }
}

const todayDotDate = computed(() => todayStr.value.replace(/-/g, "."));
const weekRangeText = computed(() => weekDateRange(settings.value, viewWeek.value));

const visibleWeekdays = computed(() => {
  const days = [1, 2, 3, 4, 5];
  if (settings.value.showSaturday) days.push(6);
  if (settings.value.showSunday) days.push(7);
  return days;
});

// 仅缓存当前及相邻前后各 1 周的计算结果，保证横滑零卡顿
const adjacentWeeksData = computed(() => {
  const cache = {};
  const total = settings.value.totalWeeks;
  for (let w = Math.max(1, viewWeek.value - 1); w <= Math.min(total, viewWeek.value + 1); w++) {
    const res = safeResolveForWeek(w);
    const byDay = {};
    let maxSec = settings.value.sectionsCount;
    for (const s of res.sessions) if (s.endSection > maxSec) maxSec = s.endSection;
    if (settings.value.showNonCurrentWeek) {
      for (const s of res.nonCurrentSessions) if (s.endSection > maxSec) maxSec = s.endSection;
    }
    for (const wd of visibleWeekdays.value) {
      const active = res.sessions.filter(s => s.weekday === wd);
      const nonCur = res.nonCurrentSessions.filter(s => s.weekday === wd);
      byDay[wd] = layoutDayColumns(active, nonCur, settings.value.showNonCurrentWeek);
    }
    cache[w] = { byDay, maxSec };
  }
  return cache;
});

function layoutForWeek(w) { return adjacentWeeksData.value[w]?.byDay || {}; }
function displaySectionsCountOf(w) { return adjacentWeeksData.value[w]?.maxSec || settings.value.sectionsCount; }

function sectionStart(sec) { return settings.value.sections[sec - 1]?.start || ""; }
function sectionEnd(sec) { return settings.value.sections[sec - 1]?.end || ""; }
function dateLabel(w, wd) { return String(Number(dateOfWeek(settings.value, w, wd).slice(3))); }

function sectionGapAfter(sec) {
  return sec % 4 === 0 ? BREAK_GAP_RPX : SEC_GAP_RPX;
}
function sectionTop(sec) {
  let y = 0;
  for (let i = 1; i < sec; i++) y += SEC_H_RPX + sectionGapAfter(i);
  return y;
}
function sectionBottom(sec) {
  return sectionTop(sec) + SEC_H_RPX;
}
function totalGridHeightRpx(count) {
  return sectionBottom(count) + 96;
}

function cardPositionStyle(item, maxSec) {
  const limit = maxSec || settings.value.sectionsCount;
  // 仅向内微延同大时段内的相邻节次（避开第1节顶边、4/8节后大休及末节底边），保持时间轴与午/晚休不动
  const extTop = item.startSection > 1 && item.startSection % 4 !== 1 ? 2.5 : 0;
  const extBot = item.endSection < limit && item.endSection % 4 !== 0 ? 2.5 : 0;
  const top = sectionTop(item.startSection) - extTop;
  const height = Math.max(SEC_H_RPX, sectionBottom(item.endSection) - top + extBot);
  const colW = 100 / (item.colCount || 1);
  return {
    top: `${top}rpx`,
    height: `${height}rpx`,
    left: `${(item.colIndex || 0) * colW}%`,
    width: `${colW}%`,
  };
}
function cardTitleClampStyle(item) {
  const span = Math.max(1, (item.endSection || 1) - (item.startSection || 1) + 1);
  const lines = span === 1 ? 2 : span === 2 ? 4 : span === 3 ? 6 : 9;
  return { "-webkit-line-clamp": String(lines) };
}

function onWeekSwiperChange(e) {
  const next = Number(e.detail.current) + 1;
  if (next >= 1 && next <= settings.value.totalWeeks && next !== viewWeek.value) {
    viewWeek.value = next;
  }
}
function openSubView(name) {
  if (viewTimer) { clearTimeout(viewTimer); viewTimer = null; }
  if (weekDrawerMounted.value) closeWeekDrawer();
  if (detailItem.value) { detailSheetOpen.value = false; detailItem.value = null; }
  if (pending.value) { pendingSheetOpen.value = false; pending.value = null; }
  if (aiExpanded.value) collapseAiDock();
  if (mountedView.value === name) { viewOpen.value = true; return; }
  mountedView.value = name;
  viewOpen.value = false;
  viewTimer = setTimeout(() => {
    viewOpen.value = true;
    viewTimer = null;
  }, 20);
}

function closeSubView() {
  if (!mountedView.value) return;
  if (viewTimer) { clearTimeout(viewTimer); viewTimer = null; }
  viewOpen.value = false;
  viewTimer = setTimeout(() => {
    mountedView.value = null;
    viewTimer = null;
  }, 240);
}

function toggleWeekDrawer() {
  if (weekDrawerMounted.value && weekDrawerOpen.value) closeWeekDrawer();
  else openWeekDrawer();
}

function openWeekDrawer() {
  if (drawerTimer) { clearTimeout(drawerTimer); drawerTimer = null; }
  weekDrawerMounted.value = true;
  weekDrawerOpen.value = false;
  drawerTimer = setTimeout(() => {
    weekDrawerOpen.value = true;
    drawerTimer = null;
  }, 20);
}

function closeWeekDrawer() {
  if (!weekDrawerMounted.value) return;
  if (drawerTimer) { clearTimeout(drawerTimer); drawerTimer = null; }
  weekDrawerOpen.value = false;
  drawerTimer = setTimeout(() => {
    weekDrawerMounted.value = false;
    drawerTimer = null;
  }, 200);
}

function selectWeek(w) { viewWeek.value = w; closeWeekDrawer(); }
function backToCurrentWeek() { viewWeek.value = currentWeek.value; closeWeekDrawer(); }
function goImport() { openSubView("import"); }
function goSettings() { openSubView("settings"); }
function openSettingsUpdate() {
  openSubView("settings");
  setTimeout(() => {
    settingsRef.value?.openAboutUpdate?.();
  }, 260);
}

onBackPress(() => {
  if (detailItem.value && detailSheetOpen.value) { closeDetail(); return true; }
  if (pending.value && pendingSheetOpen.value) { dismissPending(); return true; }
  if (weekDrawerMounted.value && weekDrawerOpen.value) { closeWeekDrawer(); return true; }
  if (aiExpanded.value) { collapseAiDock(); return true; }
  if (mountedView.value === "editor" && editorRef.value?.handleBack?.()) return true;
  if (mountedView.value === "settings" && settingsRef.value?.handleBack?.()) return true;
  if (mountedView.value && viewOpen.value) { closeSubView(); return true; }
  return false;
});

function setFeedback(msg, isErr = false, keyHint = false) {
  if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
  feedback.value = msg;
  feedbackIsError.value = isErr;
  needKeyGuide.value = keyHint;
  if (msg && !isErr) {
    feedbackTimer = setTimeout(() => { feedback.value = ""; }, 4000);
  }
}

function clearFeedback() {
  if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
  feedback.value = "";
  needKeyGuide.value = false;
}

function showUndoToast(adjIds, text) {
  if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
  clearFeedback();
  const ids = Array.isArray(adjIds) ? adjIds : [adjIds];
  undoToast.value = { adjIds: ids, text };
  undoTimer = setTimeout(() => {
    undoToast.value = null;
    undoTimer = null;
  }, 5000);
}

function dismissUndoToast() {
  if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
  undoToast.value = null;
}

function undoToastAction() {
  const ids = undoToast.value?.adjIds;
  dismissUndoToast();
  if (!ids || !ids.length) return;
  store.revertAdjustments(ids);
  setFeedback("已撤销调整");
}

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
  if (forceCollapse || (!phrase.value.trim() && !busy.value)) {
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

function onGridAreaTap() {
  if (weekDrawerMounted.value) closeWeekDrawer();
  if (inputFocused.value || aiExpanded.value) collapseAiDock(true);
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
    if (kbHeight.value === 0 && aiExpanded.value && !inputFocused.value && !phrase.value.trim() && !busy.value) {
      finishCollapseCapsule();
    }
  }, 90);
}

// ---------- AI 多轮编排与候选点选 ----------
let aiHistory = [];

function applyOrchestratorResult(res) {
  if (!res || typeof res !== "object") {
    setFeedback("未收到有效结果", true);
    return;
  }
  if (Array.isArray(res.nextHistory)) {
    aiHistory = res.nextHistory;
  }
  if (res.status === "need_clarify") {
    reply.value = "";
    setPendingModal({
      instruction: res.instruction,
      originalPhrase: res.originalPhrase || phrase.value.trim(),
      question: res.question || "请补充课程、星期或节次信息",
    });
    return;
  }
  if (res.status === "query") {
    aiHistory = [];
    phrase.value = "";
    reply.value = "";
    collapseAiDock(true);
    setPendingModal({ queryReply: res.reply });
    return;
  }
  if (res.status === "need_pick_target") {
    setPendingModal({
      instruction: res.instruction,
      originalPhrase: res.originalPhrase || "",
      needPickTarget: res.candidates,
    });
    return;
  }
  if (res.status === "need_pick_swap") {
    setPendingModal({
      instruction: res.instruction,
      originalPhrase: res.originalPhrase || "",
      pickedTargetId: res.pickedTarget?.id || null,
      needPickSwap: res.candidates,
    });
    return;
  }
  if (res.status === "need_pick_revert") {
    setPendingModal({
      instruction: res.instruction,
      originalPhrase: res.originalPhrase || "",
      needPickRevert: res.candidates,
    });
    return;
  }
  if (res.status === "confirm_revert") {
    aiHistory = [];
    setPendingModal({
      instruction: res.instruction,
      isRevert: true,
      revertIds: res.revertIds || [],
      lines: res.lines || ["撤销选中的调课记录"],
    });
    return;
  }
  if (res.status === "confirm") {
    aiHistory = [];
    setPendingModal({
      instruction: res.instruction,
      adjustments: res.adjustments || [],
      lines: res.lines || [],
      conflictWarning: res.conflictWarning || "",
    });
    return;
  }
  setFeedback(res.error || "未能理解该操作", true);
}

async function submitPhrase(isFollowUp = false) {
  const input = (isFollowUp ? reply.value : phrase.value).trim();
  if (!input || busy.value) {
    setFeedback(busy.value ? "正在解析中，请稍候" : "先输入一句话", true);
    return;
  }
  if (!isFollowUp) aiHistory = [];
  busy.value = true;
  setFeedback("");
  try {
    const res = await runScheduleAi(input, viewWeek.value, {
      history: aiHistory,
      bases: bases.value,
      adjustments: adjustments.value,
      settings: settings.value,
      todayStr: todayStr.value,
    });
    applyOrchestratorResult(res);
  } catch (e) {
    setFeedback(String(e.message || e).slice(0, 140), true, e?.code === "NO_API_KEY");
  } finally {
    busy.value = false;
  }
}

const pendingConfirmView = computed(() => {
  const p = pending.value;
  if (!p || p.needPickTarget || p.needPickSwap || p.needPickRevert || p.question || p.queryReply) return null;
  if (p.isRevert) {
    return {
      eyebrow: "确认撤销",
      title: (p.revertIds?.length || 0) > 1 ? `撤销 ${p.revertIds.length} 条记录` : "恢复原课表",
      barClass: "ai-bar-accent",
      isEvent: false,
      timeText: "",
      timeSub: "",
      location: "",
      scopeText: "",
      revertLines: p.lines || ["撤销选中的调课记录"],
    };
  }
  const list = p.adjustments || [];
  if (!list.length) return null;

  const findBase = (sid) => (sid ? bases.value.find(b => b.id === sid) : null);
  const findAdd = (sid) => (sid && String(sid).startsWith("add:") ? adjustments.value.find(a => a.id === String(sid).slice(4)) : null);
  const formatScope = (adj) => (
    adj.scope?.kind === "from_now_on"
      ? `第 ${adj.scope.startWeek} 周起到学期末`
      : adj.scope?.kind === "specific_weeks"
        ? formatWeeksText(adj.scope.weeks)
        : `仅第 ${adj.anchorWeek} 周`
  );

  // 跨周调课（取消原周 + 新增目标周）
  if (list.length === 2 && list[0].type === "cancel" && list[1].type === "add") {
    const [cAdj, aAdj] = list;
    const base = findBase(cAdj.target?.sessionId);
    const title = aAdj.target?.course || base?.course || p.instruction?.target?.course || "课程";
    const ch = aAdj.change || {};
    return {
      eyebrow: "跨周调课",
      title,
      barClass: base ? `c-${(base.colorIndex || 0) % 12}` : "ai-bar-accent",
      isEvent: false,
      timeText: ch.weekday ? `${WEEK_NAMES[ch.weekday - 1]} 第${ch.startSection}-${ch.endSection}节` : "",
      timeSub: ch.startSection ? sectionTimeText(settings.value, ch.startSection, ch.endSection) : "",
      location: ch.location || base?.location || "",
      scopeText: `第 ${cAdj.anchorWeek} 周调至第 ${aAdj.anchorWeek} 周`,
      revertLines: [],
    };
  }

  const adj = list[0];
  const base = findBase(adj.target?.sessionId);
  const prevAdd = findAdd(adj.target?.sessionId);
  const isEvent = adj.target?.kind === "event" || adj.change?.kind === "event" || prevAdd?.target?.kind === "event" || prevAdd?.change?.kind === "event";
  const noun = isEvent ? "事项" : "课程";
  const targetName = base?.course || prevAdd?.target?.course || adj.target?.course || p.instruction?.target?.course || noun;

  let eyebrow = "调整课程";
  let title = targetName;
  if (adj.type === "add") eyebrow = isEvent ? "新增事项" : "新增课程";
  else if (adj.type === "cancel") eyebrow = isEvent ? "取消事项" : "取消课程";
  else if (adj.type === "reschedule") eyebrow = isEvent ? "调整事项" : "调整课程";
  else if (adj.type === "swap") {
    eyebrow = "课程对调";
    const swapBase = findBase(adj.swapWith?.sessionId);
    const swapAdd = findAdd(adj.swapWith?.sessionId);
    const swapName = swapBase?.course || swapAdd?.target?.course || "另一门课";
    title = `${targetName} ↔ ${swapName}`;
  }

  const ch = adj.change || {};
  const hasSlot = (adj.type === "reschedule" || adj.type === "add") && ch.weekday;
  return {
    eyebrow,
    title,
    barClass: base ? `c-${(base.colorIndex || 0) % 12}` : "ai-bar-accent",
    isEvent,
    timeText: hasSlot ? `${WEEK_NAMES[ch.weekday - 1]} 第${ch.startSection}-${ch.endSection}节` : "",
    timeSub: hasSlot ? sectionTimeText(settings.value, ch.startSection, ch.endSection) : "",
    location: ch.location || (adj.type === "reschedule" ? (base?.location || prevAdd?.change?.location || "") : ""),
    scopeText: formatScope(adj),
    revertLines: [],
  };
});

function setPendingModal(val) {
  if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
  pending.value = val;
  pendingSheetOpen.value = false;
  pendingTimer = setTimeout(() => {
    pendingSheetOpen.value = true;
    pendingTimer = null;
  }, 20);
}

function pickCandidate(kind, id) {
  if (!pending.value?.instruction) return;
  const ins = pending.value.instruction;
  const orig = pending.value.originalPhrase || "";
  const state = {
    bases: bases.value,
    adjustments: adjustments.value,
    settings: settings.value,
    viewWeek: viewWeek.value,
  };
  try {
    const res = evaluateAiInstruction(ins, state, {
      pickedTargetId: kind === "swap" ? pending.value.pickedTargetId : id,
      pickedSwapId: kind === "swap" ? id : null,
      originalPhrase: orig,
    });
    applyOrchestratorResult(res);
  } catch (e) {
    dismissPending();
    setFeedback(String(e.message || e).slice(0, 140), true);
  }
}

function applyPending() {
  if (pending.value?.isRevert) {
    const ids = pending.value.revertIds || [];
    if (!ids.length) return;
    store.revertAdjustments(ids);
    dismissPending();
    phrase.value = "";
    reply.value = "";
    collapseAiDock(true);
    setFeedback(ids.length > 1 ? `已撤销 ${ids.length} 条调整` : "已撤销该调整");
    return;
  }
  const list = pending.value?.adjustments;
  if (!list || !list.length) return;
  store.setAdjustments([...adjustments.value, ...list]);
  dismissPending();
  phrase.value = "";
  reply.value = "";
  collapseAiDock(true);
  const isEventAdd = list.length === 1 && list[0].type === "add" && (list[0].target?.kind === "event" || list[0].change?.kind === "event");
  showUndoToast(
    list.map(a => a.id),
    list.length > 1 ? "已生效跨周调课" : (isEventAdd ? "已记入 1 条事项" : "已生效 1 条调整")
  );
}

function dismissPending() {
  aiHistory = [];
  if (!pending.value) return;
  if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
  pendingSheetOpen.value = false;
  reply.value = "";
  pendingTimer = setTimeout(() => {
    pending.value = null;
    pendingTimer = null;
  }, 220);
}

// ---------- 课程详情抽屉 ----------
function openDetail(item) {
  if (detailTimer) { clearTimeout(detailTimer); detailTimer = null; }
  detailItem.value = item;
  detailSheetOpen.value = false;
  detailTimer = setTimeout(() => {
    detailSheetOpen.value = true;
    detailTimer = null;
  }, 20);
}

function closeDetail() {
  if (!detailItem.value) return;
  if (detailTimer) { clearTimeout(detailTimer); detailTimer = null; }
  detailSheetOpen.value = false;
  detailTimer = setTimeout(() => {
    detailItem.value = null;
    detailTimer = null;
  }, 220);
}

const detailWeeksText = computed(() => {
  if (!detailItem.value) return "";
  if (detailItem.value.weeks) return formatWeeksText(detailItem.value.weeks);
  return detailItem.value.kind === "event"
    ? `第 ${viewWeek.value} 周（临时事项）`
    : `第 ${viewWeek.value} 周（临时加课）`;
});

const detailSupportsScope = computed(() => {
  if (!detailItem.value) return false;
  return !detailItem.value.isNonCurrent && !String(detailItem.value.id || "").startsWith("add:");
});

const detailCanEditBase = computed(() => {
  if (!detailItem.value) return false;
  const bid = detailItem.value.baseId || detailItem.value.id;
  return bases.value.some(b => b.id === bid);
});

const detailRightActionLabel = computed(() => {
  if (!detailItem.value) return "";
  if (detailItem.value.from && detailItem.value.from.startsWith("adj:")) {
    return detailItem.value.kind === "event" ? "删除事项" : "撤销调整";
  }
  if (detailSupportsScope.value) return "本周停课";
  return "";
});

function removeFromDetail() {
  const item = detailItem.value;
  if (!item) return;
  if (item.from && item.from.startsWith("adj:")) {
    const adjId = item.from.slice(4);
    store.revertAdjustment(adjId);
    closeDetail();
    setFeedback(item.kind === "event" ? "已删除事项" : "已撤销调整");
    return;
  }
  if (detailSupportsScope.value) {
    const newAdj = {
      id: nextAdjId(),
      type: "cancel",
      status: "active",
      anchorWeek: viewWeek.value,
      scope: { kind: "this_week_only", weeks: null },
      target: { sessionId: item.id },
      change: {},
    };
    store.setAdjustments([...adjustments.value, newAdj]);
    closeDetail();
    showUndoToast(newAdj.id, `第 ${viewWeek.value} 周已停课`);
  }
}

// ---------- 全屏新增 / 完整编辑 / 加时段 ----------
function openNewCourse(weekday = 1, startSec = 1) {
  const s1 = Math.min(Math.max(startSec, 1), settings.value.sectionsCount);
  const stopAtBreak = s1 === 4 || s1 === 8 || s1 >= settings.value.sectionsCount;
  const s2 = stopAtBreak ? s1 : Math.min(s1 + 1, settings.value.sectionsCount);
  editorDraft.value = {
    id: null,
    course: "",
    teacher: "",
    location: "",
    note: "",
    weekday,
    startSection: s1,
    endSection: s2,
    weeks: "",
    source: "manual",
    colorIndex: null,
  };
  openSubView("editor");
}

function openEditFromDetail() {
  const item = detailItem.value;
  if (!item) return;
  const baseId = item.baseId || item.id;
  const base = bases.value.find(b => b.id === baseId);
  if (!base) return;
  detailSheetOpen.value = false;
  detailItem.value = null;
  editorDraft.value = {
    id: base.id,
    course: base.course,
    teacher: base.teacher || "",
    location: base.location || "",
    note: base.note || "",
    weekday: base.weekday,
    startSection: base.startSection,
    endSection: base.endSection,
    weeks: base.weeks || "",
    source: base.source || "manual",
    colorIndex: Number.isInteger(base.colorIndex) ? base.colorIndex : null,
  };
  openSubView("editor");
}

function onEditorSaved(msg) {
  closeSubView();
  setFeedback(msg || "课程已保存 ✓");
}

function onEditorDeleted() {
  closeSubView();
  setFeedback("已删除课程");
}
</script>

<style>
.app-root {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  position: relative;
}
.page {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background-color: transparent;
  display: flex;
  flex-direction: column;
  padding-top: max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px));
}
.subview-overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  background-color: var(--kb-bg-page);
  background-image: var(--kb-bg-image);
  transform: translateX(100%);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.subview-overlay.open {
  transform: translateX(0);
}
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 28rpx 16rpx;
}
.week-trigger {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
}
.week-main-row {
  display: flex;
  align-items: baseline;
  gap: 14rpx;
}
.week-num {
  font-size: 40rpx;
  font-weight: 600;
  color: var(--kb-text-main);
  letter-spacing: 0;
}
.week-today {
  font-size: 28rpx;
  font-weight: 500;
  color: var(--kb-text-sub);
}
.back-pill {
  font-size: 26rpx;
  font-weight: 500;
  color: var(--kb-accent);
  transition: opacity 0.14s ease;
}
.back-pill:active {
  opacity: 0.5;
}
.week-sub-row { display: flex; align-items: center; margin-top: 10rpx; }
.week-dates { font-size: 22rpx; color: var(--kb-text-sub); }
.ver-sub {
  font-size: 18rpx;
  color: var(--kb-text-muted);
  opacity: 0.56;
  margin-left: 10rpx;
}
.top-actions {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-right: -8rpx;
}
.icon-btn {
  position: relative;
  width: 74rpx;
  height: 74rpx;
  border-radius: 50%;
  color: var(--kb-text-main);
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon-btn:active { background: var(--kb-bg-subtle); }
.top-upd-dot {
  position: absolute;
  top: 14rpx;
  right: 14rpx;
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--kb-danger);
  box-shadow: 0 0 0 3rpx var(--kb-bg-page);
}

.week-drawer-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 45;
  background: rgba(10, 15, 26, 0.24);
  padding-top: calc(max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px)) + 140rpx);
  opacity: 0;
  transition: opacity 0.2s ease;
}
.week-drawer-mask.open {
  opacity: 1;
}
.week-drawer {
  margin: 0 24rpx;
  background: var(--kb-bg-modal, var(--kb-bg-surface));
  border: 1rpx solid var(--kb-border);
  border-radius: 26rpx;
  padding: 22rpx;
  box-shadow: var(--kb-shadow);
  transform: translateY(-16rpx);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.week-drawer-mask.open .week-drawer {
  transform: translateY(0);
}
.drawer-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx; }
.drawer-title { font-size: 24rpx; color: var(--kb-text-sub); font-weight: 600; }
.drawer-back { font-size: 24rpx; color: var(--kb-accent); font-weight: 600; }
.week-grid { display: flex; flex-wrap: wrap; gap: 10rpx; }
.week-chip {
  width: 72rpx;
  height: 58rpx;
  border-radius: 14rpx;
  background: var(--kb-bg-subtle);
  color: var(--kb-text-sub);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 600;
}
.week-chip.current { border: 2rpx solid var(--kb-accent); color: var(--kb-accent); }
.week-chip.active { background: var(--kb-accent); color: var(--kb-accent-fg); }

.schedule-stage {
  flex: 1;
  height: 0;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
}
.empty-canvas-hint {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 48rpx 120rpx;
  opacity: 1;
  transition: opacity 0.16s ease;
}
.empty-canvas-hint.hidden {
  opacity: 0;
}
.empty-canvas-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
}
.empty-canvas-copy {
  font-size: 25rpx;
  color: var(--kb-text-muted);
  letter-spacing: 0.8rpx;
}
.empty-import-pill {
  pointer-events: auto;
  height: 70rpx;
  padding: 0 42rpx;
  border-radius: 99rpx;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  -webkit-backdrop-filter: blur(18px) saturate(190%);
  backdrop-filter: blur(18px) saturate(190%);
  border: 1rpx solid var(--kb-glass-border);
  box-shadow: var(--kb-glass-rim);
  color: var(--kb-accent);
  font-size: 26rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease;
}
.empty-canvas-hint.hidden .empty-import-pill {
  pointer-events: none;
}
.empty-import-pill:active {
  transform: scale(0.96);
  opacity: 0.82;
}

/* 横滑周视图 */
.week-swiper { flex: 1; height: 0; min-height: 0; }
.week-slide { height: 100%; }
.slide-inner { height: 100%; display: flex; flex-direction: column; }

.day-header {
  display: flex;
  align-items: stretch;
  padding: 6rpx 8rpx 12rpx;
}
.axis-spacer {
  width: 74rpx;
  padding: 0 8rpx 6rpx 0;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.axis-origin {
  width: 10rpx;
  height: 10rpx;
  border-radius: 2rpx;
  background: var(--kb-accent);
  box-shadow: 0 0 10rpx var(--kb-accent);
  transform: rotate(45deg);
  opacity: 0.36;
  animation: axis-breathe 5.2s ease-in-out infinite;
}
@keyframes axis-breathe {
  0%, 100% { opacity: 0.24; }
  50% { opacity: 0.56; }
}
@media (prefers-reduced-motion: reduce) {
  .axis-origin { animation: none; opacity: 0.38; }
}
.day-col-head {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2rpx 0 0;
}
.day-name {
  font-size: 20rpx;
  font-weight: 500;
  color: var(--kb-text-muted);
  line-height: 1.15;
}
.day-date {
  font-size: 24rpx;
  font-weight: 500;
  color: var(--kb-text-sub);
  line-height: 1.15;
  margin-top: 8rpx;
  font-variant-numeric: tabular-nums;
}
.today-dot {
  width: 7rpx;
  height: 7rpx;
  border-radius: 50%;
  margin-top: 6rpx;
  background: transparent;
}
.today-dot.show {
  background: var(--kb-accent);
  box-shadow: 0 0 8rpx var(--kb-accent);
}
.day-col-head.today .day-name {
  color: var(--kb-accent);
  opacity: 0.92;
}
.day-col-head.today .day-date {
  color: var(--kb-accent);
  font-weight: 600;
}

.grid-scroll { flex: 1; height: 0; min-height: 0; }
.grid-body { position: relative; display: flex; padding: 12rpx 8rpx 10rpx; }
.sec-axis { width: 74rpx; padding-right: 8rpx; flex-shrink: 0; }
.sec-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 5rpx 0 4rpx;
  font-variant-numeric: tabular-nums;
}
.sec-idx {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--kb-text-main);
  line-height: 1;
  margin-bottom: auto;
}
.sec-times { display: flex; flex-direction: column; align-items: center; gap: 3rpx; }
.sec-t {
  font-size: 18rpx;
  color: var(--kb-text-muted);
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2rpx;
}

.day-col { flex: 1; position: relative; border-radius: 12rpx; }
.course-wrap { position: absolute; padding: 0 2.5rpx; z-index: 2; }
.course-card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 16rpx;
  border: 1rpx solid var(--kb-card-border);
  background-image: var(--kb-card-glaze);
  box-shadow: var(--kb-card-shadow, var(--kb-rim-top));
  padding: 8rpx 5rpx 7rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  text-align: center;
  overflow: hidden;
  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease;
}
.course-card:active {
  transform: scale(0.96);
  opacity: 0.88;
}
.c-name-wrap {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  overflow: hidden;
}

.card-nonweek {
  background-color: var(--kb-bg-nonweek);
  background-image: none;
  color: var(--kb-text-nonweek);
  border: 1rpx dashed var(--kb-border-strong);
  box-shadow: none;
  opacity: 0.62;
}
.card-adjusted { border: 1.5rpx dashed var(--kb-warn-border); }
.card-event { border-style: dotted; }
.card-conflict { border: 2rpx solid var(--kb-danger); }

.c-event-tag {
  font-size: 15rpx;
  line-height: 1.1;
  padding: 2rpx 8rpx;
  border-radius: 99rpx;
  border: 1rpx solid currentColor;
  opacity: 0.78;
  margin-bottom: 3rpx;
  flex-shrink: 0;
  letter-spacing: 0.5rpx;
}

.corner-dot {
  position: absolute;
  top: 6rpx;
  right: 6rpx;
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  z-index: 3;
}
.dot-adj { background: var(--kb-warn-border); }
.dot-conflict { background: var(--kb-danger); }

.c-title {
  font-size: 20.5rpx;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.2rpx;
  word-break: break-all;
  max-height: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-box-orient: vertical;
}
.c-loc {
  font-size: 16rpx;
  opacity: 0.78;
  line-height: 1.15;
  word-break: break-all;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.ai-scrim {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 25;
  background: var(--kb-scrim-bg);
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.ai-scrim.open {
  opacity: 1;
}

.bottom-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  padding: 0 20rpx calc(18rpx + env(safe-area-inset-bottom, 0px));
  pointer-events: none;
  transition: bottom 0.16s cubic-bezier(0.22, 1, 0.36, 1), padding-bottom 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.bottom-dock.kb-up {
  padding-bottom: 14rpx;
}
.dock-interactive { pointer-events: auto; }
.dock-center { display: flex; justify-content: center; }

.undo-pill {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  -webkit-backdrop-filter: blur(20px) saturate(175%);
  backdrop-filter: blur(20px) saturate(175%);
  color: var(--kb-text-main);
  box-shadow: var(--kb-glass-rim);
  border: 1rpx solid var(--kb-glass-border);
  border-radius: 99rpx;
  padding: 10rpx 20rpx 10rpx 24rpx;
  margin: 0 auto 12rpx;
  width: 686rpx;
  font-size: 22rpx;
}
.undo-right { display: flex; align-items: center; gap: 18rpx; }
.undo-action { font-weight: 700; color: var(--kb-accent); }
.pill-close { font-size: 26rpx; color: var(--kb-text-muted); padding: 0 4rpx; line-height: 1; }
.feedback-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  -webkit-backdrop-filter: blur(20px) saturate(175%);
  backdrop-filter: blur(20px) saturate(175%);
  color: var(--kb-text-main);
  box-shadow: var(--kb-glass-rim);
  border: 1rpx solid var(--kb-glass-border);
  border-radius: 99rpx;
  padding: 10rpx 20rpx 10rpx 24rpx;
  margin: 0 auto 12rpx;
  width: 686rpx;
  font-size: 22rpx;
  gap: 12rpx;
}
.feedback-bar.err { background: var(--kb-danger-bg); color: var(--kb-danger); border-color: rgba(201, 54, 43, 0.25); }
.fb-text { flex: 1; }
.fb-link { font-weight: 700; color: var(--kb-accent); }

/* A2 轻盈液态玻璃（Liquid Glass）灵动胶囊 */
.island-capsule {
  position: relative;
  width: 248rpx;
  height: 58rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  -webkit-backdrop-filter: blur(18px) saturate(210%) brightness(1.06);
  backdrop-filter: blur(18px) saturate(210%) brightness(1.06);
  border: 1rpx solid var(--kb-glass-border);
  border-radius: 99rpx;
  box-shadow: var(--kb-glass-rim);
  overflow: hidden;
  transition:
    width 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease,
    box-shadow 0.22s ease,
    transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
}
.island-capsule:not(.expanded):active {
  transform: scale(0.96);
}
.island-capsule.expanded {
  width: 686rpx;
  height: 68rpx;
  justify-content: space-between;
  gap: 12rpx;
  padding: 6rpx 8rpx 6rpx 24rpx;
}
.island-capsule.focused {
  border-color: var(--kb-glass-focus-border);
  box-shadow: var(--kb-glass-focus-ring);
}
.ai-spark {
  font-size: 21rpx;
  color: var(--kb-accent);
  opacity: 0.92;
  flex-shrink: 0;
}
.island-hint {
  font-size: 22.5rpx;
  font-weight: 500;
  letter-spacing: 0.4rpx;
  color: var(--kb-text-main);
  opacity: 0.84;
  white-space: nowrap;
}
.ai-input-row {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10rpx;
  opacity: 0;
  transform: translateX(8rpx);
  transition:
    opacity 0.16s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.ai-input-row.show {
  opacity: 1;
  transform: translateX(0);
}
.ai-input {
  flex: 1;
  min-width: 0;
  font-size: 25rpx;
  height: 52rpx;
  line-height: 52rpx;
  padding: 0 4rpx;
  color: var(--kb-text-main);
}
@supports (-webkit-touch-callout: none) {
  .ai-input,
  .follow-input {
    font-size: 16px;
  }
}
.send-circle {
  width: 50rpx;
  height: 50rpx;
  border-radius: 50%;
  background: var(--kb-glass-btn-bg);
  color: var(--kb-text-sub);
  border: 1rpx solid var(--kb-glass-border);
  box-shadow: inset 0 1rpx 0 rgba(255, 255, 255, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.12s cubic-bezier(0.22, 1, 0.36, 1);
}
.send-circle:active {
  transform: scale(0.91);
}
.send-circle.ready {
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0) 55%), var(--kb-accent);
  color: var(--kb-accent-fg);
  border-color: rgba(255, 255, 255, 0.32);
  box-shadow: inset 0 1rpx 0 rgba(255, 255, 255, 0.45), 0 4rpx 12rpx rgba(0, 0, 0, 0.14);
}
.send-circle.busy { opacity: 0.55; }
.arrow-up {
  position: relative;
  width: 22rpx;
  height: 24rpx;
}
.arrow-up::before {
  content: "";
  position: absolute;
  left: 4.5rpx;
  top: 4rpx;
  width: 11rpx;
  height: 11rpx;
  border-left: 3rpx solid currentColor;
  border-top: 3rpx solid currentColor;
  transform: rotate(45deg);
}
.arrow-up::after {
  content: "";
  position: absolute;
  left: 9.5rpx;
  top: 4rpx;
  width: 3rpx;
  height: 18rpx;
  background: currentColor;
  border-radius: 2rpx;
}
.busy-dots { font-size: 20rpx; font-weight: 700; letter-spacing: 1rpx; }

.send-btn {
  background: var(--kb-accent);
  color: var(--kb-accent-fg);
  font-size: 23rpx;
  font-weight: 600;
  border-radius: 99rpx;
  padding: 0 24rpx;
  height: 54rpx;
  line-height: 54rpx;
  margin: 0;
}
.send-btn[disabled] { opacity: 0.5; }

.modal-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.16);
  -webkit-backdrop-filter: blur(1.5px);
  backdrop-filter: blur(1.5px);
  z-index: 99;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;
}
.modal-mask.open {
  opacity: 1;
}
.sheet-card {
  width: 100%;
  max-height: 82vh;
  overflow-y: auto;
  background: var(--kb-bg-modal, var(--kb-bg-surface));
  border-top: 1rpx solid var(--kb-top-edge, transparent);
  border-radius: 40rpx 40rpx 0 0;
  padding: 20rpx 36rpx calc(44rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -10rpx 36rpx rgba(15, 23, 42, 0.08);
  transform: translateY(100%);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.modal-mask.open .sheet-card {
  transform: translateY(0);
}
.detail-sheet { padding-top: 20rpx; }
.grab-bar {
  width: 58rpx;
  height: 6rpx;
  border-radius: 99rpx;
  background: var(--kb-border-strong);
  opacity: 0.65;
  margin: 0 auto 24rpx;
}
.ai-eyebrow {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 0.6rpx;
  color: var(--kb-accent);
  margin-bottom: 10rpx;
}
.ai-sheet-title {
  font-size: 35rpx;
  line-height: 1.3;
}
.ai-confirm-head {
  padding-bottom: 24rpx;
  margin-bottom: 26rpx;
}
.ai-bar-accent {
  background-color: var(--kb-accent);
  color: var(--kb-accent);
}
.ai-confirm-rows {
  gap: 24rpx;
}
.ai-revert-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 4rpx 0 8rpx;
}
.ai-revert-line {
  font-size: 28rpx;
  color: var(--kb-text-main);
  line-height: 1.5;
}
.ai-query-text {
  display: block;
  margin-top: 10rpx;
  font-size: 29rpx;
  color: var(--kb-text-main);
  line-height: 1.65;
}
.ai-sheet-actions {
  margin-top: 34rpx;
  gap: 20rpx;
}
.btn.ai-btn-cancel {
  height: 72rpx;
  line-height: 70rpx;
  border-radius: 99rpx;
  background: transparent;
  border: 1.5rpx solid var(--kb-border-strong);
  color: var(--kb-text-sub);
  font-size: 26.5rpx;
  font-weight: 500;
  letter-spacing: 0.6rpx;
}
.btn.ai-btn-ok {
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 99rpx;
  background: linear-gradient(162deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0) 58%), var(--kb-accent);
  color: var(--kb-accent-fg);
  font-size: 26.5rpx;
  font-weight: 600;
  letter-spacing: 0.8rpx;
  box-shadow: inset 0 1rpx 0 rgba(255, 255, 255, 0.36), 0 6rpx 16rpx rgba(15, 23, 42, 0.08);
}
.btn.ai-btn-cancel:active,
.btn.ai-btn-ok:active {
  transform: scale(0.97);
  opacity: 0.88;
}
.sheet-title { font-size: 32rpx; font-weight: 700; color: var(--kb-text-main); display: block; }
.sheet-desc { font-size: 27rpx; color: var(--kb-text-sub); margin: 14rpx 0 22rpx; display: block; line-height: 1.55; }
.cand-list { display: flex; flex-direction: column; gap: 14rpx; margin: 22rpx 0 28rpx; }
.cand-item {
  background: var(--kb-bg-subtle);
  border-radius: 20rpx;
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  transition: transform 0.12s ease, opacity 0.12s ease;
}
.cand-item:active { transform: scale(0.985); opacity: 0.85; }
.cand-name { font-size: 28rpx; font-weight: 600; color: var(--kb-text-main); }
.cand-meta { font-size: 23rpx; color: var(--kb-text-sub); }
.conflict-warn {
  background: var(--kb-warn-bg);
  color: var(--kb-warn-fg);
  border-radius: 18rpx;
  padding: 16rpx 20rpx;
  font-size: 24rpx;
  line-height: 1.5;
  margin-top: 24rpx;
}
.follow-pill {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 8rpx 8rpx 8rpx 24rpx;
  border-radius: 99rpx;
  background: var(--kb-bg-input);
  border: 1rpx solid var(--kb-border);
}
.follow-input {
  flex: 1;
  min-width: 0;
  background: transparent;
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 6rpx;
  font-size: 26rpx;
  color: var(--kb-text-main);
}
.detail-sheet {
  padding: 20rpx 36rpx calc(48rpx + env(safe-area-inset-bottom, 0px));
}
.detail-sheet .grab-bar {
  margin-bottom: 28rpx;
}
.detail-head {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding-bottom: 28rpx;
  border-bottom: 1rpx solid var(--kb-border);
  margin-bottom: 30rpx;
}
.detail-bar {
  width: 10rpx;
  height: 36rpx;
  border-radius: 99rpx;
  background-color: currentColor;
  flex-shrink: 0;
}
.detail-title-txt {
  flex: 1;
  min-width: 0;
  font-size: 35rpx;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail-event-tag {
  flex-shrink: 0;
  font-size: 21rpx;
  font-weight: 600;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  border: 1rpx solid var(--kb-border);
  padding: 4rpx 14rpx;
  border-radius: 99rpx;
}

.detail-hero {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
  padding: 4rpx 4rpx 6rpx;
}
.detail-line { display: flex; align-items: center; gap: 22rpx; min-height: 44rpx; }
.d-ico-box { width: 36rpx; height: 36rpx; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: var(--kb-text-muted); }
.d-ico-cal {
  width: 26rpx;
  height: 24rpx;
  border: 2.5rpx solid var(--kb-text-muted);
  border-radius: 6rpx;
  border-top-width: 7rpx;
}
.d-ico-pin {
  position: relative;
  width: 22rpx;
  height: 22rpx;
  border: 2.5rpx solid var(--kb-text-muted);
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  margin-top: -4rpx;
}
.d-ico-pin::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6rpx;
  height: 6rpx;
  border-radius: 50%;
  background: var(--kb-text-muted);
  transform: translate(-50%, -50%);
}
.d-ico-clk {
  width: 26rpx;
  height: 26rpx;
  border: 2.5rpx solid var(--kb-text-muted);
  border-radius: 50%;
  position: relative;
}
.d-ico-clk::after {
  content: "";
  position: absolute;
  left: 9.5rpx;
  top: 5rpx;
  width: 6.5rpx;
  height: 7.5rpx;
  border-left: 2.5rpx solid var(--kb-text-muted);
  border-bottom: 2.5rpx solid var(--kb-text-muted);
}
.d-ico-note {
  width: 22rpx;
  height: 26rpx;
  border: 2.5rpx solid var(--kb-text-muted);
  border-radius: 5rpx;
}
.d-time-wrap { flex: 1; display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 14rpx; font-variant-numeric: tabular-nums; }
.d-val-main { font-size: 29rpx; font-weight: 500; color: var(--kb-text-main); line-height: 1.45; }
.d-val-main.ph { color: var(--kb-text-muted); font-weight: 400; }
.d-val-dim { font-size: 27rpx; color: var(--kb-text-muted); font-weight: 400; white-space: nowrap; font-variant-numeric: tabular-nums; }
.d-val-note { flex: 1; font-size: 27rpx; color: var(--kb-text-sub); line-height: 1.5; }

.detail-actions {
  margin-top: 42rpx;
  gap: 18rpx;
}
.detail-btn-edit {
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 22rpx;
  background: var(--kb-bg-subtle);
  color: var(--kb-text-main);
  font-size: 29rpx;
}
.detail-btn-stop {
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 22rpx;
  background: var(--kb-warn-bg);
  color: var(--kb-warn-fg);
  font-size: 29rpx;
}

.field-label { font-size: 23rpx; color: var(--kb-text-sub); font-weight: 600; }
.sheet-actions { display: flex; gap: 16rpx; }
.flex1 { flex: 1; }
.full { width: 100%; }
.btn { font-size: 27rpx; font-weight: 600; border-radius: 16rpx; height: 78rpx; line-height: 78rpx; padding: 0 24rpx; margin: 0; }
.btn.primary { background: var(--kb-accent); color: var(--kb-accent-fg); }
.btn.ghost { background: var(--kb-bg-subtle); color: var(--kb-text-main); }
.btn.danger { background: var(--kb-danger-bg); color: var(--kb-danger); }

/* CLess 自适应深浅开屏层（静态玻璃展台 + 两拍接力 + 纯淡出切入） */
.splash-overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 120;
  background-color: var(--kb-bg-page);
  background-image: var(--kb-bg-image);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: calc(max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px)) + 20rpx) 48rpx calc(60rpx + env(safe-area-inset-bottom, 0px));
  opacity: 1;
  transition: opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}
.splash-overlay.leave {
  opacity: 0;
  pointer-events: none;
}
.splash-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: -64rpx;
}
.splash-logo-wrap {
  width: 152rpx;
  height: 152rpx;
  border-radius: 40rpx;
  background: var(--kb-glass-sheen), var(--kb-glass-bg);
  border: 1rpx solid var(--kb-glass-border);
  box-shadow: var(--kb-glass-rim);
  display: flex;
  align-items: center;
  justify-content: center;
}
.splash-logo-img {
  width: 104rpx;
  height: 104rpx;
}
.splash-text-group {
  margin-top: 34rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  opacity: 0;
  animation: splash-fade-in 0.36s ease-out 0.96s forwards;
}
.splash-wordmark {
  font-size: 58rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: var(--kb-text-main);
  line-height: 1.1;
}
.splash-tagline {
  margin-top: 22rpx;
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}
.splash-slogan {
  font-size: 25rpx;
  letter-spacing: 3rpx;
  color: var(--kb-text-muted);
}
.splash-slogan-less {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--kb-accent);
  letter-spacing: 0.5rpx;
}
@keyframes splash-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
