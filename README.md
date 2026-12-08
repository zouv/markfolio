<p align="center">
  <img src="docs/icons/markfolio-128.png" width="96" alt="MarkFolio" />
</p>

<h1 align="center">MarkFolio</h1>

<p align="center">
  以本地文件目录模型为数据基础的 Markdown 笔记与文档管理桌面应用。<br />
  直接编辑本地原文件，多个工作目录同时打开，由 Tauri 2 + Rust + React 提供原生体验。
</p>

<p align="center">
  <a href="https://github.com/zouv/markfolio/releases"><img alt="Release" src="https://img.shields.io/github/v/release/zouv/markfolio?label=release" /></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6" />
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-2-24C8DB" />
  <img alt="Rust" src="https://img.shields.io/badge/Rust-stable-000000" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB" />
  <img alt="License" src="https://img.shields.io/badge/license-not%20chosen-lightgrey" />
</p>

---

## 目录

- [为什么是 MarkFolio](#为什么是-markfolio)
- [功能特性](#功能特性)
- [快速开始](#快速开始)
- [使用入门](#使用入门)
- [开发与命令（manager.sh）](#开发与命令managersh)
- [Windows 双击脚本](#windows-双击脚本)
- [目录结构](#目录结构)
- [文档与约定](#文档与约定)
- [已知限制](#已知限制)
- [路线图](#路线图)
- [贡献](#贡献)
- [许可证](#许可证)
- [致谢](#致谢)

## 为什么是 MarkFolio

大多数 Markdown 工具在「数据库」和「文件系统」之间二选一：前者便于管理，却把正文锁进私有存储；后者足够自由，却缺少笔记应用应有的列表、标签、检索和编辑体验。

MarkFolio 选择**原文件优先**：你的笔记就是磁盘上的 `.md` 文件，目录结构、编码和换行保持原样。应用在此之上提供三栏布局、多工作目录、实时预览、标签属性、全文检索、插件与桌面集成。没有导入步骤，也没有厂商锁定。

## 功能特性

### 编辑与 Markdown

- **实时预览**：Markdown 档在光标行显示源码标记，其余行直接渲染标题、强调、列表、引用、任务框、表格、代码块、图片与公式；仅编辑模式下选择 Markdown 时同样应用实时预览样式；富文本档隐藏标记，工具栏按选区切换样式，保存仍是原始 Markdown。
- **完整语法**：按 CommonMark 渲染标题、分隔线、引用、列表、代码块、强调、引用式链接/图片、自动链接、硬换行、HTML 与实体；同时支持 GFM 表格、任务列表、删除线、脚注、高亮、上下标、下划线、定义列表、缩写、多行表格、数学公式、Mermaid 图表、ABC 乐谱、Fountain 剧本、自动目录与 Wiki 链接。
- **编辑体验**：CodeMirror 6 撤销/重做、查找替换、Vim/Emacs 键位、拼写检查、行移动/复制/删除/排序、注释与缩进、表格行列操作、HTML/图片粘贴自动转 Markdown。
- **编辑器右键菜单**：在编辑区右键即可使用剪切/复制/粘贴、撤销/重做、查找、行与表格操作，以及全部受支持的 Markdown 语法插入与切换。
- **保存可靠**：自动保存、原子替换、SHA-256 版本比较、外部修改冲突比较；支持 UTF-8、UTF-8 BOM、UTF-16 LE/BE 与 LF/CRLF 保留。

### 文件与工作目录

- **多工作目录**：同时打开多个真实文件夹，各自保留笔记、选择、导航、插件配置与编辑布局（仅编辑 / 并排 / 仅预览），通过标题栏页签切换。
- **原文件管理**：新建、重命名、复制、移动、删除、多选、拖拽排序；应用垃圾箱可恢复，也可使用系统回收站。
- **文件树与列表**：真实目录树、全部笔记/待办/标签/置顶视图、名称/时间/大小/手动排序、按目录独立记忆排序。
- **文档页签**：切换、关闭、复制相对/完整路径、资源管理器定位；未打开文档时可直接快速搜索。

### 检索与链接

- **全文检索**：SQLite 增量索引，支持标题、路径、标签、正文、字段、短语、通配、排除、OR 与日期筛选，可随时重建。
- **快速打开**：`Ctrl+P` 跨工作目录实时搜索，支持 `#标题` 跳转。
- **链接维护**：相对链接、`[[笔记#标题|显示文字]]`、同名候选选择、移动/重命名时自动维护入链出链；外部 HTTPS 链接经确认后交给系统浏览器。
- **属性与待办**：Front Matter 保留式编辑，未知字段不丢失；标签、别名、待办/完成、提醒、来源与置顶。

### 导入导出与本地工具

- **格式转换**：JEX/RAW、ENEX、HTML/ZIP、OneNote `.one`/`.onetoc2`/`.onepkg` 导入；Markdown、HTML、PDF 导出。
- **媒体与附件**：图片缩放、PDF 翻页/缩放、音视频播放；附件管理器显示引用位置并支持插入/清理。
- **离线能力**：中英文 OCR 模型随包提供；本地密码锁定（`.mflock`）、白板、AI 写作助手、本机 API/MCP。
- **浏览器剪藏**：`browser-extension/` 为 Chrome/Edge Manifest V3 扩展，可将选区或文章保存到本地工作目录。

### 插件与桌面集成

- **插件 SDK**：默认隔离运行，按工作目录授予文件权限；支持命令、菜单、工具栏、面板、表单、列表列与编辑器扩展，可在安全模式下一键暂停。
- **桌面集成**：自绘标题栏、托盘、全局唤起、单实例/深链、系统通知、外部编辑器与多窗口。
- **可配置更新**：填写自己的 HTTPS 更新清单，下载并校验后启动安装；不内置公共发布服务。

> 功能验收状态、明确差异与未完成项见 [ROADMAP.md](ROADMAP.md)，逐版本变更见 [CHANGELOG.md](CHANGELOG.md)。

## 快速开始

### 下载安装（推荐）

前往 [GitHub Releases](https://github.com/zouv/markfolio/releases) 下载最新 Windows 构建：

| 产物 | 说明 |
|---|---|
| `MarkFolio_*_x64-setup.exe` | NSIS 安装包（简体中文/English） |
| `MarkFolio_*_x64_zh-CN.msi` | MSI 安装包 |
| `MarkFolio_*_win-x64-unpack.zip` | 免安装版，解压后运行 `MarkFolio.exe` |
| `SHA256SUMS.txt` | 产物校验和 |

首次启动后点击「打开工作目录」选择已有的 Markdown 文件夹即可开始；顶部加号可打开更多目录。

### 从源码构建

**前置条件**

- [Rust](https://rustup.rs/) stable 与 Cargo（含 `cargo fmt`、`cargo clippy` 组件）
- [Node.js](https://nodejs.org/) `^20.19.0 || >=22.12.0` 与 npm
- Windows：MSVC Build Tools 与 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)（Windows 11 / 较新的 Windows 10 已自带）
- macOS：Xcode Command Line Tools
- Linux：`webkit2gtk-4.1`、`libgtk-3`、`libayatana-appindicator3` 等，见 [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

**构建与运行**

```bash
git clone https://github.com/zouv/markfolio.git
cd markfolio

sh manager.sh setup     # 安装前端依赖
sh manager.sh dev       # 开发模式：Vite + Rust，热更新；Ctrl-C 退出
sh manager.sh test      # tsc + Node 契约测试 + cargo test
sh manager.sh package   # 出包到 dist/dev 与 dist/release
```

> Windows 用户可在资源管理器里直接双击 `setup.bat`、`dev.bat`、`test.bat`、`package.bat`，无需 Git Bash。

## 使用入门

1. **打开工作目录**：选择现有 Markdown 文件夹；工作目录不会互相嵌套，关闭目录不会删除文件。
2. **编辑与保存**：默认停止输入约 1.2 秒自动保存，`Ctrl+S` 手动保存；关闭目录/窗口或退出前会先处理未保存内容。
3. **切换视图**：仅编辑、并排、仅预览；`Ctrl+Shift+P` 打开命令面板，`Ctrl+P` 快速打开笔记。
4. **管理笔记**：文件树与文档列表支持多选、拖拽、右键菜单、复制路径与资源管理器定位。
5. **扩展功能**：设置中可调整主题、字体、快捷键、Markdown 扩展开关与插件；插件开发见 [docs/04-插件开发.md](docs/04-插件开发.md)。

完整使用说明见 [docs/02-使用说明.md](docs/02-使用说明.md)。

## 开发与命令（manager.sh）

所有开发、测试、检查和打包命令的唯一来源是 `manager.sh`。Windows 使用 Git Bash / WSL 执行：

| 命令 | 说明 |
|---|---|
| `setup` | 首次安装前端依赖（`npm`；有锁文件时用 frozen/ci） |
| `dev` | 开发模式：`tauri dev`（Vite + Rust，热更新） |
| `web` | 仅启动 Vite 预览前端（浏览器里，IPC 不可用） |
| `build` | 构建前端到 `dist/web/`（`tsc --noEmit` + `vite build`） |
| `test` | 跑 tsc + Node 契约测试 + cargo test（全部跑完再汇总） |
| `test-ui` | 独立无头 Chrome 验证编辑、设置、排序、媒体、隔离插件与离线 OCR |
| `check` | `cargo fmt --check` + `cargo clippy -D warnings` + tsc；`--fix` 先整理 Rust 格式 |
| `package` | Release/Debug、安装器、免安装 zip、清单与 SHA256SUMS；附文档/插件示例/剪藏/许可；`--skip-build` 仅重新收集已有构建 |
| `clean` | 清理 `dist/`、`src-tauri/target`、`.runtime`（`--all` 连 `node_modules`） |
| `check-docs` | 文档体系机械体检（同 `sh check-docs.sh`） |
| `help` | 显示帮助 |

提交前至少运行：

```bash
sh manager.sh check
sh manager.sh test
sh manager.sh test-ui   # 修改界面时
```

## Windows 双击脚本

根目录的 `.bat` 是资源管理器里双击用的快捷入口，纯 cmd 直连 `npm` / `cargo`：

| 脚本 | 作用 |
|---|---|
| `setup.bat` | 安装前端依赖 |
| `dev.bat` | 启动 `tauri dev`（Ctrl+C 停止） |
| `build.bat` | 构建前端到 `dist/web/` |
| `test.bat` | 跑全部测试 |
| `package.bat` | 出包到 `dist/dev` 与 `dist/release` |
| `clean.bat` | 清理构建产物 |

设置 `MARKFOLIO_NO_PAUSE=1` 可跳过结尾暂停；非交互环境需要确认强制关闭运行中的实例时用 `MARKFOLIO_FORCE_CLOSE=1`。

## 目录结构

```text
src/                        # React + TypeScript 前端（App / Editor / api / styles）
src-tauri/                  # Rust 后端与 Tauri 配置
  src/lib.rs                # Tauri Builder 与 IPC 命令注册
  src/commands.rs           # #[tauri::command] 命令实现
  capabilities/default.json # 窗口权限（默认只有 core:default）
  tauri.conf.json           # 窗口 / CSP / 打包 / identifier / devUrl
  icons/                    # 各平台图标
tests/                      # Node 契约测试与 Playwright 界面测试
scripts/                    # 打包、资源同步、第三方声明与发布
docs/                       # 面向使用者的使用/维护文档
examples/plugins/           # 插件示例
browser-extension/          # Chrome/Edge 剪藏扩展
dist/                       # 构建产物（不入库）
manager.sh                  # 统一管理脚本（所有命令的唯一来源）
```

## 文档与约定

| 文档 | 内容 |
|---|---|
| [docs/](docs/00-目录.md) | 使用说明、技术栈、需求验收与插件开发 |
| [ARCHITECTURE.md](ARCHITECTURE.md) | 代码链路图谱（面向 AI 与维护者） |
| [ROADMAP.md](ROADMAP.md) | 总体计划、完成度与差异 |
| [CHANGELOG.md](CHANGELOG.md) | 按版本的发布变更 |
| [AGENTS.md](AGENTS.md) | AI 协作与开发规则 |

- **版本号唯一来源**：`src-tauri/Cargo.toml` 的 `version`；`tauri.conf.json` 不写版本，前端经 `app_info` 读取。
- **App 标识**：`src-tauri/tauri.conf.json` 的 `identifier`（`dev.markfolio.app`），发布后不可更改。
- **IPC 契约**：Rust 命令、`generate_handler!` 注册与 `src/api.ts` 封装三方一致，由 `tests/contract.test.mjs` 校验。
- **图标**：源文件在 `docs/icons/`，运行 `python docs/icons/_build.py` 重新生成。

## 已知限制

- 不提供同步、云分享、持久文件历史或自动备份；历史导航与撤销是编辑功能，不是文件版本库。
- 当前原生交付与验收以 **Windows** 为主；macOS/Linux 需要单独构建与验收。
- 不能直接安装未修改的 Obsidian 插件；插件使用自有 SDK，移植具体插件需审查其许可证。
- 全文索引、单文件与附件有体量限制；极大目录首次扫描可能需要等待。
- PDF 导出依赖本机 Edge/Chrome；系统通知、全局快捷键与托盘行为依赖操作系统设置。
- 远程图片、AI 服务、更新清单与插件仓库默认不启用，需要显式配置；外部链接受允许规则约束。

## 路线图

已完成里程碑与剩余范围见 [ROADMAP.md](ROADMAP.md)。当前版本 **0.7.2**，后续按问题与优先级规划补丁/小版本。

## 贡献

欢迎提交问题、建议与代码贡献：

1. Fork 仓库并从 `main` 创建分支。
2. 保持改动聚焦，遵循现有代码风格与目录约定。
3. 提交前运行 `sh manager.sh check` 与 `sh manager.sh test`；界面改动再跑 `sh manager.sh test-ui`。
4. 提交信息使用仓库约定的中文类别前缀（`新增：` / `修复：` / `变更：` 等），一次提交只保留一个主类别。
5. 提交 PR 时说明改动动机、用户可见变化与验证方式。

请勿在提交中包含本机路径、真实姓名/邮箱、密钥、日志或用户数据。安全问题请通过 GitHub 私密报告渠道联系维护者，不要在公开 Issue 中披露利用细节。

## 许可证

**项目自有代码尚未选择公开发布许可证**（License: Not chosen）。在补充许可证之前，请勿将本仓库代码用于再分发或商业用途；第三方依赖的许可证与来源声明随安装包提供，详见 [licenses/README.md](licenses/README.md) 与应用内「关于 → 第三方许可证」。

## 致谢

- 交互与功能参照：[Joplin](https://joplinapp.org/) 与 [Obsidian](https://obsidian.md/)；本项目为独立实现，未复制其核心代码。
- 构建基础：[Tauri](https://tauri.app/)、[Rust](https://www.rust-lang.org/)、[React](https://react.dev/)、[CodeMirror](https://codemirror.net/)、[Vite](https://vitejs.dev/)。
- 渲染与本地能力：markdown-it、KaTeX、Mermaid、highlight.js、PDF.js、Tesseract.js 等开源项目。

<p align="center"><sub>YOUR WORDS, YOUR FILES.</sub></p>
