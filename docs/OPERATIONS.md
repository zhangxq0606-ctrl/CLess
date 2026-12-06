# CLess 开发与运维手册

本文件是 CLess 开源仓库、CI/CD 自动化、Android 正式签名发包与 Cloudflare Pages（官网 + iOS PWA + 同域下载 + 跨域转发）的唯一运维事实源。

---

## 一、四层架构全景

| 层次 | 职责 | 权威位置 | 触发与流向 |
|---|---|---|---|
| **1. 代码层** | `uni-app` 跨端源码、核心纯逻辑引擎、官网与 Worker | GitHub `zhangxq0606-ctrl/CLess` (`main`) | 单一主干，零密钥提交 |
| **2. 自动体检层（CI）** | 44+ 项单测、全仓版本一致性校验、`CLESS_RELEASE=1` 零密钥双端构建 | `.github/workflows/ci.yml` | 推送 `main` 或提 PR 时触发 |
| **3. 发版层（CD / Releases）** | 标签版本校验、自动生成 GitHub Release 草稿，挂载 HBuilderX 正式签名 `.apk` 与 `SHA256SUMS.txt` | `.github/workflows/release.yml` | 推送 `v*.*.*` 标签 → 抽检上传 `.apk` → Publish |
| **4. 官网与 PWA 分发层** | `/` 官网落地页、`/app/` 苹果 PWA、`/dl/*` 同域缓存下载、`/api/chat` 安全透传 | `website/` + `scripts/build-site.mjs` → Cloudflare Pages | 自动部署至 `https://cless.captainxq.me/` |

---

## 二、安全与零密钥铁律

1. 本地调试密钥只存 `.env.local` 与 `app/src/composables/key.local.js`（均已 `.gitignore` 排除，严禁入库）。
2. `app/vite.config.js` 内置 `resolveKeyLocalFallback`：当 `CLESS_RELEASE=1` 或 `key.local.js` 不存在时，自动指向空的 `key.empty.js`，确保开源克隆构建、CI 构建、PWA 与正式 APK 绝对零内置 Key。
3. `scripts/build-site.mjs` 收尾会全量扫描 `website-dist/` 拦截任何 `sk-*` 疑似密钥。
4. `website/_worker.js` 的 `/api/chat` 严格校验 `Origin` 白名单、仅允许 `POST` + `HTTPS` + `/chat/completions` 结尾、拒绝私网 IP、限制 256KB 请求体且零日志不落盘。

---

## 三、标准发版流程（5 步 SOP）

1. **统一升版**：
   ```bash
   npm run version:sync 0.1.0
   npm run version:check -- --tag v0.1.0
   ```
   自动同步 `package.json`、`app/package.json`、`app/src/manifest.json`（含 `versionCode`）、`app/src/composables/timetable.js` 与 `website/index.html`。
2. **本地全检**：
   ```bash
   npm run test
   npm run build:site
   ```
3. **推送 `main` 等 CI 全绿**，并确认 Cloudflare Pages 已自动刷新 `https://cless.captainxq.me/`（含最新 `/app/` PWA）。
4. **打标签建草稿并打正式签名 APK**：
   ```bash
   git tag -a v0.1.0 -m "Release v0.1.0"
   git push origin v0.1.0
   ```
   在 HBuilderX 中对 `app/` 执行「发行 → 原生 App-云打包」：
   - 应用包名：`me.captainxq.cless`
   - 证书选择：**使用自有证书（`.keystore`）**（首次生成后务必加密备份至云盘/U 盘，永不进仓库，后续升级全靠同一证书保留用户本地课表）
   - 图标母图：选用 `app/public/icons/icon-1024.png` 一键自动生成全尺寸图标
   - 打包前确认剥离本地调试 Key（临时清空/移出 `key.local.js` 或确认构建环境 `CLESS_RELEASE=1`）
   - 产出重命名为 `CLess_0.1.0.apk`，计算 `SHA256SUMS.txt` 并上传至对应 GitHub Release 草稿。
5. **真机抽检并公开**：在一加真机覆盖安装确认数据保留、无内置 Key、版本号一致后点击 **Publish release**，随后实测官网 `/dl/v0.1.0/CLess_0.1.0.apk`、`ghfast.top` 镜像与 GitHub 原链均可正常拉起下载。

---

## 四、现阶段有意不做的边界

- **Apple Developer（$99/年）与 App Store 上架**：苹果端走 `https://cless.captainxq.me/app/` 网页版 PWA（添加到主屏幕），零费用且随 `main` 自动更新。
- **国内安卓应用商店上架与 App ICP 备案**：早期通过官网与 GitHub Releases 分发正式签名 `.apk`，配合安装放行指引。
- **重型热更新 SDK**：PWA 天然自更新，Android 通过覆盖安装正式签名 `.apk` 保留课表升级。
