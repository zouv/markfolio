# MarkFolio · 接力状态

## 状态快照

- 最近更新：2026-12-05；分支 main；版本 0.7.1；远程 origin = https://github.com/zouv/markfolio.git。
- 0.7.1 已发布：GitHub Release `v0.7.1`（https://github.com/zouv/markfolio/releases/tag/v0.7.1）已上传 Release/Debug zip、MSI、NSIS 与 SHA256SUMS；tag `v0.7.1` 指向发布提交 `66aafd8`。
- 本轮交付：工作目录页签热/暖两态——启动只 hydrate 活动工作区，暖态保留页签/tree/catalog/文档缓冲，插件只随活动工作区启停，暖态文件事件改为约 5 分钟低频索引补齐，切回时 refresh + 恢复上次文档；切换时保留当前/脏文档的 EditorState。
- 最后验证：`sh manager.sh check`、`sh manager.sh test`（46 项 Node，含 2 项热/暖行为；32 项 Rust，2 项默认忽略）、65 项界面测试、完整 `sh manager.sh package`（0.7.1 安装包/zip/SHA256SUMS）、`sh check-docs.sh --strict` 通过。真实桌面验收待用户完成。
- 0.7.1 真实桌面验收与 0.2.0/0.4.0 原生操作验收仍待补。

## 当前任务

无进行中任务。0.7.1 已发布并推送，等待用户桌面验收。

## 待验收

- 0.7.1 安装包/免安装包可启动且版本显示 0.7.1；同时打开 3+ 个工作目录，确认暖态页签切回能恢复上次文档与目录树、编辑保存正常；非活动工作区不再常驻插件定时器；快速搜索与到期提醒仍能工作（暖态索引最多滞后约 5 分钟，切回时立即补齐）。

## 下一步

1. 用户验收 0.7.1；发现问题时在 HANDOFF 新开任务并更新 ROADMAP/CHANGELOG。
2. 通过后按需规划 0.7.2 / 0.8.0。
3. 不自动重启被用户关闭的应用；真实桌面/DPI/外部互通未测项不得写成已验证。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
