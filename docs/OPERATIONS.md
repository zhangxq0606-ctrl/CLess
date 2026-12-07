# CLess 双端发版与运维执行手册（面向 AI 协作）

> **触发条件**：船长提及「发新版 / 发版本 / 打包 APK / 部署官网 / 更新网页版 / 升版本号」时读取本手册并按对应分支配合执行。
> 本文件是发版顺序、防泄密护栏、脚本入口与回滚策略的唯一事实源；脚本具体参数以 `package.json` 与 `scripts/release.mjs` 为准。

## 一、双端用户接收新版本的机制

| 端 | 更新通道 | 用户侧触发方式 | 依赖前提 |
|---|---|---|---|
| **iPhone / 网页版 PWA** | Cloudflare Pages Direct Upload（`website-dist/` → 项目 `cless` / 分支 `main`） | `build-site.mjs` 给 `app/sw.js` 写新哈希 → 用户下次打开时后台静默更新，首页顶部弹出「发现新版本 · 点此刷新」 | **仅需部署 `website-dist/`**，无需打 APK 或发 Release |
| **Android 正式版 App** | GitHub Release（已公开且含 `.apk`）+ Cloudflare Worker `/dl/latest.json` 与 `/dl/vX.Y.Z/*` 同域加速 | 老用户冷启延迟 3.2s（24h 限频）或「关于 CLess → 检查更新」拉取 `/dl/latest.json` → 应用内高速下载覆盖安装 | 必须沿用同一份自有签名证书（包名 `me.captainxq.cless` + 同一 `.keystore`）保留本地课表 |

## 二、分支 A：全量发新版（Android APK + iOS 网页版 + 官网）

> **核心顺序铁律**：**先公开带 `.apk` 的 GitHub Release，最后再部署新版官网**。顺序颠倒会导致官网下载链接提前指向尚未公开的新版本而 404。
> **授权边界**：涉及 `git commit`、`git push`、`git tag`、公开 Release 或 Cloudflare 部署前须已获船长当次明示授权；本机连 GitHub / Cloudflare 需在当前会话注入 `HTTP_PROXY=http://127.0.0.1:7897` 与 `HTTPS_PROXY=http://127.0.0.1:7897`（严禁写入仓库文件）。

### 步骤 1：补日志 + 发版准备（AI 执行）
1. 在 `app/src/composables/updater.js` 的 `CHANGELOG_RELEASES` 顶部新增 `v<新版本>` 条目（日期 + 面向用户的简洁变更点）。
2. 执行 `npm run release:prep -- <新版本>`（例如 `0.1.1`），自动完成：
   - 校验更新日志已含新版本、校验 `app/unpackage/res/icons/` 存在、缺失 `.9.png` 启动图时自动跑 `scripts/generate-splash.mjs`
   - 同步全仓版本号与 `versionCode`（`sync-version.mjs`）
   - 跑全量单测（`npm test`）与 `CLESS_RELEASE=1` 零密钥双端构建（`build:app` + `build:site`）
   - **封存本地调试 Key**：把 `app/src/composables/key.local.js` 备份至 `.tmp/release-key-backup/` 并换为空兜底（绝不删 `.env.local`）
- **完成判据**：命令退出码为 0 且输出 `READY v<新版本> 打包前检查已全部通过`。

### 步骤 2：HBuilderX 云打包正式签名 APK（优先 CLI 自动，支持界面兜底）
- **自动路径（推荐）**：确认本机 HBuilderX 已打开且已登录 DCloud 账号，且 `.env.local` 已配好 `HBUILDERX_CLI`、`CLESS_CERT_FILE`、`CLESS_CERT_ALIAS`、`CLESS_CERT_PASSWORD`、`CLESS_STORE_PASSWORD` 后，直接执行 `npm run release:pack`（自动调用 `cli.exe pack` 打包、立即清理临时配置、还原本地 Key 并接续完成步骤 3.1 的零密钥体检与归档）。
- **界面兜底**：若 CLI 报错或未登录，请船长在 HBuilderX 中对 `app/` 执行「发行 → 原生 App-云打包」（包名 `me.captainxq.cless` + 同一份自有 `.keystore`），拿到 APK 后执行 `npm run release:stage-apk -- "<APK 路径>"`。
- **完成判据**：`.tmp/release-v<ver>/CLess_<ver>.apk` 与 `SHA256SUMS.txt` 已生成、APK 零密钥扫描通过且本地 `key.local.js` 已还原。

### 步骤 3：验包 + 还原 Key + 提交打标并公开 GitHub Release（AI 执行）
1. 执行 `npm run release:stage-apk -- "<APK 路径>"`，自动完成：
   - 立刻还原本地调试 Key（`key.local.js`）
   - 解包扫描 APK 内部所有文本/JS/JSON 拦截 `sk-*` 泄露并校验含 `app-service.js`
   - 归档至 `.tmp/release-v<ver>/CLess_<ver>.apk`、生成 `SHA256SUMS.txt`、回写真实包体 MB 至 `website/index.html` 并复跑 `version:check`
2. 跑公开仓库安全体检 `python ~/.agents/scripts/check_public_repo.py .`（0 issue / 0 warning）。
3. 按 `git-commit` 规范提交改动并推送 `main`，打标签 `git tag -a v<ver> -m "Release v<ver>"` 并 `git push origin v<ver>`（等待 `.github/workflows/release.yml` 建草稿，或直接 `gh release create`）。
4. 上传 `.tmp/release-v<ver>/CLess_<ver>.apk` 与 `SHA256SUMS.txt` 至 GitHub Release `v<ver>`，补全发行说明并设为**公开（非 draft）**。
- **完成判据**：GitHub Release `v<ver>` 状态为 Published，含 `CLess_<ver>.apk` 与 `SHA256SUMS.txt` 两个附件。

### 步骤 4：部署官网与网页版 + 线上 4 项巡检（AI 执行）
1. 在带本地代理环境变量的会话中执行 `npm run release:deploy-web`（内部自动跑 `version:check` → 零密钥 `build:site` → `wrangler pages deploy website-dist --project-name=cless --branch=main --commit-dirty=true`）。
2. 执行 `npm run release:verify-live -- <ver>`，核验全部 4 项返回 OK：
   - `https://cless.captainxq.me/` 含 `v<ver>`
   - `https://cless.captainxq.me/app/` 正常返回
   - `https://cless.captainxq.me/dl/latest.json` 返回 `version === <ver>`
   - `HEAD https://cless.captainxq.me/dl/v<ver>/CLess_<ver>.apk` 返回 200 且体积 > 1 MB
3. 交付给船长真机验收点：旧版 App 点「关于 CLess → 检查更新」实测一键覆盖升级（或直装新 APK），核对旧课表保留、原生海盐薄荷静态启动屏生效；iPhone 打开桌面 PWA 确认弹出刷新提示。
- **完成判据**：`verify-live` 4 项全绿并列出船长真机验收点。

## 三、分支 B：仅更新官网或 iOS 网页版（不发 Android APK）

适用于纯官网改版、仅 H5/PWA 优化且不升 Android 版本号：
1. 跑 `npm test` + `npm run version:check`。
2. 在带本地代理的会话中执行 `npm run release:deploy-web`（只巡检官网与 `/app/`，不改 GitHub Release）。
- **完成判据**：`deploy-web` 退出码 0，线上首页与 `/app/` 核验通过。

## 四、异常恢复与回滚

- **打包中断导致本地调试 Key 未还原**：执行 `npm run release:restore-key`（优先从 `.tmp/release-key-backup/` 还原，缺失则由 `.env.local` 重生成）。
- **APK 体检发现问题**：Release 尚未公开前直接删除草稿重打，零线上影响；若已公开，立即将错误 Release 切回 Draft 或删除并在 Cloudflare Pages 后台回滚官网部署。
- **官网/PWA 上线异常**：在 Cloudflare Pages（项目 `cless`）Deployments 列表对上一个正常版本点 **Rollback to this deployment**，秒级回退。

## 五、边缘 Worker 部署前提（/api/chat）

> **部署前一次性配置**（未配置不炸线上，自动降级）：

1. **KV 全局限流（已配置）**：KV namespace `cless_chat_rate`（id `262e951f93cf4cc793b8662c55260e70`）已创建，经仓库根 [wrangler.toml](../wrangler.toml) 声明绑定 `CHAT_RATE_KV`，随 `release:deploy-web` 部署自动生效，无需后台手动操作。未绑定 KV 的旧部署自动退回单实例内存限流（行为与历史版本一致）。
2. **Turnstile 人机校验（可选，暂未启用）**：Worker 已预留校验逻辑，配置 `TURNSTILE_SECRET_KEY` 变量即自动强制；未配置时行为不变。启用前需先在 PWA 客户端接入 widget 并携带 `X-CLess-Turnstile-Token` 请求头（见 `_worker.js` 内 Turnstile 扩展点注释）。
3. **目标端点白名单**：`/api/chat` 仅转发主流 OpenAI 兼容服务商（`website/_worker.js` 顶部 `ALLOWED_TARGET_HOSTS`），新增服务商改该常量并同步 `scripts/serve-pwa.mjs` 的同名清单。
