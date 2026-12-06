<div align="center">

<img src="app/src/static/brand/cless-icon-dark.svg" alt="CLess" width="88" height="88" />

# CLess

**课表本该如此 Less** — 零广告、本地优先、说一句话改课表的大学周视图课表

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![CI](https://github.com/zhangxq0606-ctrl/CLess/actions/workflows/ci.yml/badge.svg)](https://github.com/zhangxq0606-ctrl/CLess/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v0.1.0-3d4fd1.svg)](https://github.com/zhangxq0606-ctrl/CLess/releases)

[打开网页版 / iPhone PWA](https://cless.captainxq.me/app/) · [下载发行版 (Releases)](https://github.com/zhangxq0606-ctrl/CLess/releases)

</div>

---

## 快速上手

### iPhone / iPad / 桌面浏览器（零安装）

1. 使用 Safari 打开 [cless.captainxq.me/app/](https://cless.captainxq.me/app/)。
2. 点击底部「分享」→「添加到主屏幕」，即可全屏沉浸使用并支持离线查看。
3. 进入导入页直接从「文件」App 选中教务导出的 `.xls` 或 `.xlsx` 课表，确认导入即可。

### Android 手机

1. 前往 [Releases](https://github.com/zhangxq0606-ctrl/CLess/releases) 下载最新签名安装包 `CLess_*.apk` 直接安装（遇到系统未知来源提示选择继续安装即可）。
2. 打开后点右上角导入图标，选择本地 `.xls` / `.xlsx` 课表文件（若从微信/QQ 收到，请先点开下载到本地）。
3. 如需使用底部「一句话改课」，在设置页填入任意 OpenAI 兼容 API Key（如 DeepSeek 等）；不填 Key 也可完整离线使用全部课表功能。

---

## 核心特点

- **说一句话改课，且随时可撤销**：支持口语化调课、跨周补课、两课对调、临时停课、轻量事项（讲座/考试）及口语撤回；每次调整只叠加在覆盖层，原课表永不被破坏。
- **主流教务表格本地秒导**：内置零依赖纯 JS 解码器，支持真二进制 `.xls`、`.xlsx`、HTML 伪装 `.xls`、XML 与清单明细表，完全本地解析；遇到极少见怪格子时再按需交由 AI 局部补全。
- **12 套精品主题与磨砂柔釉课卡**：6 套浅色（晨光亚麻、雾蓝瓷、海盐薄荷、樱雪落霞、青岚竹影、雾紫丁香）+ 6 套深色（静谧星空、暮色极光、深林松雾、月影绯樱、蓝调余晖、深海冰川），各自配备独立环境微光与 12 色课卡色板，支持随系统自动切换。
- **零广告、全本地、隐私可控**：不采集账号、不上报课表数据；AI 密钥只留在用户设备本地。与常见带开屏广告、重社交功能的课表 App 相比，CLess 只保留看课、导课与改课三件高频事。

---

## 源码开发与构建

环境要求：Node.js 22+（参见 `.nvmrc`）。

```bash
# 安装应用依赖
npm --prefix app ci

# 运行核心引擎、导入解析与 AI 编排单测（44 项）
npm run test

# 校验全仓版本号一致性
npm run version:check

# 本地启动 H5 开发预览
npm --prefix app run dev:h5

# 构建零内置密钥的 Android 资源包与 Cloudflare Pages 完整站点产物
CLESS_RELEASE=1 npm run build:app
npm run build:site
```

本地调试若需临时配置开发用 AI Key，可在项目根目录创建 `.env.local`（`API_KEY=...`，已被 `.gitignore` 忽略），运行 `node scripts/inject-key.mjs` 写入本地忽略文件；正式发布构建通过 `CLESS_RELEASE=1` 自动剥离，确保发行包与公开仓库零密钥残留。

---

## 相关文档与协议

- 技术架构与数据契约：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- CI/CD 与发版运维手册：[docs/OPERATIONS.md](docs/OPERATIONS.md)
- 自然语言调课评测集：[docs/test-phrases.md](docs/test-phrases.md)
- 开源协议：[GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE) — 修改并分发或通过网络提供服务时须以相同协议公开全部源码。
