# MarkFolio · 接力状态

## 状态快照

- 最近更新：2026-12-12；分支 main；版本 0.7.2；远程 origin = https://github.com/zouv/markfolio.git。
- 发布约定：GitHub Release 只上传安装包、正式 zip + `SHA256SUMS.txt`；`dist/dev` 的 debug zip 仅本地排障，不上传。2026-12-12 修正包内文档白名单：不再带开发文档。
- 0.7.2 已发布：GitHub Release `v0.7.2`（https://github.com/zouv/markfolio/releases/tag/v0.7.2）已上传 Release/Debug zip、MSI、NSIS 与 SHA256SUMS；tag `v0.7.2` 指向发布提交 `ffb0c3c`。
- 0.7.2 交付：Markdown / 富文本切换按钮显示当前类型；仅编辑的 Markdown 实时预览应用 Things 标题/粗斜体/行内代码/引用强调色；编辑布局按工作目录保存（`workspaceModes`，切换页签恢复；设置与重置布局作用于当前目录）；CommonMark 渲染补齐（front matter 仅识别合法 YAML 映射、图片失败保留 alt、tel/ftp/irc 等协议保留 href）；Markdown 预览改用 Things 主题配色；查找 / 替换面板左上角浮动卡片并跟随语言；并排模式编辑/预览按源码行双向滚动对齐；修复面板输入框 Ctrl+A 误选整篇文档。
- 上轮交付：工作目录页签热/暖两态——启动只 hydrate 活动工作区，暖态保留页签/tree/catalog/文档缓冲，插件只随活动工作区启停，暖态文件事件改为约 5 分钟低频索引补齐，切回时 refresh + 恢复上次文档；切换时保留当前/脏文档的 EditorState。
- 最后验证：`sh manager.sh check`、`sh manager.sh test`（48 项 Node；32 项 Rust，2 项默认忽略）、72 项界面测试、完整 `sh manager.sh package`（0.7.2 安装包/zip/SHA256SUMS）、`sh check-docs.sh` 通过。真实桌面验收待用户完成。
- 0.7.1 / 0.7.2 真实桌面验收与 0.2.0/0.4.0 原生操作验收仍待补。

## 当前任务

无进行中任务。0.7.2 已发布并推送，等待用户桌面验收。

## 待验收

- 0.7.2 安装包/免安装包可启动且版本显示 0.7.2；实测工作目录布局隔离、CommonMark（普通 `---`、图片 alt、tel/ftp/irc 链接）、仅编辑 Markdown 强调色、Markdown / 富文本按钮显示当前类型、Things 预览配色、查找面板与并排滚动联动。
- 0.7.1 暖态页签切回能恢复上次文档与目录树；非活动工作区不常驻插件定时器；快速搜索与到期提醒仍能工作。
- 0.2.0/0.4.0 原生操作（菜单栏、列宽手柄、页签、窗口命令与托盘关闭/恢复）仍待实测。

## 下一步

1. 用户验收 0.7.2 桌面行为；发现问题时在 HANDOFF 新开任务并更新 ROADMAP/CHANGELOG。
2. 通过后按新问题规划 0.7.3 / 0.8.0。
3. 不自动重启被用户关闭的应用；真实桌面/DPI/外部互通未测项不得写成已验证。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
