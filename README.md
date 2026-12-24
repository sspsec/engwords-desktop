<div align="center">
  <img src="docs/screenshots/app-icon.png" width="110" alt="词根拼词 App Icon" />
  <h1>词根拼词 · EngWords Desktop</h1>
  <p><strong>用词根、前缀、后缀与 FSRS-6 记忆曲线高效背单词的跨平台桌面应用</strong></p>
  <p>
    基于 <a href="https://github.com/tyB-or/engWords">tyB-or/engWords</a> 深度重构 · React + Tailwind CSS + shadcn/ui 设计体系 · macOS 原生融合标题栏 · Anki 极速刷词 · 11,697 雅思 7.5 核心词库
  </p>
  <p>
    <img src="https://img.shields.io/badge/macOS-.app%20Native-111311?style=flat-square&logo=apple" alt="macOS" />
    <img src="https://img.shields.io/badge/Windows-.exe%20Build-059669?style=flat-square&logo=windows" alt="Windows" />
    <img src="https://img.shields.io/badge/Mobile-PWA%20%2B%20LAN-2563eb?style=flat-square" alt="Mobile" />
    <img src="https://img.shields.io/badge/Algorithm-FSRS--6-7c3aed?style=flat-square" alt="FSRS-6" />
    <img src="https://img.shields.io/badge/License-GPL--3.0-f59e0b?style=flat-square" alt="GPL-3.0" />
  </p>
</div>

---

## 界面预览

### 1. 单词卡片 · 词根动态贝塞尔引申连线
将单词拆分为前缀、词根、后缀，用平滑的三次贝塞尔连线直观呈现每个释义如何从构词部件引申而来；悬停部件或释义可实时联动高亮连线，点击任意部件可展开可替换词列表自由拼词。

![单词卡片](docs/screenshots/card.png)

### 2. Anki 极速刷词 · FSRS-6 间隔重复
不打字、纯判断「会 / 不会」或「Anki 四档（重来 / 困难 / 良好 / 简单）」，支持 **英→中 / 中→英 / 纯听音辨词** 三种出卡方向、自定义重现间隔、词根记忆提示、`Z` 撤销上一张，实时展示 FSRS-6 预测下次复习间隔。

![Anki 极速刷词](docs/screenshots/flash.png)

### 3. 词根词库与偏好设置（含全键位自定义）
<p>
  <img src="docs/screenshots/library.png" width="49%" alt="词根词库" />
  <img src="docs/screenshots/settings.png" width="49%" alt="偏好设置与自定义快捷键" />
</p>

---

## 核心特性

- **11,697 雅思 7.5 核心词库**：覆盖 96 个前缀、954 个词根、106 个后缀与 3,611 个整词，内置音标、英/美发音缓存、高频搭配、近反义词、词族、词源与易混淆词。
- **macOS 原生桌面壳**：极简 Swift `WKWebView` 原生封装（成品仅 ~15 MB），红绿灯与顶栏精确垂直对齐，自动静默启停内置本地引擎，数据独立存储于 `~/Library/Application Support/EngWords/`。
- **Anki 刷词模式**：支持「会 / 不会」极速二选一与「Anki 4 档 FSRS-6」，支持英→中、中→英、纯听音辨词、正面词根/语境开关、不会自动插回重考与撤销。
- **完整五环节背词训练**：新学（跟写 / 拼写）→ 听写 → 默写 → 辨义 → 复习，配备实时逐字母槽位反馈、错词重练、手误撤销与今日总结报告。
- **18 项全键盘自定义快捷键**：在「设置」或任意页面按 `?` 即可点击录制任意单键或组合键，实时生效并持久化保存。
- **全平台可用**：
  - **macOS**：一键打包为独立 `词根拼词.app`（免开终端、免开浏览器）。
  - **Windows**：提供 `build-windows.ps1` 单文件 `.exe` 打包脚本与 GitHub Actions 自动构建。
  - **手机（iOS / Android）**：支持同一 Wi-Fi 局域网访问与 PWA「添加到主屏幕」全屏使用。
- **隐私与离线优先**：纯本地 SQLite 存储，自动每日备份，无需注册账号。

---

## 快速开始

### macOS 一键打包原生 `.app`

需要 macOS 13+、Python 3.9+ 与 Swift Command Line Tools（可选 Node.js 18+ 用于重新编译前端）：

```bash
git clone https://github.com/sspsec/engwords-desktop.git
cd engwords-desktop
bash macos/scripts/build_app.sh
cp -R "macos/dist/词根拼词.app" /Applications/
open "/Applications/词根拼词.app"
```

### Windows 打包单文件 `.exe`

```powershell
powershell -ExecutionPolicy Bypass -File build-windows.ps1
# 输出位于 dist\词根拼词.exe
```

或直接双击 `启动-Windows.bat` 以独立无边框桌面窗口启动。

### 直接运行本地服务（任意平台）

```bash
python3 server.py --open
```

---

## 默认快捷键（均可在设置或按 `?` 自定义）

| 场景 | 默认按键 | 功能 |
| --- | --- | --- |
| **全局** | `⌘K` / `Ctrl+K` | 快速查词（支持 `↑↓` 选择） |
| **全局** | `?` | 打开快捷键速查与即时修改面板 |
| **Anki 刷词** | `Space` | 翻开答案 / 标记为会 |
| **Anki 刷词** | `1` / `←` | 不会（本轮重来） |
| **Anki 刷词** | `2` / `→` | 会 · 记得（或 Anki 困难） |
| **Anki 刷词** | `3` / `4` | 直接掌握 / Anki 良好 · 简单 |
| **Anki 刷词** | `H` / `R` / `S` / `Z` / `E` | 词根提示 / 发音 / 收藏 / 撤销 / 词卡 |
| **背词训练** | `Enter` / `Tab` / `Esc` / `⌫` / `⌃P` | 提交 / 跳过 / 提示 / 手误算对 / 发音 |

---

## 项目结构

```text
engwords-desktop/
├─ server.py                 # Python 本地核心引擎 & Anki FSRS-6 API
├─ app/                      # FSRS-6 算法、学习流、词库、统计、发音、备份
├─ words/                    # 11,697 雅思核心词库（JSON）
├─ frontend/                 # React + TypeScript + Tailwind CSS + shadcn/ui 前端源码
├─ web/                      # 预构建前端静态产物（开箱即用）
├─ macos/                    # 原生 Swift macOS 桌面应用工程与打包脚本
├─ build-windows.ps1         # Windows 单文件 .exe 构建脚本
├─ .github/workflows/        # GitHub Actions 跨平台自动构建
└─ docs/screenshots/         # 应用图标与界面截图
```

---

## 致谢与许可证

本项目基于开源项目 [tyB-or/engWords](https://github.com/tyB-or/engWords) 二次开发与 UI 重构，保留其全部核心词库、FSRS-6 算法与后端逻辑。

- 本项目遵循原项目 **[GPL-3.0](LICENSE)** 许可证开源。
- 第三方词库数据与音效授权详见 [第三方授权.md](第三方授权.md)。
