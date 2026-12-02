# MarkFolio · 接力状态

## 状态快照

- 最近更新：2026-12-02；分支 main；版本 0.6.0（发版进行中）；远程 origin = https://github.com/zouv/markfolio.git。
- 0.6.0 发布进行中：Cargo.toml/Cargo.lock 已升至 0.6.0，CHANGELOG 已归档 `[0.6.0] - 2026-12-02`，Release Notes 在 `.runtime/release-notes.md`；测试与打包已通过，待提交、推送 main/v0.6.0 与上传 GitHub Release。
- 本轮交付：文件树定位当前文档；编辑区 Ctrl/Cmd+点击链接（外链应用内确认）；裸链接可见且强调色；编辑/格式化快捷键聚焦隔离；多行选区与正文列对齐；活动行整行色块并在框选时让位；引用竖线框选时隐藏；独立启动欢迎动效；窗口尺寸/位置/最大化恢复；Vite 忽略 dist/.runtime；打包发布逐条目替换；Markdown 标记与语法高亮/代码块主题化配色。
- 最后验证：`sh manager.sh check`（fmt/clippy/tsc）、44 项 Node、32 项 Rust（并行全套复现已知本地 API socket `10053`，单线程重跑通过）、60 项界面测试、`npm run web:build`、完整 `sh manager.sh package`（0.6.0 安装包/zip/SHA256SUMS）、`sh check-docs.sh --strict` 通过。窗口尺寸/位置与最大化恢复、Ctrl+点击外链确认框、链接强调色与启动欢迎层已在 `tauri dev`/WebView2 CDP 中实测。
- 0.5.0 已发布（Release/Debug zip、MSI、NSIS、SHA256SUMS）；0.4.0 及更早的原生验收仍独立待补，0.6.0 真实桌面验收待用户完成。

## 当前任务

0.6.0 发布（进行中）：提交 `变更：发布 MarkFolio 0.6.0` → 推送 main 与 `v0.6.0` → 上传 GitHub Release 资产并核验 → 收尾更新 HANDOFF/ROADMAP 发布记录。

## 待验收

- [ ] 0.6.0 安装包/免安装包可启动、版本显示 0.6.0；真实目录保存/冲突/编码、实时预览/工具栏/布局/右键菜单正常。
- [ ] 编辑区：文件树“定位当前打开的文档”；Ctrl+点击笔记/附件/HTTPS 链接（外链应用内确认）；快速搜索 Ctrl+A；裸链接强调色；浅/暗主题下 `#`、代码围栏、引用、列表符号、行内代码、代码高亮清晰；代码块/引用等多行框选左侧对齐；活动行色块/框选让位。
- [ ] 启动与窗口：冷启动显示欢迎动效后平滑进入主界面；调整窗口大小/位置或最大化后重启，几何与最大化状态恢复。
- [ ] 打包：`package.bat` / `sh manager.sh package` 全量构建与发布成功，dev 服务运行时也能打包。
- [ ] 旧任务：0.2.0/0.4.0 原生操作验收（真实目录、原生菜单/窗口/托盘等）仍暂停。

## 下一步

1. 完成 0.6.0 提交、标签、推送与 GitHub Release 上传，并核验资产名与大小。
2. 用户验收 0.6.0；发现问题时新开任务并更新 ROADMAP/CHANGELOG。
3. 不自动重启被用户关闭的应用；真实桌面/DPI/外部互通未测项不得写成已验证。

## 进行中（旧任务）

- [ ] 暂停：0.2.0/0.4.0 原生验收（真实目录/保存冲突、原生菜单/文件操作、退出与插件入口）。

## 续作位置

- 实时预览：`src/livePreview.ts` 的 `buildDecorations`/`livePreview`；块级 widget 必须走 StateField，不要在 ViewPlugin 里返回 block 装饰。GFM 裸地址是 `URL` 节点（父节点 Paragraph），只有父节点为 `Link` 的 URL 才隐藏。
- 编辑区链接：`src/Editor.tsx` 的 `linkTargetAt` + `domEventHandlers.mousedown` → `src/linkActions.ts` 的 `openMarkdownLink`；外链未允许时派发 `markfolio-external-link` 事件，由 App 的应用内确认框允许并持久化 `externalLinkHosts`（WebView2 的 `window.confirm` 可能不显示）。链接颜色用 `.cm-editor .cm-live-link *` 覆盖语法高亮色。
- 文件树定位：`src/components/FileTree.tsx` 的 `locateCurrent`，依赖 `treeRef` 与 `.tree-row[data-path]`；先展开祖先目录，再选中并聚焦行。
- 选区对齐：`src/Editor.tsx` theme 把水平 padding 放在 `.cm-line`（左 24 / 右 20），`.cm-content` 只保留垂直 padding；块级 widget 在 `src/styles.css` 用左右 margin 对齐正文列，活动行指示线改为 `.cm-activeLine::before`。
- 文档字符可读性：Markdown 标记用 `--marker`（无 opacity），块级源码行背景 `background-clip: content-box`，引用不再加 padding/border（竖线用背景画、`cm-live-selected` 时隐藏）；语法高亮用 `Editor.tsx` 的 `syntaxColors` + CSS `--syntax-*`，highlight.js 用 `:root .hljs-*` 覆盖。新增直接依赖 `@lezer/highlight`（仅 `tags`），已更新 package.json/lock。
- 活动行/选区：livePreview 对非空选区覆盖行加 `cm-live-selected`；`.cm-activeLine` 用 `--active-line` 整行色块，选中行通过 CSS 变透明，避免盖住选区；不要在活动行上用左侧竖线。
- 启动与窗口状态：主窗口/笔记窗口 config `visible=false`；App 挂载后立即恢复几何 → 窗口/WebView 底色设为欢迎层深色 `#0d1624` → 40ms 定时器（不要用隐藏窗口里的 rAF）→ `show`/`setFocus`，同时渲染 `StartupSplash`；`state.ready` 后欢迎层至少展示约 650ms 再淡出，随后窗口底色切回主题色。`trackWindowState` 用 localStorage `markfolio.window.main` 保存逻辑尺寸 + 物理位置 + 最大化；其 `onCloseRequested` 必须 `preventDefault()`，否则 Tauri 包装器会调用未授权的 `window.destroy`。capabilities 已加 show/set-focus/set-size/set-position/maximize/set-background-color/set-webview-background-color。
- 编辑器命令：`src/Editor.tsx` 的 `editorActions.format`/`toggleInline`/`toggleLinePrefix`/`toggleCodeBlock`；`capture`/`insertCaptured` 仍用于异步插入。
- 布局：`src/App.tsx` 的 `.view-modes` 与 `.editing-layout`；`src/Preview.tsx` 的 `maxWidth` 在 preview 布局下省略；紧凑布局在 `src/styles.css` 的 `.list-heading`/`.search-box`/`.sort-bar`/`.selection-bar`/`.document-navigation`/`.document-title`/`.pane-label`/`.format-toolbar`。
- 右键菜单与完整路径：`FileTabs.tsx`/`DocumentList.tsx`/`TitleBar.tsx`；完整路径走 `api.copyEntryPath` → Rust `external::copy_path`（arboard 写系统剪贴板，不返回绝对路径）；相对路径前端直接复制。
- 移动目录选择：`src/components/DirectoryPicker.tsx`（按需 `list_directory`、只列文件夹、禁用被移动项自身及子目录）；`App.tsx` 的 `submitEntry` 对 move/batch-move 调 `operateFiles(...,"move",目标目录)`。
- 两栏笔记菜单：`src/components/NoteMenuItems.tsx` 是唯一来源；`DocumentList.tsx` 与 `FileTree.tsx` 都复用它。文档列表空白区右键新建笔记走 `run("file.new")`；文件树目录左键同时 `setFolder` + `expand`，空白区菜单固定根目录。
- 菜单与排序：右键菜单用 window `pointerdown` 捕获 + Escape 关闭（不要全屏 context-backdrop）；排序用自定义 `.sort-menu`（不要原生 select）；活动行背景必须透明以露出选区。
- 测试：`tests/ui/editor.spec.ts`（实时预览、裸链接、Ctrl+点击、选区对齐、富文本/表格/粘贴）、`tests/ui/titlebar.spec.ts`（页签、快速搜索与 Ctrl+A）、`tests/ui/menus.spec.ts`（右键菜单、文件树定位按钮）；`appModule` 通过 `performance` 资源 URL 复用应用模块实例，避免 Vite 热更新产生双实例。
- 外部 AHK：只向 `Tauri Window` 投递关闭消息；`lib.rs` 的 `on_window_event` 在 `Focused(true)` 且可见时只 `window.show()`；不要恢复无可见性检查的版本。
- 打包目录占用：`vite.config.ts` 的 `server.watch.ignored` 必须包含 `**/dist/**`、`**/.runtime/**`；资源管理器也可能持有 `dist/release` 顶层目录。`publishPackageSet` 已改为逐条目替换旧产物（不重命名 `dist/release`），`renamePackageDirectory` 对 EPERM/EBUSY/EACCES 重试约 60 秒；排查持有者可用 Sysinternals `handle64 -a <路径>`。必要时仍可关闭占用后重试 `package --skip-build`。
- Rust 依赖新增 `arboard = "3"`（仅用于完整路径写系统剪贴板）；新增 IPC `copy_entry_path` 已同步 commands.rs/lib.rs/api.ts/契约测试。
- 版本唯一来源 `src-tauri/Cargo.toml`（当前 0.6.0）；0.4.0 使用自有 SDK，不假设可直接安装 Obsidian 插件。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
