# obsidsh-grind

DSH-Grind 的 Obsidian 桌面版迁移项目。

目标形态：Obsidian 原生学习界面与 Vault 数据层 + ACP v1 多 Agent 后端 + MCP 教学工具桥接。

## 当前状态（Gate C / v0.1 学习闭环，2026-12-31）

- 基线与上游：原项目 `SenmuuuuW/dsh-Grind` `origin/main@71d59cd`（包版本 `0.4.2`）；本仓库 `https://github.com/Fisfzy/obsidsh-grind`，版本 `0.1.0`。
- 已完成 T01–T23 基座、Vault 仓储、课程/诊断/小测/复习、原生视图外壳、白板、资料书架与 ACP Provider 的合并和 composition root 接通（`src/app/GrindRuntime.ts`、`src/app/GrindPlugin.ts`）。
- 原生已接入主页、课程页（摸底/路线/小测/管理/导出）、白板课堂页、回顾页和设置页；15 个 MCP 教学工具（5 `course_*`、6 `tutor_*`、3 `whiteboard_*`、`book_read`）通过本机 `127.0.0.1` 随机端口 HTTP loopback 挂载到 ACP 会话（不支持 HTTP MCP 的后端回退到 `main.js --obsidsh-mcp-bridge` stdio 桥）。

### 真实后端与实机验收状态（详见验收报告）

| 后端 | ACP 控制面 | 完整 Gate C 闭环（真实模型回合） | 说明 |
|---|---|---|---|
| DSH ACP（`dsh --profile acp`） | 通过 | **通过**（真实 macOS Obsidian 1.16.2 内核心流程亦通过） | 使用本机已登录的 `deepseek-account` 路由（`deepseek-flash`）；`deepseek-official` 因未配置 `DEEPSEEK_API_KEY` 失败（已如实记录） |
| Codex ACP（`@agentclientprotocol/codex-acp` 2.18.0） | 通过 | **通过**（重启原生会话 `session/resume` 复用 sessionId） | 模型 `gpt-6.3-astra`、推理档位 `low`，使用本机 Codex `config.toml` 配置的自定义 provider |
| Claude Code ACP（`@agentclientprotocol/claude-agent-acp` 0.120.1） | `initialize` 与 `session/new` 通过 | **未通过/未验证：缺登录授权** | 首个 `session/prompt` 返回 `-32000 Authentication required`；机器无 Claude 登录或 API Key |

- 详细证据、失败记录、未验证项见 [Gate C 集成与真实验收报告](docs/gate-c-verification.md)，以及 [功能矩阵](docs/baseline-matrix.md) §11 的当前实现/验收状态。
- 当前仍在推进 Gate C 之后的扩展包（实验 T30、文档 T31、语音 T32、网络课程 T33、分享/迁移 T34），本报告不宣称完整版 Gate D–F 完成。

## 文档

- [迁移基线与功能矩阵](docs/baseline-matrix.md)：99 项公开功能基线映射 + §11 Gate C 实现/真实验收矩阵
- [Gate C 集成与真实验收报告](docs/gate-c-verification.md)
- [Obsidian 原生迁移与 ACP/MCP 实施规划](docs/migration-plan.md)
- [v0.1 one-shot 实施规格](docs/one-shot-v0.1.md)
- [完整版 Swarm one-shot 执行规划](docs/swarm-full-version-plan.md)

## 开发与安装

要求 Node.js 24（`>=24 <25`）、pnpm 10.14。

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm build` 在仓库根目录生成发布三件套 `main.js`、`manifest.json`、`styles.css`。安装到开发 Vault 时，将这三个文件放入 `<Vault>/.obsidian/plugins/obsidsh-grind/`，在 Obsidian 设置中启用「DSH Grind」并在设置页选择 Agent 后端（DSH 需完成账号登录或配置 `DEEPSEEK_API_KEY`；Claude Code 需先完成 Claude 登录；Codex 使用其 CLI `config.toml`/登录配置）。

默认 `pnpm test` 中的真实模型 Gate C 闭环测试默认跳过（避免离线或常规回归产生计费调用），但会真实运行 DSH 控制面 `initialize/session/new/close` 测试（`tests/integration/dshRealBackend.test.ts`）。手动运行真实三后端 Gate C 验收：

```bash
pnpm build
OBSIDSH_GATE_C_REAL=1 OBSIDSH_GATE_C_BACKENDS=dsh,codex,claude pnpm vitest run tests/integration/gateCRealAcp.test.ts --reporter=verbose
```
