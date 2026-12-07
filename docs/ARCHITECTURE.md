# CLess 技术架构

本文档维护 CLess 的现行模块边界、数据模型、公共契约与关键技术决策。

---

## 1. 总体路线与分层

CLess 采用「**零框架纯 JS 核心层** + **`uni-app` Vue 3 跨端界面层** + **Cloudflare Pages 静态分发与边缘 Worker 层**」三层解耦架构：

- **核心纯逻辑层（`app/src/core/`）**：不依赖任何 `uni`、`plus` 或 DOM API，可直接在 Node.js 运行秒级单测（`npm run test`），同时被 Android App 与 H5 PWA 共用。
- **状态与平台适配层（`app/src/composables/`）**：封装响应式本地分键存储、Android SAF 原生文件选择（`native-picker.js`）、跨端 AI 请求（App 端直连 / PWA 端按需走同域 `/api/chat` 透传）及系统主题同步。
- **界面交互层（`app/src/pages/` 与 `app/src/components/`）**：主周视图 `index.vue` 常驻保活，导入、设置与课程编辑均以全屏滑入组件承载并由 `onBackPress` 分层接管返回键；全站统一采用自绘主题 `picker-view` 底部滚轮，零系统原生 `<picker>`。
- **分发与边缘层（`website/` + `scripts/build-site.mjs`）**：托管于 Cloudflare Pages，提供 `/` 官网入口、`/app/` 离线 PWA、`/dl/*` GitHub Release 同域缓存加速下载与 `/api/chat` 安全受限透传。

---

## 2. 模块职责

### 核心层（`app/src/core/`）

| 模块 | 职责 |
|---|---|
| `constants.js` | 节次/周数上限（6–16 节，1–30 周）、12 套主题（6 浅 + 6 深）元数据与全局唯一常量 |
| `time.js` | UTC 日历周次双向换算、周次位图编解码、三段作息生成与中文口语时间/节次换算 |
| `engine.js` | 基准层 + 调整覆盖层周求值 `resolveWeek`、同格冲突并排分栏 `layoutDayColumns`、12 色自动避重 `pickCourseColorIndex`、导入合并与备份校验 |
| `ai-context.js` | AI 调课/轻查课/事项系统提示词、确定性双周事实上下文构建与严格 JSON 对象提取 |
| `ai-instruction.js` | 自然语言 JSON 指令落库转换：跨周调课拆对（原周停课 + 目标周加课）、生效课表二次定位、口语撤销目标匹配与轻量事项（`kind: "event"`） |
| `ai-orchestrator.js` | 纯逻辑多轮对话编排引擎（真多轮追问历史、跨周精确冲突预演、确认文案生成与异步闭环 `runAiTurn`） |
| `schedule.js` | 核心层统一聚合出口（同时被根目录 `src/model.mjs` 重导出供 Node 单测使用） |
| `importer/decoders.js` & `inflate.js` | 零依赖容器解码器：真二进制 OLE2/BIFF8/BIFF5、纯 JS `.xlsx`（DEFLATE + sharedStrings + mergeCells）、HTML 表格、SpreadsheetML XML、CSV/TSV 及纯图片表拦截 |
| `importer/plugins/` & `registry.js` | 插件化教务表格提取注册表（内置二维周网格 `weekly-grid.js` 与清单明细表 `list-table.js`），输出课程、未识别单元格 `unparsedCells` 与局部 AI 补洞文本 |
| `xls-parser.js` | 导入层统一聚合出口 |

### 状态与适配层（`app/src/composables/`）

- `timetable.js`：Vue 3 单例 store，持久化至 `kb_settings`、`kb_bases`、`kb_adjustments`；负责系统深浅色监听、Android `Window`/`DecorView` 同步防闪底、PWA `<meta name="theme-color">` 同步与跨午夜日期刷新。
- `ai.js`：基于 `uni.request` 的对话补全与连通性测试；支持不支持 `response_format` 时的自动降级重试；App 端永远直连，浏览器/PWA 端遇跨域受限接口时自动回退同域 `/api/chat`。
- `importer.js`：怪表纯文本全表 AI 整理与 `unparsedCells` 局部 AI 补洞。
- `updater.js`：内置更新日志与版本检查（App 端拉取 `/dl/latest.json` 并下载覆写安装，PWA 端与 Android 通道隔离提示）。
- `native-picker.js` & `download-reader.js`：Android 10+ 分区存储兼容方案，全程走 SAF `content://` + `android.os.FileUtils.copy` 拷入 `_doc/` 沙盒读取（`download-reader.js` 提供 `_doc/` 扫描兜底）。
- `key.empty.js`：开源与正式发包空密钥兜底（由 `app/vite.config.js` 在 `CLESS_RELEASE=1` 或缺失本地调试文件时自动静态映射）。

### 界面交互层（`app/src/pages/` 与 `app/src/components/`）

- `pages/index/index.vue`：主周视图常驻壳，负责周课表网格、周次切换浮层、详情底抽屉、底部 AI 胶囊交互及 `onBackPress` 分层返回调度。
- `components/ImportView.vue`、`SettingsView.vue`、`CourseEditorView.vue`：以全屏滑入组件承载多格式导入、设置子页（外观、作息、课程与调课、关于 CLess）与多时段编辑，内置统一自绘主题 `picker-view` 滚轮。

---

## 3. 核心数据契约

- **`SemesterSettings`**：含 `startDate`（第 1 周周一）、`totalWeeks`（1–30）、`sectionsCount`（6–16，默认 11）、`sections`、`timeRule`、`showSaturday`、`showSunday`、`showNonCurrentWeek`、`themeMode`（`system | light | dark`）、`lightTheme`（6 套浅色 ID）、`darkTheme`（6 套深色 ID）与 `aiConfig`。
- **`BaseSession`**：排课基本单元，含 `id`、`course`、`teacher`、`location`、`note`、`weekday`（1–7）、`startSection`、`endSection`、`weeks`（长度等于 `totalWeeks` 的 0/1 位图）、`source`（`import | manual`）、`kind`（`course | event`）与 `colorIndex`（0–11）。
- **`Adjustment`**：覆盖层条目，含 `id`、`type`（`reschedule | cancel | swap | add`）、`status`（`active | reverted`）、`anchorWeek`、`scope`（`this_week_only | from_now_on | specific_weeks`）、`target`、`swapWith` 与 `change`。历史 `reverted` 条目按上限自动修剪且绝不裁剪 `active` 记录。
- **`resolveWeek(bases, adjustments, settings, week)`**：纯函数输出 `{ sessions, nonCurrentSessions, conflicts }`。

---

## 4. 关键工程决策

| 决策 | 原因 | 落地方式 |
|---|---|---|
| 基准层 + 调整覆盖层 + 周次位图 | 支撑单双周、跳周、跨周调课与单条无损撤销，不篡改教务原课表 | `engine.js` 纯函数求值，导入重导保留手工课与有效调整 |
| 通用表格机械解析 + 局部 AI 补洞 | 规避按校维护数百条教务抓包脚本的黑洞，同时省 Token 降出错率 | `decoders.js` + 插件化 `registry.js`，仅把未能自动识别的少数格子按需交 AI |
| 12 套独立主题 + OKLCH 等明度色板 | 解决传统课表深浅色换底不换色、对比度参差不齐的问题 | `App.vue` 集中声明 12 套主题变量与磨砂柔釉卡变量，`constants.js` 为唯一事实源 |
| 构建期静态密钥回退（`CLESS_RELEASE=1`） | App 端禁用动态 `import()`，同时必须确保公开仓库与正式发包绝对零密钥 | `app/vite.config.js` 静态映射至 `key.empty.js`，`build-site.mjs` 产物全量扫描 `sk-*` |
| 安卓 `.apk` + 苹果 PWA 双端分发 | 零成本覆盖双端，免苹果开发者年费与国内应用商店早期备案门槛 | Cloudflare Pages 托管 `/app/` PWA 与 `/dl/*` 同域下载代理，`/api/chat` 严格限源与防 SSRF |
