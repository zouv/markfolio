# MarkFolio · 代码链路图谱

## 0. 架构

React 在 Tauri 的本地 WebView 内运行；Rust 管理用户选定的目录、文件、监听、索引和设置。Markdown 文件是正文来源。SQLite 只存可重建搜索索引，不用数据库替代文档，不提供同步、持久历史版本或自动备份。

## 0.5 作用域路由

| 任务 | 必读 | 可忽略 | 入口 |
|---|---|---|---|
| 主布局、标题栏、页签、文件操作 | src/App.tsx、src/components/TitleBar.tsx、FileTabs.tsx、src/commands.ts | 打包 | §2.1 |
| 编辑、保存、会话 | src/Editor.tsx、src/components/EditorContextMenu.tsx、src/store.ts、src/settings.ts、src/types.ts | 插件安装 | §2.1、§3 |
| 快速搜索、文件页签 | src/components/NoteManagement.tsx、FileTabs.tsx、src/store.ts | 打包 | §2.1、§3 |
| Markdown 预览与链接 | src/Preview.tsx、src/markdown.ts | 打包 | §2.1 |
| 查找面板、编辑与预览滚动 | src/Editor.tsx（search 配置与主题）、src/scrollSync.ts、src/markdown.ts（data-line） | 打包 | §2.1、§3 |
| 文件、搜索、监听、IPC | library/files/index/links/crypto.rs、commands.rs、src/api.ts、tests/ | CSS | §2.2、§4 |
| 导入导出、桌面、本地服务 | transfer/desktop/native_menu/external/ai/api_server.rs、对应 components | 编辑内核 | §2.2 |
| 插件 | src/plugins/、docs/04-插件开发.md | 打包 | §2.3 |
| 测试与发布 | manager.sh、scripts/、src-tauri/build.rs、Cargo.toml | 业务组件 | §6、§7 |

## 1. 文件职责

| 位置 | 职责 |
|---|---|
| src/main.tsx、App.tsx | React 挂载、主布局、对话框调度、自动保存、原生事件、启动显示与窗口状态调度 |
| src/components/StartupSplash.tsx | 启动欢迎层：品牌图标与进度动效，主界面就绪后淡出 |
| src/windowState.ts | 主窗口尺寸/位置/最大化状态：localStorage 持久化、恢复与显示前校验 |
| src/components/TitleBar.tsx | 自绘标题栏：应用菜单、工作目录页签排序/关闭、窗口命令与缩放手柄 |
| src/components/MenuBar.tsx | 标题栏菜单栏：读取 menu.json 渲染文件/编辑/视图等下拉菜单，复用命令启用与勾选状态 |
| src/components/FileTabs.tsx | 列表+编辑器顶部的文档页签栏：切换、关闭、右键菜单（相对/完整路径复制、资源管理器定位）与未打开状态 |
| src/components/DirectoryPicker.tsx | 移动/批量移动对话框的目录树选择器：按需加载文件夹、展开/选中、禁用被移动项自身及其子目录 |
| src/components/NoteMenuItems.tsx | 笔记右键菜单共享项：复制名称/相对/完整路径、资源管理器定位、移动/回收站/属性/链接/全选；文档列表与文件树复用同一份，避免菜单漂移 |
| src/components/AboutDialog.tsx | 关于对话框：应用图标、名称、版本、说明、焦点循环与关闭路径 |
| src/commands.ts、shortcuts.ts | 稳定核心命令 ID、快捷键规范化与冲突校验 |
| src/fileOperations.ts、settings.ts | 批量文件操作与变更摘要、设置草稿差量合并和搜索目录、工作目录编辑布局（`workspaceMode`/`workspaceModePatch`） |
| src/components/ | 文件树、设置、冲突比较、按钮及插件面板 |
| src/store.ts、types.ts | 工作区独立会话、热/暖激活、文档缓冲、保存队列、类型与相对路径 |
| src/Editor.tsx、livePreview.ts | CodeMirror 6 单一编辑内核、实时预览/富文本装饰（代码块按真实源码行渲染、仅隐藏围栏标记）、主题化语法高亮（`syntaxColors`）、编辑器命令与设置重配；查找面板用 `search({top:true})` + 主题内的 `.cm-panels*` 浮动卡片样式，文案经 `EditorState.phrases` 跟随语言；Ctrl/Cmd+点击链接经 linkActions.ts 打开；右键派发 `markfolio-editor-menu` 自定义事件 |
| src/scrollSync.ts | 编辑区与预览区双向滚动联动：以 Markdown 源码行号为锚点插值，仅并排模式启用；回传的 scroll 事件用方向标记忽略，避免两侧互相追逐 |
| src/components/EditorContextMenu.tsx | 编辑区右键菜单：剪切/复制/粘贴、撤销/重做、查找、行与表格操作，以及全部受支持 Markdown 语法（标题、强调、上下标、脚注、定义列表、表格、公式、Mermaid、ABC/Fountain、Wiki 链接等）的插入与切换 |
| src/linkActions.ts | 编辑区链接打开：相对笔记/附件/媒体与 HTTPS 外链，复用 externalLinkHosts 允许规则 |
| src/markdown.ts、Preview.tsx | Markdown 解析、标题锚点、任务切换、附件与图表渲染；块级 token 写入 `data-line` 源行号，供滚动联动定位 |
| src/api.ts | 所有 IPC 的唯一 TypeScript 封装 |
| src/plugins/sdk.ts、runtime.ts、isolated.ts、public/plugin-frame.* | SDK 1/2、工作区实例、默认隔离 Worker/iframe 与显式可信 ESM、生命周期 |
| src/metadata.ts、conversion.ts | Front Matter 保留式修改（仅合法 YAML 映射视为 front matter）、HTML 转换 |
| src/components/NoteManagement、DocumentList、Media、TransferDialog | 属性/标签/跨目录快速搜索、文档列表（标题+篇数同行、自定义排序菜单、空白右键新建/打开目录）、附件/垃圾箱、导入导出 |
| src/components/AdvancedSettings、DesktopTools、Integrations、OcrDialog、Whiteboard | 高级设置、更新/锁定、AI/API、离线 OCR、画板 |
| src-tauri/src/library.rs | 工作区授权根、最近打开记录、文件编码、冲突检测、索引、插件安装、设置 |
| src-tauri/src/commands.rs、lib.rs | 异步 IPC、原生对话框、命令注册、窗口与菜单 |
| src-tauri/src/menu_state.rs | 隐藏原生菜单的可用/勾选状态与快捷键更新 |
| src-tauri/src/files/index/links/crypto.rs | 附件/垃圾箱、可重建索引、链接维护、本地加密 |
| src-tauri/src/transfer/plugin_service.rs | 格式转换、插件安装/仓库与文件权限校验 |
| src-tauri/src/desktop/native_menu/external/ai/api_server.rs | 托盘/窗口/更新、菜单、外部编辑、凭据与 AI、本地认证服务 |
| tests/、src-tauri/tests/ | 契约、保存队列、插件清理、真实文件测试 |
| src/styles.css、print.css | 主题、布局、打印；Markdown 预览的 `--md-*` / `--atom-*` 颜色变量分浅/暗两套（取自 Things 2.1.20，MIT），`.markdown-preview` 与 `.cm-live-*` 共用 |
| docs/icons/、public/markfolio-icon.png、src-tauri/icons/ | 图标矢量源、生成脚本、应用内图标与各平台生成图标 |
| manager.sh、scripts/、*.bat | 模板运行、检查、事务打包入口 |
| docs/、根文档、.claude/ | 使用说明、AI 协作规则、计划与接力状态 |

## 2. 常见入口

### 2.1 界面与会话

| 改什么 | 入口 |
|---|---|
| 菜单与工具栏行为 | TitleBar 的应用菜单/最近打开子菜单/窗口命令；MenuBar 的分组下拉（menu.json）；App 的 dispatchRef.current、menuSignature；coreCommands；menu_state::update |
| 工作目录页签 | TitleBar：order/active、closeWorkspace、moveWorkspace、右键菜单（资源管理器打开目录）；+ 调用 openWorkspace 后插入到右侧；store::activate/hydrate 负责暖态按需加载 |
| 文档页签 | FileTabs：session.documents 为页签集合、session.file 为活动项；store::closeDocument；editorActions.prune；右键复制相对/完整路径 |
| 文档列表右键 | DocumentList：标题与篇数同行、排序/反转/摘要详情为统一按钮组（自定义排序菜单）；空白区右键新建笔记或在资源管理器中打开；笔记菜单复用 NoteMenuItems；完整路径走 Rust `copy_entry_path` |
| 文件树右键与目录展开 | FileTree：顶部显示工作区名+显示/隐藏第二栏与刷新/定位当前文档按钮，不再显示根目录行；笔记菜单复用 NoteMenuItems；目录菜单新建笔记/目录、复制路径、资源管理器打开；空白右键根目录新建；目录左键单击展开/收起 |
| 编辑区链接打开 | Editor 的 domEventHandlers mousedown → linkTargetAt（Link/Autolink/URL）→ linkActions::openMarkdownLink；Ctrl/Cmd+点击生效，外链沿用 externalLinkHosts 确认规则 |
| 编辑区右键菜单 | Editor 的 contextmenu 处理器阻止原生菜单并派发 `markfolio-editor-menu` → App 渲染 EditorContextMenu；菜单项经 editorActions.format/copy/cut 或 run(commandId) 执行，右键落在选区外时先折叠光标到点击位置 |
| 查找 / 替换面板 | Editor 的 `search({top:true})` + 同一状态里的 `EditorState.phrases`；`theme()` 内 `.cm-panels.cm-panels-top` 与 `.cm-search` 规则负责左上角浮动卡片、紧凑按钮与两行布局；`editorActions.find` 调 openSearchPanel |
| 编辑与预览滚动联动 | Editor 的 split 模式副作用调用 `scrollSync.ts::attachScrollSync(view, preview)`；预览块级元素靠 `markdown.ts` 写入的 `data-line` 作为锚点，编辑区用 `lineBlockAtHeight` / `lineBlockAt` 做行 ↔ 像素换算 |
| 移动目录选择 | App::submitEntry 的 move/batch-move 分支；DirectoryPicker 调 `list_directory` 按需加载文件夹；operateFiles(...,"move",目标目录) 统一更新缓冲/历史/树 |
| 快速搜索 | NoteManagement::QuickOpen、App 的 nav.quickOpen；跨工作目录 catalog/树回退、实时过滤与高亮 |
| 关于对话框 | AboutDialog；应用菜单 app.about 打开，closeAbout 恢复焦点；第三方资源入口打开独立 ToolWindow |
| 新建、移动、删除、复制、多选 | App::submitEntry、FileTree；fileOperations::operateFiles/moveEntry；store::selectFiles |
| 自定义快捷键 | shortcuts::normalizeShortcut/validateShortcuts/effectiveShortcut；SettingsContent 的 keymap；App 的 keyboard（WebView 统一处理） |
| 保存、目录状态 | createAppStore 的 save、refresh、openDocument、closeWorkspace、closeDocument、moveWorkspace、persistSettings；flushDocuments |
| 启动与窗口状态 | 主窗口 config `visible=false` → App 挂载后立即恢复几何、把窗口/WebView 底色设为欢迎层深色并 `show` → 主界面 `state.ready` 后欢迎层淡出；`trackWindowState` 监听 Resized/Moved/CloseRequested 写 localStorage |
| 文本编辑与撤销 | Editor、editorActions；状态缓存键为工作区 ID + 相对路径；capture/insertCaptured 保存并映射原选区，失败返回 false |
| 富文本、表格、独立排序 | livePreview 的语法树装饰（活动行源码 / 富文本隐藏标记、工具栏切换样式）、tableEditing::editTable；settings::noteSortFor/noteSortPatch |
| Markdown 渲染 | createRenderer、prepareMarkdown、createTOC、toggleTask；Preview；front matter 仅在合法 YAML 映射时剥离，预览配色在 styles.css 的 `--md-*` 变量与 `.markdown-preview` 规则，实时预览的 `.cm-live-code/quote/table` 复用同一组变量 |
| 编辑布局（按工作目录） | settings::workspaceMode/workspaceModePatch；App 计算当前 `viewMode` 并渲染 `.mode-*`；Editor/Preview 用同一 helper；SettingsContent 的布局项与重置作用于当前目录；`settings.workspaceModes` 持久化，旧 `settings.mode` 作为默认值 |
| 选项、插件配置 | SettingsDialog::apply、settingsDraftPatch/settingsCatalog；store::applySettings；即时布局操作用 updateSettings |
| 冲突处理 | ConflictDialog::keepMine、store.reload；保存仍验证磁盘版本 |

### 2.2 Rust

Library::open/resolve/list/read/write/create/rename/delete/duplicate 是文件入口；reindex/search 管理检索；attach 管理 notify 监听；plugins/install_plugin 管理插件文件；external_link 校验 HTTPS 与允许的网站。

commands::access 将阻塞文件操作移入 spawn_blocking，再锁定 SharedLibrary。commands.rs 不写界面逻辑；native_menu 从 scripts/sync-menu.mjs 生成的 menu.json 建隐藏原生菜单（不注册加速键），可见的应用菜单由 TitleBar 渲染。文件模块实现通过 Library，保持授权与版本校验。

### 2.3 插件

contextFor 绑定实例工作区；synchronizePlugins 对照启用状态，创建、停止或取消实例；pendingCleanup 在异步载入期间也及时清理。importPlugin 从本地安装的自包含 ESM 创建定义；重新安装会卸载旧实例；SDK 通过 editor.codeMirror 提供宿主 state/view 模块供扩展复用。processPluginBlocks 执行代码块渲染。

## 3. 重点链路

- 打开目录：原生选择 → canonical 根校验 → Library 按规范根路径摘要注册稳定 ID → 不含绝对根路径的 WorkspaceInfo → 独立 Session。重复目录激活，嵌套目录拒绝。每次打开同时把规范根写入最近列表（最多 10 条，去重置顶）。
- 打开最近：TitleBar 打开应用菜单时读取 `recent_workspaces`（只返回 id/name/available）→ 点击调用 `open_recent_workspace` → Rust 按 id 在持久化列表中查找根目录 → 重新 canonical 校验并走打开目录链路。已关闭的工作目录仍保留在最近列表，绝对根路径不回传网页。
- 编辑保存：CodeMirror 事务 → Buffer 的 text/dirty/revision → 每文档 Promise 队列 → SHA-256 基准版本比较 → 同目录临时文件 sync 与原子替换 → 更新 savedText。保存期间继续输入，完成后保留新的 dirty 内容。
- 外部修改：notify 发送工作区 ID → 防抖 refresh → 未修改缓冲刷新；有修改缓冲保留内容并标记冲突。用户比较后选择磁盘内容或用当前磁盘版本保存自己的内容。
- 批量操作：压缩祖先/子项重复选择 → 锁定源工作区的编辑与关闭 → 移动/复制先保存受影响缓冲，删除拒绝未保存项 → 逐项操作并报告部分失败 → 更新原工作区缓冲路径/选择/导航 → 刷新列表与索引。复制使用 create_new，保留原字节且不覆盖同名目标。
- 设置：打开时复制基线与草稿 → 搜索定位/快捷键校验 → 按实际编辑字段合并当前设置 → 串行写盘成功后应用；失败保留原状态。插件数据按字段合并，保留后台会话/插件变化；取消丢弃未应用草稿，插件安装独立立即执行。
- 菜单与快捷键：核心注册保留 coreCommands ID，插件命令带工作区命名空间 → 同一 overrides 用于应用菜单/命令面板/键盘 → 串行 update_menu 更新可用和勾选状态、先清旧绑定再设新绑定。自定义标题栏隐藏原生菜单，快捷键由 WebView 键盘处理器统一执行；原生菜单加速键关闭，避免同键触发两次；单独 Delete 仅作用于文件列表/树。
- 标题栏菜单栏：MenuBar 读取 `src-tauri/menu.json` 渲染分组 → 每个菜单项用 App 的 menuSignature 结果（id/enabled/checked/shortcut）显示状态 → 点击经同一 run/dispatch 执行；menu.json 同时供隐藏原生菜单使用，改菜单分组或标题时两处一起生效。
- 标题栏与窗口：主窗口 decorations=false → TitleBar 使用 data-tauri-drag-region 拖动/双击最大化 → 自绘最小化/最大化/关闭调用 window API → 边缘手柄 startResizeDragging；关闭仍进入 onCloseRequested 的保存/托盘/退出流程。
- 启动显示与窗口状态：主窗口与笔记窗口 `visible=false` → App 挂载后立即恢复主窗口几何、把窗口/WebView 底色设为欢迎层深色并 `show`，同时渲染 `StartupSplash`；`state.ready` 后欢迎层至少展示约 650ms 再淡出，窗口底色随后切回主题色。窗口状态存 localStorage，尺寸用逻辑像素、位置用物理像素，离屏位置不恢复。
- 工作目录/文件页签：工作目录页签绑定 state.order/active，拖动经 moveWorkspace 重排；只有活动工作区按热态运行（目录树、文档、插件、即时刷新与索引），非活动页签保留 tree/catalog/文档并在切回时由 hydrate 统一 refresh、恢复上次文档和增量索引；文件页签来自 session.documents，点击 openDocument，关闭先保存再删除缓冲并由 editorActions.prune 清理编辑器缓存。
- 快速搜索：Ctrl+P → QuickOpen 合并各工作目录 catalog（空索引回退文件树）→ 标题/路径/别名/标签模糊评分与高亮 → Enter 激活所属工作目录并打开笔记，#标题 跳转。
- 编辑布局：`settings.workspaceModes[active]` → `workspaceMode()` 解析出 `viewMode` → App 渲染 `.mode-*`、工具栏高亮与条件渲染 → 用户点击工具栏/`view.cycle`/`view.reset`/设置对话框时用 `workspaceModePatch()` 只写当前工作目录；未设置时回退 `settings.mode`。
- Markdown 渲染：`splitFrontMatter` 先判断 `---` 之间是否为合法 YAML 映射 → 只有映射才剥离为元数据，否则交回 CommonMark（分隔线/Setext 标题正常渲染）→ markdown-it 解析 → DOMPurify 净化（保留安全链接协议、按 alt 语义保留图片替代文本）→ Preview 渲染附件/图表/插件块。
- 查找与滚动联动：`search({top:true})` 让查找面板固定在顶部 → theme 用 `.cm-panels.cm-panels-top` 绝对定位成左上角浮动卡片，close 固定右上角，输入与按钮分两行 → 预览侧块级 token 带 `data-line`，scrollSync 把编辑区可见行与预览块锚点互相插值；程序化滚动带来的回传事件由方向标记忽略。
- Markdown 预览配色：取自 Things 2.1.20（@colineckert，MIT；见 `licenses/overrides/MIT-things-theme.txt`）→ `styles.css` 的 `--md-*`/`--atom-*` 变量分浅/暗两套 → h1/h2 正文色、h2 2px 下划线，h3 蓝 / h4 黄（大写）/ h5 红，粗体斜体粉色、引用青绿斜体、黄色高亮、Atom One 代码高亮 → 实时预览的 heading/strong/em/code/quote/table 复用同一组变量；浅色链接与引用文字为满足对比度在原色基础上加深。
- 检索：扫描或文件事件 → 按 mtime 纳秒与大小跳过未变文件 → SQLite 事务更新 catalog → 字段/排除/OR/短语/通配/日期筛选和评分。索引可删除重建；不缓存加密正文。
- 插件：安装清单/入口/样式 → 默认停用 → 各工作区启用 → 命令/设置/面板/编辑扩展注册 → 停用或关闭时清理。所有异步写入带原工作区 ID。
- 导出：exportHtml 净化与渲染 → 内嵌本地附件/字体/图表/乐谱/剧本 → 保留选中笔记的 HTML/PDF 链接，不嵌入未选正文 → Rust 校验目标与写盘。transfer.rs 使用 htmd 转换 HTML/ENEX/OneNote。
- AI/API：完整服务地址规范化摘要决定凭据身份；AI 请求与插入绑定发送时原笔记。LocalApi 只监听本机，绑定启动工作目录，停止/关闭目录使令牌失效，响应按 Content-Length 并半关闭发送端。
- 多窗口退出：prepare-exit 广播 → 每窗口保存/关闭保护 → exit_response 汇总；任一拒绝或超时取消退出。
- 外部链接：页面先检查 HTTPS → 首次允许该网站 → 持久化主机名单 → Rust 再校验协议与精确主机 → 固定系统程序打开浏览器。附件仍限制在工作目录。

## 4. 接口契约

IPC 清单由 commands.rs、lib.rs 与 api.ts 一致定义并由 tests/contract.test.mjs 核验；当前增加元数据/链接/附件/转换、插件文件服务、桌面/加密/AI/API 命令。新增命令必须三方一起改。

- 文件参数为 workspaceId + 相对 path；保存额外带 text、expectedVersion、encoding。Rust 使用 snake_case，IPC 使用 camelCase。
- `recent_workspaces` 返回 `{id,name,available}[]`（最近打开，最多 10 条，不含根路径）；`open_recent_workspace` 接收 `recentId`，只接受该列表内的 id。最近记录随 state.json 持久化；旧配置首次加载时用当前工作目录补齐。
- Document 含 path/text/version/encoding/lineEnding；前端统一 LF，保存时恢复原 CRLF；支持 UTF-8、UTF-8 BOM、UTF-16 LE/BE BOM。
- WorkspaceInfo 只含 id/name/available。Snapshot 含 workspaces/settings；首次 settings 必须为空对象。
- AppError 含 code/message；NOT_FOUND 与 IO 分开，CONFLICT 暂停自动保存，其他暂时保存错误允许手动重试。
- Settings 的主题、编辑、布局是应用级；sessions 与 plugins 按工作区 ID 隔离；externalLinkHosts 存允许的网站主机。`workspaceModes` 是工作区 ID → `split/editor/preview`；未命中时回退 `settings.mode`（新目录的默认布局）。
- Settings.folderSorts 是工作区 ID → 相对目录 → sort/reverseSort；perFolderSort 决定是否采用目录级排序，全部/待办等视图采用全局排序。配置草稿按嵌套字段差量合并。
- Settings.shortcuts 为 commandId → 组合键字符串；缺省用默认键，空字符串取消绑定。Session.selected/selectionAnchor/mutating 是内存内的工作区选择/操作状态。update_menu 接收 id/enabled/checked?/shortcut 数组；duplicate_entry 返回新文件的相对路径。
- `copy_entry_path` 接收 workspaceId + 相对 path，在 Rust 侧 canonical 校验后直接写系统剪贴板，只返回 null，**不把绝对路径回传网页**；`reveal_entry`、`open_local_file` 同理。移动/批量移动把目标目录传给 `fileOperations::operateFiles(...,"move",目录)`，文件名保持不变。
- SDK 公开接口以 sdk.ts 为准。默认隔离插件在 opaque iframe 的 Worker 执行，仅白名单消息转发；文件访问后端逐次校验工作区授予权限。trusted 模式拥有宿主页面能力，需要显式授权，不能当作沙箱。

## 6. 运维

- 命令唯一来源 manager.sh，README 与 Windows 脚本保持一致。
- 版本唯一来源 Cargo.toml；标识 dev.markfolio.app；Vite 端口读取 tauri.conf.json。
- 主可执行文件名为 MarkFolio：Cargo `[[bin]]` 与 `tauri.conf.json` 的 `mainBinaryName` 保持一致；scripts/package.mjs 优先按 mainBinaryName、其次 `[[bin]]` 名称从 target 收集产物。
- 产物 dist/web、dist/dev、dist/release；用户设置、插件、索引在系统 app_data_dir。
- scripts/sync-assets.mjs 从锁定包同步 OCR/PDF/公式字体，再调用 third-party.mjs 收集许可/署名和 MPL/EPL 组件包源码。public/third-party 为生成资源；许可证缺失阻止构建。新增 Rust 依赖后先跑 `node scripts/third-party.mjs`；上游 crate 没有许可文件时（如 `clipboard-win` 的 BSL-1.0）需在 `licenses/overrides/` 补标准文本并在 third-party.mjs 映射，否则 `beforeBuildCommand` 会让 `tauri build` / `package.bat` 失败。
- scripts/package.mjs 在 Release/Debug 包中复制文档、插件示例、剪藏、第三方目录，并分别建立 unpack-manifest.json；安装器的 bundle.resources 带相同资源。
- 运行时测试目录、日志及界面检查样本在被忽略的 .runtime；不捆绑真实用户文件。
- 主窗口 `decorations=false`（笔记窗口同样自绘），TitleBar 负责拖动、最大化/还原、最小化、关闭与边缘缩放；capabilities 只额外开放这些窗口命令权限，以及启动显示/窗口状态恢复所需的 show、set-focus、set-size、set-position、maximize、set-background-color 与 webview 的 set-webview-background-color。原生菜单仍挂载但隐藏，且不注册加速键。
- tests/ui 与 playwright.config.ts 使用独立无头 Chrome 检查合成 React 交互，结果在 .runtime/ui-results；覆盖标题栏、文件页签、Ctrl+P、关于对话框、编辑区右键菜单与既有编辑器/插件流程，不验证真实文件 IPC 或原生窗口拖动。

## 7. 长期约束与已知局限

- 普通文件不自动插入 ID/front matter；保留未知属性、支持的编码与换行类型。
- checked_relative 拒绝绝对路径、冒号、反斜杠和上级逃逸；canonical 校验防止链接越界。移动/删除选中的链接时操作目录项本身。
- 历史导航和会话内撤销是编辑功能，不是持久文件历史；临时替换文件完成后不保留旧版本。
- 后台结果必须绑定原工作区，禁止用当前全局目录决定写入位置。
- CodeMirror 实例按工作区/文档缓存，编辑期间只同步内容，不逐键重建视图；实时预览的块级 widget 必须由 StateField 提供（ViewPlugin 不允许块装饰），装饰按文档/选择行变化重建，避免每个按键都全量重算。
- 代码块不能整体替换成 block widget：块 widget 在行号 gutter 中没有行号，且 widget 高度与源码行数不一致，选中进入源码时会把下方内容（含行号）整体推移。代码块改为按真实源码行加行装饰并内联隐藏 `CodeMark`/`CodeInfo`，渲染/源码行数与高度一致；表格、公式、Front Matter、分隔线等没有逐行行号需求的块仍用 block widget。
- Windows 打包目录提升遇到暂时文件占用时有有限重试，并通过 scripts/move-package.ps1 做范围校验后使用原生移动；失败保留待发布目录并回滚旧产物。
- 打包收集安装器通过 package-lib::isInstallerForVersion 筛选当前完整版本，保留旧构建缓存但不将旧版安装器混入交付目录。
- MSI 使用 zh-CN 构建，避免默认 en-US 1252 代码页无法保存中文文档文件名；NSIS 使用简体中文/英文。
- 原生测试使用独立 tests/library.rs；build.rs 给测试链接 Tauri 的 Common Controls v6 资源，避免 Windows 的 TaskDialogIndirect 入口缺失。应用和库的自动空测试已关闭，真实文件测试仍全部执行。
- 搜索重建持有服务锁，极大目录的首次扫描可能需要等待；索引/已保存缓冲可限量。隔离 CSP/实际权限及生命周期由界面和 Rust 验证；可信模式仍拥有同页面完整能力。
- Markdown 与富文本共用 CodeMirror：Markdown 档只在活动行显示源码标记，其余行按语法树渲染；富文本档始终隐藏标记，工具栏按选区切换样式并直接写回 Markdown。表格、公式、图片在选区外渲染为只读块，代码块按真实源码行渲染并隐藏围栏标记，点击/选中进入源码。Fountain 预览/导出共用 fountain-js。
- GFM 表格后没有空行时，`@codemirror/lang-markdown` 会把后续普通段落并入 `Table` 节点；实时预览替换表格前必须按实际表格行裁剪范围（`tableRange`），否则会隐藏后续段落，且块高度把行点击映射串到表格。表格等块 widget 的 `estimatedHeight` 应接近实际内容高度，避免后续行偏移。
- CodeMirror 块级 widget 的高度映射按 border-box 测量，**不包含 margin**；不要给 `.cm-live-rule`、`.cm-live-frontmatter` 等块 widget 加垂直 margin（用 padding、border 或背景代替），否则后续正文与行号会整体错位，点击标题行会串到下一行。
- 完整路径复制只能在 Rust 侧写剪贴板：网页只拿到相对路径；不要把工作目录 root 或绝对路径返回给 WebView。目录选择器只列文件夹，移动文件夹时禁用其自身及子目录，避免把目录移入自身。
- 文档列表与文件树的笔记右键菜单复用 `NoteMenuItems`；新增/调整笔记菜单项只改共享组件，避免两栏菜单再次漂移。文件树目录左键同时切换当前目录与展开状态；空白区域右键菜单固定创建在根目录。
- 编辑区右键菜单由 `Editor.tsx` 的 `contextmenu` 处理器派发 `markfolio-editor-menu`，不要在 App 里重复监听原生 DOM。右键落在选区外时先 `view.dispatch({selection:{anchor:pos}})` 折叠光标，落在选区内保留选区；菜单项通过 `editorActions.format/copy/cut` 或 `run(commandId)` 执行，新增 Markdown 语法时同时扩展 `formatChange` 与菜单分组。
- 右键菜单不要用全屏 `context-backdrop` 拦截：遮罩会让第二次右键落空并弹出 WebView 原生菜单。用 `window` 的 `pointerdown`（捕获）+ Escape 关闭，并只忽略 `.context-menu` 内部点击；这样右键另一项会直接切换到新菜单。排序下拉同理不要依赖原生 `select`（WebView2 深色弹层不可控），用自定义菜单。
- 活动行使用整行 `--active-line` 色块表达（不再画左侧竖线）；有实际选区（非光标）的行由 livePreview 加 `cm-live-selected`，CSS 在该类上把活动行背景与引用竖线让位给选区色，避免不透明行背景盖住框选。引用行不要加 padding/border，竖线用背景画，框选时隐藏。
- 编辑类快捷键（`edit.*` / `format.*`）只在事件目标位于 `.cm-content` 内时执行；不能用 `.cm-editor`：CodeMirror 的查找面板与跳转行对话框也挂在 `.cm-editor` 下，宽判断会劫持这些输入框的 Ctrl+A、Ctrl+Z 等原生编辑键，误选/撤销整篇文档。
- 编辑/预览滚动联动不要按 `scrollTop` 比例同步：图片、表格、代码块与实时预览 widget 的高度差异会让两侧持续漂移。预览块级 token 的 `data-line` 由 `markdown.ts` 的 markfolio-attributes 规则写入；新增/调整 Markdown 渲染规则时若丢弃该属性，滚动对齐会退化成比例估算。
- CodeMirror 查找面板用 `EditorView.theme` 覆盖样式时要多带一层 `.cm-panels` 前缀（如 `.cm-panels .cm-search label`）：`@codemirror/search` 的 baseTheme 在面板首次打开时追加，选择器同权重且顺序在后，否则覆盖不生效。
- 编辑器水平留白必须放在 `.cm-line` 上，不能放 `.cm-content`：CodeMirror 整行选区从 content 左边界 + 行内边距开始绘制，放在 content 上会让选区左右各多出内容内边距、压到行号一侧。块级 widget 不在 `.cm-line` 内，需要自带左右 `margin` 对齐正文列。
- GFM 裸地址在语法树中是 Paragraph 下的 `URL` 节点（不是 `Autolink`）；只有父节点为 `Link` 的 URL 才是 `[标签](地址)` 的目标并应隐藏，其余 URL 是正文，必须保持可见并加 `.cm-live-link`。
- 主窗口与笔记窗口启动时 `visible=false`；App 挂载后立即恢复几何并把窗口/WebView 底色设为欢迎层深色 `#0d1624` 再 `show`，`StartupSplash` 覆盖全屏，`state.ready` 后淡出（至少约 650ms）。等待首帧用 `setTimeout` 而不是 `requestAnimationFrame`（隐藏窗口里的 rAF 可能被 WebView2 暂停）。主窗口状态存 localStorage（`markfolio.window.main`），恢复前校验尺寸下限与显示器范围。浏览器测试环境不显示欢迎层，避免遮挡界面断言。
- 窗口状态监听用的是第二个 `onCloseRequested`：监听器内必须 `event.preventDefault()`，否则 Tauri 的包装器会在这个监听里调用未授权的 `window.destroy`（即使 App 的关闭监听已 preventDefault，各监听拿到的 event 对象互不影响）。
- Vite 的 `server.watch.ignored` 必须包含 `dist/`、`.runtime/` 与 `src-tauri/`：开发服务器监视 `dist/` 会持有待发布目录句柄，`package` 的发布阶段移动旧 `dist/release` 时会报 Access denied。
- Rust `api_server` 的 HTTP 用例偶发 `ConnectionAborted`（本机套接字/并行执行导致），单独重跑即可通过；整包 `cargo test` 失败时先排除这两个网络用例再判断是否为代码回归。
- 编辑布局按工作目录保存在 `settings.workspaceModes`：读取一律用 `workspaceMode(settings, workspace)`，写入用 `workspaceModePatch`；不要直接读全局 `settings.mode`，否则切换工作目录会串布局。`settings.mode` 只作为未单独设置目录的默认值。
- Markdown / 富文本实时预览的 heading、strong、monospace、quote 颜色由 `.cm-live-*` 装饰（Things `--md-*`）提供；`syntaxColors` 中对应 tag 不要再写死 `color`，否则语法高亮 span 会盖掉装饰色。代码块 token 仍由 `syntaxColors` 着色，不要一起移除。
- `splitFrontMatter` 只在 `---` 之间是合法 YAML 映射时剥离 front matter：CommonMark 文档常以 `---` 分隔线开头，不能把 `---\n文字\n---` 当成元数据吞掉。`updateMetadata` 仍会拦住“有分隔块但 YAML 语法错误”的文档，避免在坏 YAML 前再插一段 front matter。
- 图片加载失败时不要覆盖作者的 `alt`：保留 alt 语义，用 `.markdown-image-error` / `data-error` 表示失败；否则 CommonMark 图片替代文本会被“无法预览”之类的状态文案替换。
- 预览净化的 URI 白名单要保留 `tel:`、`ftp:`、`irc:`、`sms:` 等标准安全协议，继续拦截 `javascript:`、`data:`、`file:`；放宽前先确认不会把可执行协议带进 WebView。
- Markdown 预览新增颜色时把值同时加到 `:root` 与 `:root[data-theme="dark"]` 的 `--md-*` / `--atom-*` 变量，不要直接写死浅色值；配色来源为 Things 2.1.20（MIT，`licenses/overrides/MIT-things-theme.txt`），浅色链接与引用文字为满足 ≥4.5 对比度做了加深，不要无故改回主题原值。测试 `tests/ui/editor.spec.ts` 会检查链接、行内代码、引用、表头对比度以及 Things 的 h2 下划线、h3 颜色、h4 大写和黄色高亮；实时预览的 `.cm-live-*` 只在确有对应装饰类时同步，不要为预览区专属语法强行造编辑器装饰。
- Windows 资源管理器也会持有 `dist/release` / `dist/release/unpack` 目录本身（即使窗口在别的目录，标签页/预览也可能持有）。`publishPackageSet` 因此不能重命名顶层发布目录，而要**逐条目**把旧内容移入 `stage/previous`、再把新内容移入原目录；`renamePackageDirectory` 对 EPERM/EBUSY/EACCES 重试约 60 秒。排查时可用 Sysinternals `handle64 -a <path>` 找到持有者。
- WebView2 中 `window.confirm` 可能不弹出（用户侧表现为“点了没反应”）：编辑区外链确认走 `markfolio-external-link` 事件 + App 内确认框，不要再依赖 `window.confirm`。其余组件里残留的 `window.confirm` 同样应逐步迁移到应用内确认。
- 语法高亮会给链接内部的 URL span 单独设置颜色；只给 `.cm-live-link` 父节点设置 `color` 时链接仍显示高亮色。需要 `.cm-editor .cm-live-link *` 这类更高优先级规则统一为强调色。
- 不要依赖 CodeMirror 默认语法高亮色（`defaultHighlightStyle` 按浅色背景设计，暗色下 URL/关键字不可读）：`Editor.tsx` 的 `syntaxColors` 与 `styles.css` 的 `--syntax-*` 变量提供浅/暗两套配色；highlight.js 的 `github.css` 也用 `:root .hljs-*` 覆盖为同一组变量。新增直接依赖 `@lezer/highlight` 仅用于 `tags`。
- Markdown 标记用 `--marker` 且不要再降低 opacity（浅色/暗色都需约 4.5:1 对比度）。块级源码行背景（代码块/表格/公式/Front Matter）用 `background-clip: content-box`；引用行不要加 padding/border（选区从行内边距后开始），竖线改用背景绘制，否则选区左侧会与正文列错位。
- 图标由 docs/icons/_build.py 从 markfolio.svg 生成：无头 Edge 按 2048 渲染、洋红抠图后独立缩放；headless Edge 窗口高度比 `--window-size` 少约 92 px，脚本多开窗后再裁剪，避免底部截断。改图标后重跑脚本并核对 src-tauri/icons 与 docs/icons 输出一致。
- 自定义标题栏下不要把快捷键交回原生菜单：WebView2 会先消费 Ctrl+P 等浏览器快捷键，且原生菜单加速键已关闭；核心命令统一走 App 的 keyboard 处理器，避免重复或漏触发。应用菜单的“退出”只显示系统级 `Alt+F4`，不再默认绑定 `Ctrl+Q`；`Alt+F4` 触发的是窗口关闭流程（受“关闭窗口时最小化到托盘”影响），菜单项本身仍直接请求退出。
- `menu.json` 是菜单分组/标题的唯一来源：Rust 隐藏原生菜单与 React MenuBar 都读取它；新增核心命令时同时更新 coreCommands（执行/快捷键）与 menu.json（菜单位置），否则菜单栏不会出现该项。
- `.workspace-columns` 内文件列表手柄的 `order` 必须取 `Math.min(listOrder, editorOrder) + 1`，不能写死为 1；写死会让手柄落到侧栏与文件列表之间，拖动时看似调整左栏、实际改变文件列表宽度。
- 标题栏空白区用 data-tauri-drag-region="deep"；按钮、role=tab、菜单和窗口缩放手柄必须保持可交互或显式标记 data-tauri-drag-region="false"，否则会误触窗口拖动。
- 关闭到托盘时不要 `await window.hide()` 并把拒绝当成失败：WebView2 隐藏后可能无法回传该 IPC 响应，隐藏实际已生效；应忽略 hide 的响应错误，否则会误报“关闭已取消：failed to send message to the webview”。
- 外部工具必须按 `ahk_class Tauri Window` 定位主窗口：进程还有 `Tao Thread Event Target` 等辅助窗口，向 Tao 辅助窗口投递 `WM_CLOSE` 会销毁事件循环消息目标，表现为自定义 IPC 仍正常、所有 `plugin:window|*` 都报 `failed to send message to the webview`。
- 外部 `WinShow` 只改 Win32 状态，不同步 Tao 的 `VISIBLE` 缓存，后续 `hide/maximize` 可能因状态无变化而失效。`lib.rs` 在 `Focused(true)` 且窗口实际可见时仅调用 `window.show()` 同步缓存；实际已隐藏时跳过，避免延迟焦点事件撤销隐藏。不要额外 `webview.show()` 或 `webview.set_focus()`。
- 文件页签栏放在 list+editor 的 workspace-main 内，默认位于第 2+3 栏顶部；layoutOrder 仍控制 list/editor 顺序，关闭页签前先保存，避免静默丢失未保存内容。
- 工作目录页签采用热/暖两态：启动只 hydrate 活动工作区；暖态保留页签、tree、catalog 和文档缓冲，但停止插件实例/定时器、不按文件事件刷新界面，只做低频（约 5 分钟）索引补齐，切回时立即 refresh + 恢复 `restoreFile`，仅在 `stale` 或首次加载时增量补索引。插件只在活动工作区运行（`synchronizePlugins` 只看 active）；`settings.sessions` 持久化用 `file || restoreFile`，避免暖态尚未加载文档时覆盖上次路径；切走时只保留当前文档的 EditorState，其余按需重建。快速搜索与提醒读取暖态 catalog，可能滞后到激活或低频补齐。
- 独立实现，未复制 Obsidian 核心；源码插件移植需按各许可证审查。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
