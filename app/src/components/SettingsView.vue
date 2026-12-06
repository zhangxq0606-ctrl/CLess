<template>
  <view class="sv-subpage">
    <view class="sub-topbar">
      <view class="sub-left" @click="onBackClick">
        <text class="sub-back-ico">‹</text>
        <text class="sub-title">设置</text>
      </view>
    </view>

    <!-- 主设置页：7 行 3 组极净目录（常驻保留滚动位） -->
    <scroll-view class="sub-scroll" scroll-y>
      <view class="sub-body">
        <text class="sec-lbl first">课表核心</text>
        <view class="sv-row tap-row" @click="openSubPanel('term')">
          <view class="ico-box acc"><view class="kb-ico kb-ico-cal"></view></view>
          <text class="row-title">学期与周次</text>
          <text class="row-val">第 {{ currentWeek }} 周 · {{ settings.totalWeeks }} 周</text>
          <text class="row-chev">›</text>
        </view>
        <view class="sv-row tap-row" @click="openSubPanel('times')">
          <view class="ico-box acc"><view class="kb-ico kb-ico-clock"></view></view>
          <text class="row-title">节数与作息</text>
          <text class="row-val">{{ settings.sectionsCount }} 节 · {{ settings.sections[0]?.start || "08:00" }} 起</text>
          <text class="row-chev">›</text>
        </view>
        <view class="sv-row tap-row nb" @click="openSubPanel('display')">
          <view class="ico-box acc"><view class="kb-ico kb-ico-eye"></view></view>
          <text class="row-title">课表显示</text>
          <text class="row-val">{{ displaySummary }}</text>
          <text class="row-chev">›</text>
        </view>

        <text class="sec-lbl">外观与智能</text>
        <view class="sv-row tap-row" @click="openSubPanel('theme')">
          <view class="ico-box">
            <view class="theme-duo" :style="{ background: currentLightMeta.swatch }">
              <view class="theme-duo-half" :style="{ background: currentDarkMeta.swatch }"></view>
            </view>
          </view>
          <text class="row-title">主题皮肤</text>
          <text class="row-val">{{ currentThemeName }}</text>
          <text class="row-chev">›</text>
        </view>
        <view class="sv-row tap-row nb" @click="openSubPanel('ai')">
          <view class="ico-box acc"><view class="kb-ico kb-ico-spark"></view></view>
          <text class="row-title">AI 接口与密钥</text>
          <text class="row-val" :class="{ muted: !settings.aiConfig?.apiKey }">{{ aiStatusLabel }}</text>
          <text class="row-chev">›</text>
        </view>

        <text class="sec-lbl">数据与其他</text>
        <view class="sv-row tap-row" @click="openCoursesPanel('courses')">
          <view class="ico-box"><view class="kb-ico kb-ico-list"></view></view>
          <text class="row-title">课程与调课</text>
          <text class="row-chev">›</text>
        </view>
        <view class="sv-row tap-row nb" @click="openSubPanel('about')">
          <view class="ico-box acc">
            <view class="cless-mark cless-mark-xs">
              <view class="cless-mark-arc"></view>
              <view class="cless-mark-diamond"></view>
            </view>
          </view>
          <text class="row-title">关于 CLess</text>
          <view class="ab-entry-right">
            <view v-if="updateInfo && updateInfo.hasUpdate" class="ab-dot"></view>
            <text class="row-val">{{ APP_VERSION }}</text>
          </view>
          <text class="row-chev">›</text>
        </view>

        <!-- 底部极淡 CLess 品牌署名 -->
        <view class="sv-brand-foot" @click="openSubPanel('about')">
          <view class="sv-brand-row">
            <view class="cless-mark cless-mark-sm">
              <view class="cless-mark-arc"></view>
              <view class="cless-mark-diamond"></view>
            </view>
            <text class="sv-brand-name kb-serif">CLess</text>
          </view>
          <text class="sv-brand-sub">课表本该如此 Less</text>
        </view>
      </view>
    </scroll-view>

    <!-- 二级设置滑入层 -->
    <view v-if="subPanel" class="sv-panel-overlay" :class="{ open: panelOpen }">
      <view class="sub-topbar">
        <view class="sub-left" @click="closeSubPanel">
          <text class="sub-back-ico">‹</text>
          <text class="sub-title">{{ pageTitle }}</text>
        </view>
        <view
          v-if="subPanel === 'courses' && courseTab === 'courses'"
          class="cm-top-ico-btn"
          :class="{ active: courseSearchOpen }"
          @click="toggleCourseSearch"
        >
          <view class="kb-ico kb-ico-search"></view>
        </view>
      </view>

      <!-- 二级页 1：学期与周次（全自绘主题滚轮，零系统弹窗） -->
      <scroll-view v-if="subPanel === 'term'" class="sub-scroll" scroll-y>
        <view class="sub-body">
          <view class="sv-row tap-row" @click="openDateSheet">
            <text class="row-title">开学时间（第 1 周周一）</text>
            <text class="row-val-act">{{ settings.startDate }} ›</text>
          </view>
          <view class="sv-row tap-row" @click="openWeekSheet">
            <text class="row-title">校准当前周</text>
            <text class="row-val-act">第 {{ currentWeek }} 周 ›</text>
          </view>
          <view class="sv-row nb">
            <text class="row-title">学期总周数</text>
            <view class="stepper">
              <view class="step-btn" @click="changeTotalWeeks(-1)">−</view>
              <text class="step-val">{{ settings.totalWeeks }} 周</text>
              <view class="step-btn" @click="changeTotalWeeks(1)">+</view>
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- 二级页 2：节数与作息（方案 3 极简 4 行 + 方案 1 去框排全天弹窗） -->
      <scroll-view v-else-if="subPanel === 'times'" class="sub-scroll" scroll-y>
        <view class="sub-body">
          <view class="sv-row">
            <text class="row-title">每日节数</text>
            <view class="stepper">
              <view class="step-btn" @click="changeSectionsCount(-1)">−</view>
              <text class="step-val">{{ settings.sectionsCount }} 节</text>
              <view class="step-btn" @click="changeSectionsCount(1)">+</view>
            </view>
          </view>
          <text v-if="higherSectionWarn" class="hint-warn">{{ higherSectionWarn }}</text>

          <view class="sv-row tap-row" @click="toggleFixedDuration(!ruleForm.fixedDuration)">
            <view class="row-col">
              <text class="row-title">固定每节时长</text>
              <view v-if="ruleForm.fixedDuration" class="row-sub-line">
                <text class="row-sub">改开始自动推算</text>
                <text class="dur-chip" @click.stop="openValModal('classDuration')">{{ ruleForm.classDuration }} 分钟 ›</text>
              </view>
              <text v-else class="row-sub">已自由放开各节下课时间</text>
            </view>
            <view class="kb-switch" :class="{ on: ruleForm.fixedDuration }"><view class="kb-knob"></view></view>
          </view>

          <view class="sv-row tap-row" @click="openRuleSheet">
            <view class="row-col">
              <text class="row-title">按规律一键排全天</text>
              <text class="row-sub">{{ ruleBriefSummary }}</text>
            </view>
            <text class="row-val-act">设置 ›</text>
          </view>

          <!-- 默认折叠：灵活微调各节起止时间 -->
          <view class="sv-row tap-row" :class="{ nb: !sectionsOpen }" @click="sectionsOpen = !sectionsOpen">
            <view class="row-col">
              <text class="row-title">微调各节起止时间</text>
              <text class="row-sub">{{ currentSectionsSummary }}</text>
            </view>
            <text class="row-val-act">{{ sectionsOpen ? "收起 ▴" : "展开 ▾" }}</text>
          </view>

          <view v-if="sectionsOpen" class="sec-groups-wrap">
            <template v-for="grp in groupedSections" :key="grp.key">
              <text class="sec-sub-lbl">{{ grp.label }}</text>
              <view
                v-for="(sec, sIdx) in grp.items"
                :key="sec.index"
                class="sv-row st-row"
                :class="{ nb: sIdx === grp.items.length - 1 }"
              >
                <text class="row-title">第 {{ sec.index }} 节</text>
                <view class="st-time-pair">
                  <view class="time-pill" @click="openSectionTimePicker(sec.index - 1, 'start')">{{ sec.start }}</view>
                  <text class="time-sep">-</text>
                  <view
                    class="time-pill"
                    :class="{ auto: ruleForm.fixedDuration }"
                    @click="onEndPillTap(sec.index - 1)"
                  >
                    {{ sec.end }}
                  </view>
                </view>
              </view>
            </template>
          </view>
        </view>
      </scroll-view>

      <!-- 二级页 3：课表显示 -->
      <scroll-view v-else-if="subPanel === 'display'" class="sub-scroll" scroll-y>
        <view class="sub-body">
          <view class="sv-row tap-row" @click="store.updateSettings({ showSaturday: !settings.showSaturday })">
            <text class="row-title">显示周六</text>
            <view class="kb-switch" :class="{ on: settings.showSaturday }"><view class="kb-knob"></view></view>
          </view>
          <view class="sv-row tap-row" @click="store.updateSettings({ showSunday: !settings.showSunday })">
            <text class="row-title">显示周日</text>
            <view class="kb-switch" :class="{ on: settings.showSunday }"><view class="kb-knob"></view></view>
          </view>
          <view class="sv-row tap-row nb" @click="store.updateSettings({ showNonCurrentWeek: !settings.showNonCurrentWeek })">
            <view class="row-col">
              <text class="row-title">显示非本周课程</text>
              <text class="row-sub">以灰色浅显展示其他周次才上的课</text>
            </view>
            <view class="kb-switch" :class="{ on: settings.showNonCurrentWeek }"><view class="kb-knob"></view></view>
          </view>
        </view>
      </scroll-view>

      <!-- 二级页 4：主题皮肤 -->
      <scroll-view v-else-if="subPanel === 'theme'" class="sub-scroll" scroll-y>
        <view class="sub-body">
          <text class="sec-lbl first">切换方式</text>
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

          <text class="sec-lbl">浅色皮肤（{{ settings.themeMode === 'dark' ? '浅色时段启用' : '当前槽位' }}）</text>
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

          <text class="sec-lbl">深色皮肤（{{ settings.themeMode === 'light' ? '深色时段启用' : '当前槽位' }}）</text>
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

      <!-- 二级页 5：AI 接口与密钥 -->
      <scroll-view v-else-if="subPanel === 'ai'" class="sub-scroll" scroll-y>
        <view class="sub-body">
          <view class="field-line">
            <text class="field-lbl">API Key</text>
            <input class="line-inp" password :value="aiForm.apiKey" @input="aiForm.apiKey = $event.detail.value" placeholder="sk-..." />
          </view>
          <view class="field-line">
            <text class="field-lbl">接口地址</text>
            <input class="line-inp" :value="aiForm.apiBase" @input="aiForm.apiBase = $event.detail.value" placeholder="https://api.deepseek.com" />
          </view>
          <view class="field-line nb">
            <text class="field-lbl">模型名称</text>
            <input class="line-inp" :value="aiForm.model" @input="aiForm.model = $event.detail.value" placeholder="deepseek-chat" />
          </view>
          <view class="row-actions">
            <button class="btn ghost flex1" @click="saveAiCfg">保存</button>
            <button class="btn primary flex1" :disabled="testingAi" @click="runAiTest">{{ testingAi ? "测试中" : "测试连接" }}</button>
          </view>
        </view>
      </scroll-view>

      <!-- 二级页 6：课程与调课（按课程聚合 + 轻展管理） -->
      <scroll-view v-else-if="subPanel === 'courses'" class="sub-scroll" scroll-y>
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
            <view v-if="courseSearchOpen" class="cm-search-bar">
              <input
                class="cm-search-inp"
                :focus="courseSearchOpen"
                :value="courseQuery"
                @input="courseQuery = $event.detail.value"
                placeholder="搜索课程名或教室"
              />
              <text class="cm-search-cancel" @click="toggleCourseSearch">取消</text>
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

      <!-- 二级页 7：关于 CLess（对标 PodDesk 关于页：品牌、检查更新、更新日志与开源信息） -->
      <scroll-view v-else-if="subPanel === 'about'" class="sub-scroll" scroll-y>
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

          <text class="sec-lbl first">版本与体验</text>
          <view class="sv-row tap-row" @click="handleCheckUpdate">
            <text class="row-title">检查更新</text>
            <view class="ab-entry-right">
              <view v-if="updateInfo && updateInfo.hasUpdate" class="ab-dot"></view>
              <text class="row-val" :class="{ acc: updateInfo && updateInfo.hasUpdate }">
                {{ checkingUpdate ? "检查中…" : updateStatusText }}
              </text>
            </view>
            <text class="row-chev">›</text>
          </view>
          <view class="sv-row tap-row" :class="{ nb: isAndroid }" @click="openChangelogSheet">
            <text class="row-title">更新日志</text>
            <text class="row-val">{{ APP_VERSION }}</text>
            <text class="row-chev">›</text>
          </view>
          <!-- #ifndef APP-PLUS -->
          <view class="sv-row tap-row nb" @click="store.updateSettings({ showSplash: settings.showSplash === false })">
            <view class="row-col">
              <text class="row-title">启动开屏动画</text>
              <text class="row-sub">打开网页版时展示品牌入场动效</text>
            </view>
            <view class="kb-switch" :class="{ on: settings.showSplash !== false }"><view class="kb-knob"></view></view>
          </view>
          <!-- #endif -->

          <text class="sec-lbl">开源与支持</text>
          <view class="sv-row tap-row" @click="openExternalUrl(SITE_URL)">
            <text class="row-title">官方网站</text>
            <text class="row-val">cless.captainxq.me</text>
            <text class="row-chev">›</text>
          </view>
          <view class="sv-row tap-row" @click="openExternalUrl(REPO_URL)">
            <text class="row-title">开源仓库</text>
            <text class="row-val">GitHub</text>
            <text class="row-chev">›</text>
          </view>
          <view class="sv-row tap-row nb" @click="openExternalUrl(ISSUES_URL)">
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
    </view>

    <!-- 底部抽屉：按规律一键排全天（方案 1 去框纯行流样式） -->
    <view v-if="ruleSheetMounted" class="sv-sheet-mask rule-mask" :class="{ open: ruleSheetOpen }" @click="closeRuleSheet">
      <view class="sv-sheet" @click.stop>
        <view class="sv-ps-head">
          <view class="sv-ps-spacer"></view>
          <text class="sv-ps-title">按规律排全天作息</text>
          <view class="sv-ps-close" @click="closeRuleSheet">×</view>
        </view>
        <view class="sv-row tap-row" @click="openRuleTimePicker('morningStart', '上午开课时间')">
          <text class="row-title">上午开课（第 1 节）</text>
          <text class="row-val-act">{{ ruleForm.morningStart }} ›</text>
        </view>
        <view class="sv-row tap-row" @click="openRuleTimePicker('afternoonStart', `下午第 ${afternoonStartSec} 节开课`)">
          <text class="row-title">下午开课（第 {{ afternoonStartSec }} 节）</text>
          <text class="row-val-act">{{ ruleForm.afternoonStart }} ›</text>
        </view>
        <view v-if="hasEveningSections" class="sv-row tap-row" @click="openRuleTimePicker('eveningStart', `晚上第 ${eveningStartSec} 节开课`)">
          <text class="row-title">晚上开课（第 {{ eveningStartSec }} 节）</text>
          <text class="row-val-act">{{ ruleForm.eveningStart }} ›</text>
        </view>
        <view class="sv-row tap-row" @click="openValModal('breakDuration')">
          <text class="row-title">普通课间</text>
          <text class="row-val-act">{{ ruleForm.breakDuration }} 分钟 ›</text>
        </view>
        <view class="sv-row tap-row nb" @click="openValModal('longBreakAfterMorning2')">
          <text class="row-title">第 2、{{ afternoonStartSec + 1 }} 节后大课间</text>
          <text class="row-val-act">{{ ruleForm.longBreakAfterMorning2 === ruleForm.breakDuration ? "同普通" : ruleForm.longBreakAfterMorning2 + " 分钟" }} ›</text>
        </view>
        <text class="rule-preview-line">{{ rulePreviewText }}</text>
        <button class="sv-ps-save" @click="applyTimeRule">应用到全部 {{ settings.sectionsCount }} 节</button>
      </view>
    </view>

    <!-- 统一自绘滚轮弹窗 1：双列时分选择器（模仿参考图，彻底替换绿色表盘） -->
    <view v-if="timeSheet" class="sv-sheet-mask" :class="{ open: timeSheetOpen }" @click="closeTimeSheet">
      <view class="sv-sheet" @click.stop>
        <view class="sv-ps-head">
          <view class="sv-ps-spacer"></view>
          <text class="sv-ps-title">{{ timeSheet.title }}</text>
          <view class="sv-ps-close" @click="closeTimeSheet">×</view>
        </view>
        <text v-if="timeWheelHint" class="sv-ps-sub">{{ timeWheelHint }}</text>
        <picker-view
          class="sv-wheel"
          :value="timeWheelVal"
          @change="onTimeWheelChange"
          :indicator-style="pickerIndicatorStyle"
          :mask-style="pickerMaskStyle"
        >
          <picker-view-column>
            <view v-for="h in HOURS" :key="'h-' + h" class="sv-w-item">{{ h }}</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="m in MINUTES" :key="'m-' + m" class="sv-w-item">{{ m }}</view>
          </picker-view-column>
        </picker-view>
        <button class="sv-ps-save" @click="confirmTimeSheet">保存</button>
      </view>
    </view>

    <!-- 统一自绘滚轮弹窗 2：三列开学日期选择器（彻底替换系统绿日历） -->
    <view v-if="dateSheetOpen" class="sv-sheet-mask" :class="{ open: dateSheetVisible }" @click="closeDateSheet">
      <view class="sv-sheet" @click.stop>
        <view class="sv-ps-head">
          <view class="sv-ps-spacer"></view>
          <text class="sv-ps-title">选择第 1 周周一</text>
          <view class="sv-ps-close" @click="closeDateSheet">×</view>
        </view>
        <picker-view
          class="sv-wheel"
          :value="dateWheelVal"
          @change="onDateWheelChange"
          :indicator-style="pickerIndicatorStyle"
          :mask-style="pickerMaskStyle"
        >
          <picker-view-column>
            <view v-for="y in YEARS" :key="'y-' + y" class="sv-w-item">{{ y }} 年</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="m in MONTHS" :key="'mo-' + m" class="sv-w-item">{{ m }} 月</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="d in dayOptions" :key="'d-' + d" class="sv-w-item">{{ d }} 日</view>
          </picker-view-column>
        </picker-view>
        <button class="sv-ps-save" @click="confirmDateSheet">保存</button>
      </view>
    </view>

    <!-- 统一自绘滚轮弹窗 3：校准当前周选择器 -->
    <view v-if="weekSheetOpen" class="sv-sheet-mask" :class="{ open: weekSheetVisible }" @click="closeWeekSheet">
      <view class="sv-sheet" @click.stop>
        <view class="sv-ps-head">
          <view class="sv-ps-spacer"></view>
          <text class="sv-ps-title">校准当前周</text>
          <view class="sv-ps-close" @click="closeWeekSheet">×</view>
        </view>
        <picker-view
          class="sv-wheel"
          :value="weekWheelVal"
          @change="onWeekWheelChange"
          :indicator-style="pickerIndicatorStyle"
          :mask-style="pickerMaskStyle"
        >
          <picker-view-column>
            <view v-for="w in settings.totalWeeks" :key="'wk-' + w" class="sv-w-item">第 {{ w }} 周</view>
          </picker-view-column>
        </picker-view>
        <button class="sv-ps-save" @click="confirmWeekSheet">保存</button>
      </view>
    </view>

    <!-- 自定义时长/课间分钟调节弹层 -->
    <view v-if="valModal" class="sv-sheet-mask" :class="{ open: valModalOpen }" @click="closeValModal">
      <view class="sv-sheet" @click.stop>
        <view class="sv-ps-head">
          <view class="sv-ps-spacer"></view>
          <text class="sv-ps-title">{{ valModal.title }}</text>
          <view class="sv-ps-close" @click="closeValModal">×</view>
        </view>
        <view class="val-step-box">
          <view class="step-btn lg" @click="stepModalVal(-5)">−5</view>
          <view class="step-btn" @click="stepModalVal(-1)">−</view>
          <text class="val-big">{{ valModal.val }} 分</text>
          <view class="step-btn" @click="stepModalVal(1)">+</view>
          <view class="step-btn lg" @click="stepModalVal(5)">+5</view>
        </view>
        <button class="sv-ps-save" @click="confirmValModal">确定</button>
      </view>
    </view>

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
          <text class="ab-upd-prog-txt">正在下载安装包… {{ downloadPct }}%</text>
        </view>
        <view class="ab-upd-actions">
          <button
            v-if="isAndroid && updateInfo.apkUrl"
            class="sv-ps-save"
            :disabled="downloadingApk"
            @click="startApkUpdate"
          >
            {{ downloadingApk ? `下载中 ${downloadPct}%` : "立即下载安装" }}
          </button>
          <button
            v-else
            class="sv-ps-save"
            @click="refreshWebAppUpdate"
          >
            立即刷新更新
          </button>
          <text
            v-if="isAndroid && (updateInfo.mirrorUrl || updateInfo.releasesUrl)"
            class="ab-upd-alt"
            @click="openExternalUrl(updateInfo.mirrorUrl || updateInfo.releasesUrl)"
          >
            使用备用镜像下载
          </text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onUnmounted } from "vue";
import { useScheduleStore, WEEK_NAMES, APP_VERSION } from "../composables/timetable.js";
import { testAiConnection } from "../composables/ai.js";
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
} from "../composables/updater.js";
import {
  LIGHT_THEMES,
  DARK_THEMES,
  startDateFromCurrentWeek,
  generateSectionsFromRule,
  updateSectionTime,
  formatWeeksText,
  toMinutes,
  fromMinutes,
  clampInt,
} from "../core/schedule.js";

const MODE_OPTIONS = [
  { id: "system", name: "跟随系统" },
  { id: "light", name: "始终浅色" },
  { id: "dark", name: "始终深色" },
];

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const YEARS = Array.from({ length: 9 }, (_, i) => 2024 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const emit = defineEmits(["back"]);
const store = useScheduleStore();
const { settings, bases, adjustments, activeTheme, currentWeek } = store;

const subPanel = ref(null);
const panelOpen = ref(false);
const courseTab = ref("courses");
const sectionsOpen = ref(false);
const courseQuery = ref("");
const testingAi = ref(false);
const isAndroid = isAndroidAppEnv();
const checkingUpdate = ref(false);
const updateInfo = latestUpdateRef;
const updateSheetOpen = ref(false);
const updateSheetVisible = ref(false);
const downloadingApk = ref(false);
const downloadPct = ref(0);
const changelogOpen = ref(false);
const changelogVisible = ref(false);

const ruleForm = ref({ ...settings.value.timeRule });
const aiForm = ref({
  apiKey: settings.value.aiConfig?.apiKey || "",
  apiBase: settings.value.aiConfig?.apiBase || "https://api.deepseek.com",
  model: settings.value.aiConfig?.model || "deepseek-chat",
});

let panelTimer = null;
let sheetTimer = null;
onUnmounted(() => {
  if (panelTimer) clearTimeout(panelTimer);
  if (sheetTimer) clearTimeout(sheetTimer);
  if (ruleSheetTimer) clearTimeout(ruleSheetTimer);
});

const pickerMaskStyle = computed(() => activeTheme.value.isDark
  ? "background-image: linear-gradient(180deg, rgba(20,26,43,0.92), rgba(20,26,43,0.16)), linear-gradient(0deg, rgba(20,26,43,0.92), rgba(20,26,43,0.16));"
  : "background-image: linear-gradient(180deg, rgba(255,255,255,0.94), rgba(255,255,255,0.2)), linear-gradient(0deg, rgba(255,255,255,0.94), rgba(255,255,255,0.2));"
);
const pickerIndicatorStyle = computed(() => activeTheme.value.isDark
  ? "height: 44px; border-top: 1px solid rgba(255,255,255,0.14); border-bottom: 1px solid rgba(255,255,255,0.14);"
  : "height: 44px; border-top: 1px solid rgba(31,36,33,0.1); border-bottom: 1px solid rgba(31,36,33,0.1);"
);

const pageTitle = computed(() => ({
  term: "学期与周次",
  times: "节数与作息",
  display: "课表显示",
  theme: "主题皮肤",
  ai: "AI 接口与密钥",
  courses: "课程与调课",
  about: "关于 CLess",
}[subPanel.value] || "设置"));

const updateStatusText = computed(() => {
  if (!updateInfo.value) return isAndroid ? "点击检查" : "网页版自动更新";
  if (updateInfo.value.hasUpdate) return `新版本 v${updateInfo.value.latestVersion}`;
  return "已是最新";
});

const currentThemeName = computed(() => {
  const all = [...LIGHT_THEMES, ...DARK_THEMES];
  return all.find(t => t.id === activeTheme.value.themeId)?.name || "";
});
const currentLightMeta = computed(() => LIGHT_THEMES.find(t => t.id === settings.value.lightTheme) || LIGHT_THEMES[0]);
const currentDarkMeta = computed(() => DARK_THEMES.find(t => t.id === settings.value.darkTheme) || DARK_THEMES[0]);

const displaySummary = computed(() => {
  const wk = settings.value.showSaturday && settings.value.showSunday
    ? "含周末"
    : settings.value.showSaturday ? "含周六"
    : settings.value.showSunday ? "含周日" : "仅工作日";
  return settings.value.showNonCurrentWeek ? `${wk} · 显非本周` : wk;
});

const aiStatusLabel = computed(() => (settings.value.aiConfig?.apiKey ? "已配置" : "未填写"));

const higherSectionWarn = computed(() => {
  const maxUsed = bases.value.reduce((m, b) => Math.max(m, b.endSection || 0), 0);
  return maxUsed > settings.value.sectionsCount
    ? `课表中有第 ${maxUsed} 节，网格会自动向下延伸`
    : "";
});

const morningLen = computed(() => Math.min(ruleForm.value.morningCount ?? 4, settings.value.sectionsCount));
const afternoonLen = computed(() => Math.min(ruleForm.value.afternoonCount ?? 4, Math.max(0, settings.value.sectionsCount - morningLen.value)));
const afternoonStartSec = computed(() => morningLen.value + 1);
const eveningStartSec = computed(() => morningLen.value + afternoonLen.value + 1);
const hasEveningSections = computed(() => settings.value.sectionsCount > morningLen.value + afternoonLen.value);

const formatSpanSummary = (secs) => {
  const mEnd = morningLen.value;
  const aEnd = mEnd + afternoonLen.value;
  const parts = [];
  if (mEnd > 0 && secs[mEnd - 1]) parts.push(`上午 ${secs[0].start}-${secs[mEnd - 1].end}`);
  if (afternoonLen.value > 0 && secs[aEnd - 1]) parts.push(`下午 ${secs[mEnd].start}-${secs[aEnd - 1].end}`);
  if (secs.length > aEnd) parts.push(`晚 ${secs[aEnd].start}-${secs[secs.length - 1].end}`);
  return parts.join(" · ");
};

const ruleBriefSummary = computed(() => {
  const parts = [`上午 ${ruleForm.value.morningStart}`, `下午 ${ruleForm.value.afternoonStart}`];
  if (hasEveningSections.value) parts.push(`晚 ${ruleForm.value.eveningStart}`);
  parts.push(`课间 ${ruleForm.value.breakDuration}/${ruleForm.value.longBreakAfterMorning2} 分`);
  return parts.join(" · ");
});

const currentSectionsSummary = computed(() => formatSpanSummary(settings.value.sections || []));

const rulePreviewText = computed(() => {
  const preview = generateSectionsFromRule(ruleForm.value, settings.value.sectionsCount);
  return "排表预览：" + formatSpanSummary(preview);
});

const groupedSections = computed(() => {
  const secs = settings.value.sections || [];
  const mEnd = morningLen.value;
  const aEnd = mEnd + afternoonLen.value;
  const groups = [];
  if (mEnd > 0) groups.push({ key: "am", label: `上午 · 1-${mEnd} 节`, startIdx: 0, endIdx: mEnd - 1, items: secs.slice(0, mEnd) });
  if (aEnd > mEnd) groups.push({ key: "pm", label: `下午 · ${mEnd + 1}-${aEnd} 节`, startIdx: mEnd, endIdx: aEnd - 1, items: secs.slice(mEnd, aEnd) });
  if (secs.length > aEnd) groups.push({ key: "ev", label: `晚上 · ${aEnd + 1}-${secs.length} 节`, startIdx: aEnd, endIdx: secs.length - 1, items: secs.slice(aEnd) });
  return groups;
});

const courseSearchOpen = ref(false);
const expandedCourseKey = ref("");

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

function toggleCourseSearch() {
  courseSearchOpen.value = !courseSearchOpen.value;
  if (!courseSearchOpen.value) courseQuery.value = "";
}

function switchCourseTab(tab) {
  courseTab.value = tab;
  if (tab !== "courses") {
    courseSearchOpen.value = false;
    courseQuery.value = "";
  }
}

function toggleCourseGroup(key) {
  expandedCourseKey.value = expandedCourseKey.value === key ? "" : key;
}

const activeAdjustments = computed(() =>
  [...adjustments.value].filter(a => a.status === "active").reverse()
);

function openSubPanel(name) {
  if (panelTimer) { clearTimeout(panelTimer); panelTimer = null; }
  subPanel.value = name;
  panelOpen.value = false;
  panelTimer = setTimeout(() => {
    panelOpen.value = true;
    panelTimer = null;
  }, 20);
}

function closeSubPanel() {
  if (!subPanel.value) return;
  if (panelTimer) { clearTimeout(panelTimer); panelTimer = null; }
  panelOpen.value = false;
  panelTimer = setTimeout(() => {
    subPanel.value = null;
    panelTimer = null;
  }, 220);
}

function openCoursesPanel(tab = "courses") {
  courseTab.value = tab;
  openSubPanel("courses");
}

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

function onBackClick() {
  emit("back");
}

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

// ---------- 自绘时间滚轮弹窗（替代系统绿表盘） ----------
const timeSheet = ref(null); // { mode: 'rule'|'sec', key?, idx?, field?, title }
const timeSheetOpen = ref(false);
const timeWheelVal = ref([8, 0]);

function openTimeSheet(payload, initialHHMM) {
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  const mins = toMinutes(initialHHMM || "08:00");
  timeWheelVal.value = [Math.floor(mins / 60) % 24, mins % 60];
  timeSheet.value = payload;
  timeSheetOpen.value = false;
  sheetTimer = setTimeout(() => {
    timeSheetOpen.value = true;
    sheetTimer = null;
  }, 20);
}

function closeTimeSheet() {
  if (!timeSheet.value) return;
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  timeSheetOpen.value = false;
  sheetTimer = setTimeout(() => {
    timeSheet.value = null;
    sheetTimer = null;
  }, 200);
}

function openRuleTimePicker(key, title) {
  openTimeSheet({ mode: "rule", key, title }, ruleForm.value[key]);
}

function openSectionTimePicker(idx, field) {
  const sec = settings.value.sections[idx];
  if (!sec) return;
  const label = `第 ${sec.index} 节 · ${field === "start" ? "上课时间" : "下课时间"}`;
  openTimeSheet({ mode: "sec", idx, field, title: label }, sec[field]);
}

function onEndPillTap(idx) {
  if (ruleForm.value.fixedDuration) {
    uni.showToast({ title: "已开固定时长，关闭上方开关后可单改下课", icon: "none" });
    return;
  }
  openSectionTimePicker(idx, "end");
}

function onTimeWheelChange(e) {
  const v = e.detail.value || [8, 0];
  timeWheelVal.value = [v[0] || 0, v[1] || 0];
}

const selectedWheelHHMM = computed(() =>
  `${HOURS[timeWheelVal.value[0]] || "08"}:${MINUTES[timeWheelVal.value[1]] || "00"}`
);

const timeWheelHint = computed(() => {
  if (!timeSheet.value || timeSheet.value.mode !== "sec") return "";
  if (timeSheet.value.field === "start" && ruleForm.value.fixedDuration) {
    const dur = clampInt(ruleForm.value.classDuration, 10, 180, 45);
    const end = fromMinutes(toMinutes(selectedWheelHHMM.value) + dur);
    return `固定 ${dur} 分钟 · 下课自动设为 ${end}`;
  }
  if (timeSheet.value.field === "end") {
    const sec = settings.value.sections[timeSheet.value.idx];
    const startM = toMinutes(sec?.start || "08:00");
    const endM = toMinutes(selectedWheelHHMM.value);
    return endM > startM ? `本节时长 ${endM - startM} 分钟` : "下课时间需晚于上课时间";
  }
  return "";
});

function blockRangeOf(idx) {
  const mEnd = morningLen.value;
  const aEnd = mEnd + afternoonLen.value;
  if (idx < mEnd) return [0, mEnd - 1];
  if (idx < aEnd) return [mEnd, aEnd - 1];
  return [aEnd, settings.value.sections.length - 1];
}

function confirmTimeSheet() {
  const t = timeSheet.value;
  if (!t) return;
  const picked = selectedWheelHHMM.value;
  if (t.mode === "rule") {
    ruleForm.value[t.key] = picked;
    closeTimeSheet();
    return;
  }
  const idx = t.idx;
  const oldSecs = settings.value.sections;
  const oldEndM = toMinutes(oldSecs[idx]?.end || picked);
  if (t.field === "end" && toMinutes(picked) <= toMinutes(oldSecs[idx]?.start || "00:00")) {
    uni.showToast({ title: "下课时间必须晚于上课时间", icon: "none" });
    return;
  }
  const next = updateSectionTime(
    oldSecs,
    idx,
    t.field,
    picked,
    ruleForm.value.fixedDuration,
    ruleForm.value.classDuration
  );
  closeTimeSheet();

  const [, blockEnd] = blockRangeOf(idx);
  const newEndM = toMinutes(next[idx].end);
  const nextSecStartM = idx < blockEnd ? toMinutes(next[idx + 1].start) : Infinity;

  if (idx < blockEnd && newEndM > nextSecStartM) {
    const delta = newEndM - oldEndM;
    store.updateSettings({ sections: next });
    if (delta > 0) {
      uni.showModal({
        title: "时间顺延",
        content: `第 ${idx + 1} 节下课已晚于第 ${idx + 2} 节，是否把同段后面节次一并后移？`,
        confirmText: "顺延后续",
        cancelText: "仅改本节",
        success: (res) => {
          if (!res.confirm) return;
          const shifted = next.map((s, i) => {
            if (i <= idx || i > blockEnd) return s;
            return {
              ...s,
              start: fromMinutes(toMinutes(s.start) + delta),
              end: fromMinutes(toMinutes(s.end) + delta),
            };
          });
          store.updateSettings({ sections: shifted });
          uni.showToast({ title: "已顺延同段后续节次 ✓", icon: "none" });
        },
      });
    }
    return;
  }
  store.updateSettings({ sections: next });
  uni.showToast({ title: `第 ${idx + 1} 节已更新 ✓`, icon: "none" });
}

// ---------- 自定义数字调节弹窗（课长/课间/大课间） ----------
const valModal = ref(null); // { key, title, min, max, val }
const valModalOpen = ref(false);

function openValModal(key) {
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  const meta = {
    classDuration: { title: "每节课时长", min: 10, max: 180 },
    breakDuration: { title: "普通课间时长", min: 0, max: 60 },
    longBreakAfterMorning2: { title: `第 2 / ${afternoonStartSec.value + 1} 节后大课间`, min: 0, max: 60 },
  }[key];
  if (!meta) return;
  valModal.value = { key, ...meta, val: ruleForm.value[key] ?? 45 };
  valModalOpen.value = false;
  sheetTimer = setTimeout(() => {
    valModalOpen.value = true;
    sheetTimer = null;
  }, 20);
}

function closeValModal() {
  if (!valModal.value) return;
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  valModalOpen.value = false;
  sheetTimer = setTimeout(() => {
    valModal.value = null;
    sheetTimer = null;
  }, 200);
}

function stepModalVal(delta) {
  if (!valModal.value) return;
  valModal.value.val = clampInt(valModal.value.val + delta, valModal.value.min, valModal.value.max, valModal.value.val);
}

function confirmValModal() {
  if (!valModal.value) return;
  const { key, val } = valModal.value;
  if (key === "breakDuration" && ruleForm.value.longBreakAfterMorning2 === ruleForm.value.breakDuration) {
    ruleForm.value.longBreakAfterMorning2 = val;
  }
  ruleForm.value[key] = val;
  if (key === "classDuration") {
    const patch = { timeRule: { ...ruleForm.value } };
    if (ruleForm.value.fixedDuration) {
      patch.sections = settings.value.sections.map(s => ({
        ...s,
        end: fromMinutes(toMinutes(s.start) + val),
      }));
    }
    store.updateSettings(patch);
  }
  closeValModal();
}

// ---------- 自绘开机日期 / 当前周滚轮弹窗 ----------
const dateSheetOpen = ref(false);
const dateSheetVisible = ref(false);
const dateWheelVal = ref([2, 7, 30]);

const dayOptions = computed(() => {
  const y = YEARS[dateWheelVal.value[0]] || 2026;
  const m = MONTHS[dateWheelVal.value[1]] || 1;
  const days = new Date(y, m, 0).getDate();
  return Array.from({ length: days }, (_, i) => i + 1);
});

function openDateSheet() {
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  const parts = String(settings.value.startDate || "2026-08-31").split("-").map(Number);
  const yi = Math.max(0, YEARS.indexOf(parts[0]));
  const mi = clampInt((parts[1] || 1) - 1, 0, 11, 0);
  const di = clampInt((parts[2] || 1) - 1, 0, 30, 0);
  dateWheelVal.value = [yi, mi, di];
  dateSheetOpen.value = true;
  dateSheetVisible.value = false;
  sheetTimer = setTimeout(() => {
    dateSheetVisible.value = true;
    sheetTimer = null;
  }, 20);
}

function closeDateSheet() {
  if (!dateSheetOpen.value) return;
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  dateSheetVisible.value = false;
  sheetTimer = setTimeout(() => {
    dateSheetOpen.value = false;
    sheetTimer = null;
  }, 200);
}

function onDateWheelChange(e) {
  const v = e.detail.value || [0, 0, 0];
  const y = YEARS[v[0]] || 2026;
  const m = MONTHS[v[1]] || 1;
  const maxD = new Date(y, m, 0).getDate();
  dateWheelVal.value = [v[0] || 0, v[1] || 0, Math.min(v[2] || 0, maxD - 1)];
}

function confirmDateSheet() {
  const y = YEARS[dateWheelVal.value[0]] || 2026;
  const m = String(MONTHS[dateWheelVal.value[1]] || 1).padStart(2, "0");
  const d = String(dayOptions.value[dateWheelVal.value[2]] || 1).padStart(2, "0");
  store.updateSettings({ startDate: `${y}-${m}-${d}` });
  closeDateSheet();
}

const weekSheetOpen = ref(false);
const weekSheetVisible = ref(false);
const weekWheelVal = ref([0]);

function openWeekSheet() {
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  weekWheelVal.value = [Math.max(0, currentWeek.value - 1)];
  weekSheetOpen.value = true;
  weekSheetVisible.value = false;
  sheetTimer = setTimeout(() => {
    weekSheetVisible.value = true;
    sheetTimer = null;
  }, 20);
}

function closeWeekSheet() {
  if (!weekSheetOpen.value) return;
  if (sheetTimer) { clearTimeout(sheetTimer); sheetTimer = null; }
  weekSheetVisible.value = false;
  sheetTimer = setTimeout(() => {
    weekSheetOpen.value = false;
    sheetTimer = null;
  }, 200);
}

function onWeekWheelChange(e) {
  weekWheelVal.value = [e.detail.value?.[0] || 0];
}

function confirmWeekSheet() {
  const wk = (weekWheelVal.value[0] || 0) + 1;
  store.updateSettings({ startDate: startDateFromCurrentWeek(wk) });
  closeWeekSheet();
  uni.showToast({ title: `开学日已校为 ${settings.value.startDate}`, icon: "none" });
}

function changeTotalWeeks(delta) {
  store.updateSettings({ totalWeeks: clampInt(settings.value.totalWeeks + delta, 10, 30, settings.value.totalWeeks) });
}

function changeSectionsCount(delta) {
  store.updateSettings({ sectionsCount: clampInt(settings.value.sectionsCount + delta, 6, 16, settings.value.sectionsCount) });
}

const ruleSheetMounted = ref(false);
const ruleSheetOpen = ref(false);
let ruleSheetTimer = null;

function openRuleSheet() {
  if (ruleSheetTimer) { clearTimeout(ruleSheetTimer); ruleSheetTimer = null; }
  ruleSheetMounted.value = true;
  ruleSheetOpen.value = false;
  ruleSheetTimer = setTimeout(() => {
    ruleSheetOpen.value = true;
    ruleSheetTimer = null;
  }, 20);
}

function closeRuleSheet() {
  if (!ruleSheetMounted.value) return;
  if (ruleSheetTimer) { clearTimeout(ruleSheetTimer); ruleSheetTimer = null; }
  ruleSheetOpen.value = false;
  ruleSheetTimer = setTimeout(() => {
    ruleSheetMounted.value = false;
    ruleSheetTimer = null;
  }, 200);
}

function applyTimeRule() {
  const nextSecs = generateSectionsFromRule(ruleForm.value, settings.value.sectionsCount);
  store.updateSettings({ timeRule: { ...ruleForm.value }, sections: nextSecs });
  closeRuleSheet();
  uni.showToast({ title: `已更新全部 ${settings.value.sectionsCount} 节作息 ✓`, icon: "none" });
}

function toggleFixedDuration(val) {
  ruleForm.value.fixedDuration = val;
  store.updateSettings({ timeRule: { ...ruleForm.value } });
  if (!val) sectionsOpen.value = true;
}

function saveAiCfg() {
  store.updateSettings({
    aiConfig: {
      apiKey: aiForm.value.apiKey.trim(),
      apiBase: aiForm.value.apiBase.trim() || "https://api.deepseek.com",
      model: aiForm.value.model.trim() || "deepseek-chat",
    },
  });
  uni.showToast({ title: "已保存", icon: "success" });
}

async function runAiTest() {
  saveAiCfg();
  testingAi.value = true;
  try {
    await testAiConnection(aiForm.value);
    uni.showToast({ title: "连接成功 ✓", icon: "success" });
  } catch (e) {
    uni.showModal({ title: "连接失败", content: String(e.message || e).slice(0, 200), showCancel: false });
  } finally {
    testingAi.value = false;
  }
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

function openChangelogSheet() {
  changelogOpen.value = true;
  changelogVisible.value = false;
  setTimeout(() => { changelogVisible.value = true; }, 20);
}

function closeChangelogSheet() {
  if (!changelogOpen.value) return;
  changelogVisible.value = false;
  setTimeout(() => { changelogOpen.value = false; }, 200);
}

function openUpdateSheet() {
  updateSheetOpen.value = true;
  updateSheetVisible.value = false;
  setTimeout(() => { updateSheetVisible.value = true; }, 20);
}

function closeUpdateSheet() {
  if (!updateSheetOpen.value) return;
  updateSheetVisible.value = false;
  setTimeout(() => { updateSheetOpen.value = false; }, 200);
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
    const fallback = updateInfo.value.mirrorUrl || updateInfo.value.apkUrl;
    uni.showModal({
      title: "应用内下载受阻",
      content: `${String(e.message || e).slice(0, 140)}。是否改用系统浏览器下载？`,
      confirmText: "浏览器下载",
      success: (res) => { if (res.confirm && fallback) openExternalUrl(fallback); },
    });
  } finally {
    downloadingApk.value = false;
  }
}

defineExpose({
  openAboutUpdate() {
    openSubPanel("about");
    if (updateInfo.value?.hasUpdate) {
      setTimeout(() => openUpdateSheet(), 240);
    }
  },
  handleBack() {
    if (updateSheetOpen.value) { closeUpdateSheet(); return true; }
    if (changelogOpen.value) { closeChangelogSheet(); return true; }
    if (timeSheet.value) { closeTimeSheet(); return true; }
    if (dateSheetOpen.value) { closeDateSheet(); return true; }
    if (weekSheetOpen.value) { closeWeekSheet(); return true; }
    if (valModal.value) { closeValModal(); return true; }
    if (ruleSheetMounted.value) { closeRuleSheet(); return true; }
    if (subPanel.value) { closeSubPanel(); return true; }
    return false;
  },
});
</script>

<style>
.sv-subpage {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding-top: max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px));
  position: relative;
}
.sv-panel-overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 70;
  display: flex;
  flex-direction: column;
  padding-top: max(var(--status-bar-height, 0px), env(safe-area-inset-top, 0px));
  background-color: var(--kb-bg-page);
  background-image: var(--kb-bg-image);
  transform: translateX(100%);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.sv-panel-overlay.open {
  transform: translateX(0);
}
.sub-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 28rpx 20rpx;
}
.sub-left {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 28rpx 12rpx 4rpx;
}
.sub-back-ico {
  font-size: 58rpx;
  line-height: 1;
  color: var(--kb-text-main);
  padding-right: 12rpx;
  margin-top: -6rpx;
}
.sub-title { font-size: 32rpx; font-weight: 600; color: var(--kb-text-main); }
.sub-ver { font-size: 21rpx; color: var(--kb-text-muted); opacity: 0.72; }

.sub-scroll { flex: 1; height: 0; min-height: 0; }
.sub-body { padding: 18rpx 34rpx 96rpx; display: flex; flex-direction: column; }

.sec-lbl {
  font-size: 25rpx;
  font-weight: 600;
  letter-spacing: 1.5rpx;
  color: var(--kb-text-sub);
  padding: 30rpx 0 12rpx;
}
.sec-lbl.first { padding-top: 10rpx; }
.sec-sub-lbl {
  font-size: 21rpx;
  font-weight: 600;
  color: var(--kb-text-muted);
  padding: 20rpx 0 4rpx;
}

.sv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.sv-row.nb { border-bottom: none; }
.tap-row:active { opacity: 0.68; }

.ico-box {
  width: 34rpx;
  height: 34rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--kb-text-muted);
}
.ico-box.acc { color: var(--kb-accent); }

.sv-ico-cal {
  width: 24rpx;
  height: 22rpx;
  border: 2.5rpx solid currentColor;
  border-top-width: 6rpx;
  border-radius: 5rpx;
}
.sv-ico-clk {
  width: 24rpx;
  height: 24rpx;
  border: 2.5rpx solid currentColor;
  border-radius: 50%;
  position: relative;
}
.ico-clk::after {
  content: "";
  position: absolute;
  left: 9rpx;
  top: 4rpx;
  width: 6rpx;
  height: 7rpx;
  border-left: 2.5rpx solid currentColor;
  border-bottom: 2.5rpx solid currentColor;
}
.ico-eye {
  width: 26rpx;
  height: 16rpx;
  border: 2.5rpx solid currentColor;
  border-radius: 14rpx;
  position: relative;
}
.ico-eye::after {
  content: "";
  position: absolute;
  left: 8rpx;
  top: 3rpx;
  width: 6rpx;
  height: 6rpx;
  border-radius: 50%;
  background: currentColor;
}
/* 主题皮肤双半月图标：左半浅色主题底色、右半深色主题底色，直切分界 */
.theme-duo {
  width: 26rpx;
  height: 26rpx;
  border-radius: 50%;
  overflow: hidden;
  position: relative;
  border: 2.5rpx solid var(--kb-border);
}
.theme-duo-half {
  position: absolute;
  right: 0;
  top: 0;
  width: 50%;
  height: 100%;
}
.ico-spark { font-size: 26rpx; line-height: 1; color: currentColor; }
.ico-list {
  width: 24rpx;
  height: 20rpx;
  border-top: 2.5rpx solid currentColor;
  border-bottom: 2.5rpx solid currentColor;
  position: relative;
}
.ico-list::after {
  content: "";
  position: absolute;
  left: 0;
  top: 6.5rpx;
  width: 16rpx;
  height: 2.5rpx;
  background: currentColor;
}
.ico-db {
  width: 22rpx;
  height: 24rpx;
  border: 2.5rpx solid currentColor;
  border-radius: 6rpx;
  position: relative;
}
.ico-db::after {
  content: "";
  position: absolute;
  left: 3rpx;
  right: 3rpx;
  top: 8rpx;
  height: 2rpx;
  background: currentColor;
}

.row-col { display: flex; flex-direction: column; gap: 6rpx; flex: 1; }
.row-title { font-size: 28rpx; color: var(--kb-text-main); font-weight: 500; flex: 1; }
.row-col .row-title { flex: none; }
.row-sub-line { display: flex; align-items: center; gap: 10rpx; }
.row-sub { font-size: 22rpx; color: var(--kb-text-muted); }
.dur-chip {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
  padding: 4rpx 14rpx;
  border-radius: 10rpx;
}
.row-val { font-size: 25rpx; color: var(--kb-text-muted); flex-shrink: 0; }
.row-val.muted { opacity: 0.75; }
.row-val-act { font-size: 25rpx; color: var(--kb-accent); font-weight: 500; flex-shrink: 0; }
.row-chev { font-size: 28rpx; color: var(--kb-text-muted); opacity: 0.7; flex-shrink: 0; }
.danger-txt { color: var(--kb-danger); }

.kb-switch {
  width: 76rpx;
  height: 42rpx;
  border-radius: 99rpx;
  background: var(--kb-bg-subtle);
  padding: 5rpx;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  transition: background-color 0.18s ease;
}
.kb-switch.on { background: var(--kb-accent); }
.kb-knob {
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 0.18s ease;
}
.kb-switch.on .kb-knob { transform: translateX(34rpx); background: var(--kb-accent-fg); }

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

.hint-warn {
  display: block;
  font-size: 22rpx;
  color: var(--kb-warn-fg);
  background: var(--kb-warn-bg);
  border-radius: 12rpx;
  padding: 12rpx 16rpx;
  margin: 12rpx 0;
}
.stepper { display: flex; align-items: center; gap: 14rpx; flex-shrink: 0; }
.step-btn {
  width: 54rpx;
  height: 54rpx;
  border-radius: 14rpx;
  background: var(--kb-bg-input);
  color: var(--kb-text-main);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 600;
}
.step-btn.lg { width: 72rpx; font-size: 24rpx; }
.step-val { font-size: 26rpx; font-weight: 600; color: var(--kb-text-main); min-width: 78rpx; text-align: center; font-variant-numeric: tabular-nums; }

/* 按规律排全天弹层预览与微调展开 */
.rule-mask { z-index: 105; }
.rule-preview-line {
  font-size: 22rpx;
  color: var(--kb-text-muted);
  line-height: 1.5;
  padding: 18rpx 0 26rpx;
  font-variant-numeric: tabular-nums;
}
.sec-groups-wrap { display: flex; flex-direction: column; padding-bottom: 24rpx; }
.st-row { padding: 20rpx 0; }
/* 独立类名，避免与首页时间轴 .sec-times 发生全局 CSS 冲突 */
.st-time-pair { display: flex; flex-direction: row; align-items: center; gap: 12rpx; flex-shrink: 0; }
.time-pill {
  background: var(--kb-bg-input);
  border-radius: 12rpx;
  padding: 12rpx 24rpx;
  font-size: 25rpx;
  font-weight: 500;
  color: var(--kb-text-main);
  font-variant-numeric: tabular-nums;
}
.time-pill.auto { color: var(--kb-text-muted); }
.time-sep { color: var(--kb-text-muted); font-size: 22rpx; }

/* 底部自绘滚轮弹窗 */
.sv-sheet-mask {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(10, 15, 26, 0.44);
  z-index: 120;
  display: flex;
  align-items: flex-end;
  opacity: 0;
  transition: opacity 0.2s ease;
}
.sv-sheet-mask.open { opacity: 1; }
.sv-sheet {
  width: 100%;
  background: var(--kb-bg-modal, var(--kb-bg-surface));
  border-top: 1rpx solid var(--kb-top-edge, transparent);
  border-radius: 34rpx 34rpx 0 0;
  padding: 28rpx 32rpx calc(36rpx + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  transform: translateY(100%);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.sv-sheet-mask.open .sv-sheet { transform: translateY(0); }
.sv-ps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.sv-ps-spacer { width: 48rpx; }
.sv-ps-title { font-size: 30rpx; font-weight: 600; color: var(--kb-text-main); }
.sv-ps-close {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: var(--kb-bg-subtle);
  color: var(--kb-text-sub);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
}
.sv-ps-sub {
  text-align: center;
  font-size: 23rpx;
  color: var(--kb-accent);
  font-weight: 500;
  margin-bottom: 10rpx;
}
.sv-wheel { width: 100%; height: 420rpx; margin: 6rpx 0 24rpx; }
.sv-w-item {
  line-height: 44px;
  text-align: center;
  font-size: 30rpx;
  color: var(--kb-text-main);
  font-variant-numeric: tabular-nums;
}
.sv-ps-save {
  width: 100%;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 99rpx;
  background: var(--kb-accent);
  color: var(--kb-accent-fg);
  font-size: 29rpx;
  font-weight: 600;
  margin: 0;
}
.val-step-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  padding: 56rpx 0 64rpx;
}
.val-big {
  font-size: 40rpx;
  font-weight: 700;
  color: var(--kb-text-main);
  min-width: 140rpx;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.field-line {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.field-line.nb { border-bottom: none; }
.field-lbl { font-size: 22rpx; color: var(--kb-text-muted); font-weight: 600; }
.line-inp {
  height: 62rpx;
  line-height: 62rpx;
  font-size: 28rpx;
  color: var(--kb-text-main);
}
.search-inp {
  background: var(--kb-bg-input);
  border-radius: 16rpx;
  height: 76rpx;
  line-height: 76rpx;
  padding: 0 22rpx;
  font-size: 26rpx;
  color: var(--kb-text-main);
  margin-bottom: 12rpx;
}
.row-actions { display: flex; gap: 14rpx; margin-top: 20rpx; }
.flex1 { flex: 1; }
.full { width: 100%; }
.btn { height: 78rpx; line-height: 78rpx; border-radius: 16rpx; font-size: 27rpx; font-weight: 600; margin: 0; }
.btn.primary { background: var(--kb-accent); color: var(--kb-accent-fg); }
.btn.ghost { background: var(--kb-bg-subtle); color: var(--kb-text-main); }
.btn[disabled] { opacity: 0.5; }

.cm-top-ico-btn {
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--kb-text-sub);
}
.cm-top-ico-btn.active {
  color: var(--kb-accent);
  background: var(--kb-bg-subtle);
}
.cm-ico-search {
  position: relative;
  width: 24rpx;
  height: 24rpx;
  border: 2.8rpx solid currentColor;
  border-radius: 50%;
  margin-right: 4rpx;
  margin-bottom: 4rpx;
}
.cm-ico-search::after {
  content: "";
  position: absolute;
  right: -8rpx;
  bottom: -6rpx;
  width: 10rpx;
  height: 2.8rpx;
  border-radius: 2rpx;
  background: currentColor;
  transform: rotate(45deg);
}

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

.sv-brand-foot {
  margin-top: 96rpx;
  padding: 28rpx 0 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  opacity: 0.62;
  transition: opacity 0.16s ease;
}
.sv-brand-foot:active {
  opacity: 0.95;
}
.sv-brand-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.sv-brand-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--kb-text-main);
  letter-spacing: 0.5rpx;
}
.sv-brand-sub {
  font-size: 21rpx;
  color: var(--kb-text-muted);
  letter-spacing: 1.5rpx;
}

/* 关于 CLess 二级页与抽屉 */
.cless-mark-xs {
  width: 34rpx;
  height: 34rpx;
}
.ab-entry-right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.ab-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: var(--kb-danger);
}
.row-val.acc {
  color: var(--kb-accent);
  font-weight: 600;
}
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
