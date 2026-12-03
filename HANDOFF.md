# MarkFolio · 接力状态

## 状态快照

- 最近更新：2026-12-03；分支 main；版本 0.6.0；远程 origin = https://github.com/zouv/markfolio.git。
- 0.6.0 已发布：GitHub Release `v0.6.0`（https://github.com/zouv/markfolio/releases/tag/v0.6.0）已上传 Release/Debug zip、MSI、NSIS 与 SHA256SUMS；tag `v0.6.0` 指向发布提交 `93caadb`。
- 本轮交付：编辑区完整右键菜单（剪贴板、撤销/重做、查找、行与表格操作，以及标题/强调/上下标/脚注/定义列表/表格/公式/Mermaid/ABC/Fountain/Wiki 链接/目录/Front Matter 等 Markdown 语法）；README 按开源仓库规范重写；清理文档与代码中与第三方笔记应用相关的描述（README 致谢保留参照说明），并按用户要求未记入 CHANGELOG。
- 最后验证：`sh manager.sh check`、44 项 Node 契约测试、65 项界面测试、`cargo test --no-run`、`npx vite build`、`sh check-docs.sh --strict` 通过。真实桌面验收待用户完成。
- 0.6.0 真实桌面验收与 0.2.0/0.4.0 原生操作验收仍待补。

## 当前任务

无进行中任务。编辑区右键菜单、README 重写与第三方笔记应用描述清理已完成并验证，等待用户桌面验收；发现问题时再开新任务。

## 下一步

1. 用户验收 0.6.0 与编辑区右键菜单；发现问题时在 HANDOFF 新开任务并更新 ROADMAP/CHANGELOG。
2. 通过后按需规划 0.6.1 / 0.7.0。
3. 不自动重启被用户关闭的应用；真实桌面/DPI/外部互通未测项不得写成已验证。

<!-- vibe-coding-starter 2026-11-11.1 · 文档体系版本标记 -->
