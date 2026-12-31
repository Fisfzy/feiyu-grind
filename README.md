# obsidsh-grind

DSH-Grind 的 Obsidian 桌面版迁移项目。

当前目标是先完成 macOS 桌面版本：Obsidian 提供原生学习界面和 Vault 数据能力，ACP 负责连接不同的 Agent 后端，MCP 负责向 Agent 提供课程、诊断、白板、小测和资料读取工具。

## 当前状态

- 本地分支：`main`
- 上游仓库：`https://github.com/Fisfzy/obsidsh-grind`
- 原项目基线：`SenmuuuuW/dsh-Grind` 的 `origin/main@71d59cd`，包版本 `0.4.2`
- DSH-Grind 完整参考源码：`reference/dsh-grind`
- Claudian 完整参考源码：`reference/claudian`，版本 `2.3.67`，提交 `1b70dc0`
- 当前阶段：迁移架构已经确定，等待 P0 技术验证

## 文档

- [迁移基线与功能矩阵](docs/baseline-matrix.md)：99 项公开功能、352 个测试文件、4392 项基线测试及 426 个实验的逐项映射
- [Obsidian 原生迁移与 ACP/MCP 实施规划](docs/migration-plan.md)
- [v0.1 one-shot 实施规格](docs/one-shot-v0.1.md)：首版用户流程、目录结构、接口、数据格式、实施顺序和验收合同
- [完整版 Swarm one-shot 执行规划](docs/swarm-full-version-plan.md)：多 Agent 任务 DAG、工作区所有权、集成门和完整版验收

## 开发范围

第一阶段聚焦 macOS 桌面端，插件设置 `isDesktopOnly: true`。首个 Agent 后端使用 DeepSeek Harness 的官方 ACP 能力，再用一个 Claude Code 或 Codex ACP 后端验证通用性。

在 P0 完成前，优先验证真实链路，不提前批量搭建页面：创建课程、Agent 调用 `course_ask`、用户答题、Agent 调用 `course_plan`、Vault 保存、取消和重启恢复。
