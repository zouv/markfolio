# MarkFolio · 接力状态

## 状态快照

- 最近更新：2026-12-03；分支 main；版本 0.7.0；远程 origin = https://github.com/zouv/markfolio.git。
- 0.7.0 已发布：GitHub Release `v0.7.0`（https://github.com/zouv/markfolio/releases/tag/v0.7.0）已上传 Release/Debug zip、MSI、NSIS 与 SHA256SUMS；tag `v0.7.0` 指向发布提交。
- 本轮交付：工作目录页签热/暖两态——启动只 hydrate 活动工作区，暖态保留页签/tree/catalog/文档缓冲，插件只随活动工作区启停，暖态文件事件改为约 5 分钟低频索引补齐，切回时 refresh + 恢复上次文档；切换时只保留当前文档的 EditorState。
- 最后验证：`sh manager.sh check`、`sh manager.sh test`（46 项 Node，含 2 项热/暖行为；32 项 Rust，2 项默认忽略）、65 项界面测试、`sh check-docs.sh --strict` 通过。真实桌面验收待用户完成。
- 0.7.0 真实桌面验收与 0.2.0/0.4.0 原生操作验收仍待补。

## 当前任务

无进行中任务。工作目录热/暖两态已实现，等待用户验收。

## 待验收

- 工作目录热/暖两态：同时打开 3+ 个工作目录，启动/切换后确认暖态页签能恢复上次文档与目录树、编辑器可正常编辑保存；非活动工作区不再常驻插件定时器；快速搜索与到期提醒仍能工作（暖态索引最多滞后约 5 分钟，切回时立即补齐）。

## 下一步

1. 用户验收 0.7.0 与工作目录热/暖改动；发现问题时在 HANDOFF 新开任务并更新 ROADMAP/CHANGELOG。
2. 通过后按需规划 0.7.1 / 0.8.0。
3. 不自动重启被用户关闭的应用；真实桌面/DPI/外部互通未测项不得写成已验证。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
