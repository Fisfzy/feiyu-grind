# obsidsh-grind：Obsidian 原生迁移与 ACP/MCP 实施规划

更新日期：2026-12-31

当前状态：架构规划已定，下一步执行 P0 真实链路验证。

首版落地范围、文件结构、接口和验收合同见 [v0.1 one-shot 实施规格](one-shot-v0.1.md)。一次编排完成完整桌面版的多 Agent 方案见 [完整版 Swarm one-shot 执行规划](swarm-full-version-plan.md)。

## 1. 项目基线

### 原项目

- 仓库：`https://github.com/SenmuuuuW/dsh-Grind`
- 本地完整源码：`reference/dsh-grind`
- Claudian 本地完整源码：`reference/claudian`，版本 `2.3.67`，提交 `1b70dc0`
- 基线提交：`origin/main@71d59cd`
- 包版本：`0.4.2`
- 当前验证基线：352 个测试文件、4392 项测试通过

### 新项目

- 仓库：`https://github.com/Fisfzy/obsidsh-grind`
- 本地目录：`/Users/erhai/.orca/threads/838b07ea-5290-4fb5-9e15-a5da6b431865`
- 分支：`main`
- 首个平台：macOS 桌面 Obsidian
- 发布产物：`main.js`、`manifest.json`、`styles.css`

## 2. 已确定的技术路线

采用以下组合：

> Obsidian 原生前端 + ACP 多 Agent 后端 + MCP 教学工具 + Vault 数据层

核心职责划分：

- Obsidian 插件负责课程界面、白板、小测、复习、设置、权限、学习状态和 Vault 持久化。
- ACP Agent 负责模型请求、推理、工具选择和多步 Agent 循环。
- MCP 负责把受校验的教学工具提供给 ACP Agent。
- 本地教学服务是课程数据的权威来源，ACP 传输的工具结果只用于进度展示和 Agent 上下文。
- 首个后端使用 DSH ACP，再验证 Claude Code 或 Codex ACP。
- 首版以 ACP v1 为兼容基线；ACP v2 留待后续双栈适配。

不再走“插件内部自行实现完整模型 Agent Runtime”的主路径，也不把完整 DSH 宿主嵌入 Obsidian。

## 3. 总体架构

```text
┌─────────────────────────────────────────────┐
│ Obsidian / obsidsh-grind                    │
│                                             │
│ 原生主页、课程、白板、小测、复习和设置      │
│        ↑ 本地 Store 事件                    │
│ Course / Lecture / Recall / Library Service │
│        ↑                                    │
│ Vault 数据层                                │
│        ↑                                    │
│ obsidsh-teaching MCP Server                 │
│ 每门课独立作用域、路由凭证和写队列          │
└───────┬─────────────────────────────────────┘
        │ MCP stdio 或 127.0.0.1 HTTP
        │
┌───────┴─────────────────────────────────────┐
│ ACP Agent 子进程                            │
│ DSH / Claude Code / Codex / Generic ACP     │
│ 模型请求、推理、工具选择和 Agent 循环       │
└───────┬─────────────────────────────────────┘
        │ ACP JSON-RPC over stdio
        │
┌───────┴─────────────────────────────────────┐
│ Obsidian ACP Client                         │
│ initialize / new / prompt / cancel          │
│ resume / close / config / session/update    │
└─────────────────────────────────────────────┘
```

ACP 与 MCP 的边界：

- ACP：编辑器与 Agent 之间的会话、消息、权限、取消、模型和状态更新。
- MCP：Agent 与教学工具之间的 Schema、参数、执行和结果。
- Vault：真实学习状态和资料的持久化。

## 4. 关键运行流程

### 4.1 创建课程

1. 用户输入目标，或选择当前笔记、选区、文件和文件夹。
2. 插件创建 `courseId`、Vault 数据目录和该课程专用 Agent 工作目录。
3. 启动所选 Agent 后端并完成 ACP `initialize`。
4. 根据能力协商结果调用 `session/new`，传入课程 `cwd` 和教学 MCP Server。
5. 保存 `courseId`、`agentId`、`acpSessionId`、模型和推理档位的绑定。
6. 发送开始学习的 prompt。

### 4.2 Agent 出题、排课和讲课

```text
Agent
  → 调用 MCP 教学工具
  → obsidsh 工具处理器
  → Zod Schema 校验
  → Course/Lecture/Library Service
  → 串行写入 Vault
  → 本地 Store 事件通知视图
  → MCP 返回结果和 next
  → Agent 决定后续动作
```

首批工具：

- `course_ask`
- `course_plan`

后续工具：

- `course_gauge`
- `course_topics`
- `course_quiz`
- `tutor_state`
- `tutor_intake`
- `tutor_map`
- `tutor_ask`
- `tutor_judge`
- `tutor_blueprint`
- `whiteboard_teach`
- `whiteboard_listen`
- `whiteboard_pictures`
- `book_read`

### 4.3 用户答题和操作

1. 原生视图把回答或操作写入本地服务。
2. 插件向对应的 ACP 会话发送 `session/prompt`。
3. Agent 读取工具结果中的最新状态并继续教学。
4. Vault 更新后，界面显示新题目、路线、白板段落或反馈。

### 4.4 插话、取消和后台备课

不假定所有 Agent 都支持 DSH 内部的 `steer`：

- 普通输入进入课程级串行队列。
- 用户插话时，优先取消非必要的后台备课，再发送用户问题。
- 停止操作发送 `session/cancel`。
- 每次运行携带本地 `runId` 和课程 revision，丢弃已经失效的迟到结果。
- 一个 ACP 会话同时只运行一个主 prompt，其他请求在插件中排队。

### 4.5 重启恢复

按后端能力选择：

1. 支持 `session/resume`：直接恢复，不要求历史回放。
2. 只支持 `session/load`：加载会话并忽略已经存在于本地的重复展示。
3. 不支持恢复：新建 ACP 会话，注入本地课程状态摘要后继续。

本地 Vault 状态始终保留，Agent 会话历史不是唯一的数据副本。

## 5. 多 Agent 后端设计

### 5.1 适配器

```text
AgentAdapter
├── DSHAdapter
├── ClaudeACPAdapter
├── CodexACPAdapter
└── GenericACPAdapter
```

每个适配器声明并验证：

- 启动命令、参数、环境变量和工作目录。
- ACP 协议版本。
- MCP stdio、HTTP 支持。
- `resume`、`load`、`close` 和会话列表。
- 模型与推理档位配置。
- 文本、图片和资源提示能力。
- system prompt 或工作区指令能力。
- 权限模式和取消行为。

### 5.2 DSH 首个后端

DSH 官方 `@deepseek-ai/dsh-acp` 已提供：

- ACP v1。
- 持久会话创建、列举、恢复和关闭。
- stdio 和 Streamable HTTP MCP。
- 模型与推理档位。
- 文本和符合条件的图片。
- 权限请求和取消。

其当前边界包括：不支持 `session/load`、fork、终端、客户端文件系统和交互式 elicitation。DSH 适配器按官方实际能力实现，不补造不存在的协议能力。

### 5.3 教学协议注入

按优先级处理：

1. 支持 `systemPrompt.append` 时直接追加教学协议。
2. 支持工作区指令时，在课程专用目录生成受信任的 `AGENTS.md`。
3. DSH 专用模式可由轻量 profile 插件注入系统协议。
4. 其他后端使用首次 prompt 携带静态协议，每次请求携带动态学习状态。

## 6. MCP 本机桥接与安全

参考 Claudian 的 `LoopbackSessionToolServer` 设计：

- 仅监听 `127.0.0.1`，使用系统分配的随机端口。
- 每门课或每个 ACP 会话使用不可预测的独立路由凭证。
- 校验 Host、Content-Type 和请求体上限。
- 拒绝带浏览器 Origin 的请求。
- 路由撤销时中止正在执行的工具。
- 不在日志、课程导出或 Agent 消息中记录凭证。
- 对只支持 stdio MCP 的 Agent 提供绝对路径启动的 stdio-to-loopback 桥。
- 启动子进程时不经过 shell，命令和参数分开传递。

权限原则：

- 默认不开放客户端终端和全 Vault 文件系统能力。
- Agent 的 `cwd` 限定到当前课程目录。
- 内部只读教学工具可按策略允许。
- Shell、Vault 外路径、付费搜索和外部网络操作必须请求用户确认。

## 7. 原生前端规划

主要视图：

- 学习主页：新建课程、继续学习、学习记录和今日回顾。
- 课程页：摸底、路线、进度、小抄、分享和课程管理。
- 白板页：讲课、播放、提问、圈选、笔记、小测和复述。
- 聊天视图：课程对话、Agent 状态和权限交互。
- 设置页：Agent 后端、模型、语音、存储和隐私。

Obsidian 入口：

- Ribbon 和命令面板。
- 当前笔记与选区命令。
- 文件和文件夹菜单。
- 今日回顾提醒。

实现约束：

- `Plugin`、`ItemView`、`Component`、`Modal`、`Setting` 和 `Menu`。
- 所有监听、DOM 事件和定时器通过注册接口清理。
- 子组件由 `addChild()` 托管。
- Markdown 使用 `MarkdownRenderer.render()`。
- 禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML` 和 `eval`。
- 类名统一使用 `dsh-grind-` 前缀。
- 样式复用 Obsidian CSS 变量。
- 网络请求统一使用 `requestUrl()`。
- 桌面版设置 `isDesktopOnly: true`，Node 能力仅放在桌面平台层。

课程和设置页面原生实现。v0.1 不引入 React，白板先完成原生 SVG/Canvas 基础渲染；后续若复杂实验阻塞迁移，再单独评审是否在受管 `ItemView` 中过渡复用 React 渲染器。

## 8. Vault 数据规划

数据分层：

- `Plugin.loadData()/saveData()`：设置、轻量索引和内部状态。
- SecretStorage：API Key 和其他敏感配置。
- Vault 可配置目录：课程、讲课、小测、书架、图片、笔记和导出内容。

写入要求：

- 保留现有 Schema 版本和 revision 防覆盖语义。
- 每门课独立串行写队列。
- 后台文本更新使用 `Vault.process()`。
- 活动编辑器内容优先使用 Editor API。
- Frontmatter 使用 `FileManager.processFrontMatter()`。
- 路径统一使用 `normalizePath()`。
- 用户可见课后笔记和小抄使用 Markdown。
- 回放与工具状态使用经过 Schema 校验的 JSON。
- 处理异常中断、Obsidian Sync 外部修改和版本迁移。

## 9. 从 DSH 到本仓库的代码迁移表

| DSH 现有代码 | 本项目目标 | 方式 |
|---|---|---|
| `src/model` | `src/core/model` | 优先直接迁移并保留测试 |
| `src/host/*/protocol.ts` | `src/core/protocols` | 保留教学协议，移除 DSH 注入依赖 |
| `src/host/*/tools.ts` | `src/core/tools` | 提取处理器，通过 MCP 暴露 |
| DSH Storage Store | `src/core/store`、`src/platform/vault` | 保留串行写入和 revision |
| DSH Agent 调度 | `src/acp` | 替换为 ACP 会话管理 |
| React 课程与主页 | `src/views` | Obsidian 原生重写 |
| 白板与实验计算 | `src/whiteboard`、`src/labs` | 保留纯计算，适配挂载与生命周期 |
| Node PDF/Office/OCR | `src/platform/documents` | macOS 桌面优先复用和改造 |
| Node 语音与网络 | `src/core/voice`、`src/platform/http` | `requestUrl()` 和桌面音频能力 |
| DSH 更新器 | Obsidian 发布流程 | 版本检查与社区插件更新 |

## 10. 分阶段实施计划

### P0：ACP/MCP 真实链路验证

只实现两个工具：`course_ask` 和 `course_plan`。

必须完成：

1. 创建 Obsidian 桌面插件骨架和独立开发测试 Vault。
2. 启动 DSH ACP，完成初始化、能力协商和会话创建。
3. 挂载教学 MCP Server。
4. Agent 出题，原生视图显示问题。
5. 用户答题，Agent 生成课程路线。
6. Vault 保存课程和路线。
7. 验证取消、进程退出、重启恢复。
8. 再用 Claude Code 或 Codex ACP 跑同一流程。

验收门槛：两个真实 Agent 后端都能完成相同的最小教学流程，失败时有明确能力和错误提示。

### P1：稳定运行底座

- ACP 连接、进程生命周期、会话映射和能力注册表。
- MCP loopback 服务和 stdio 桥。
- 权限、日志脱敏、任务队列和异常恢复。
- Course、Lecture、Recall 的 Vault 仓储。
- 移植纯模型、Schema 和工具校验测试。

### P2：完整桌面学习闭环

- 原生主页、摸底、路线、课程设置和聊天。
- `whiteboard_teach` 和白板段落显示。
- 小测、复习、课后笔记和写回 Vault。
- 完成当前笔记到课程、讲课、小测、重启恢复和回顾的闭环。

### P3：完整教学功能

- 圈选、插话、纠错、重讲和费曼复述。
- 全部实验、电路、论文、教材、试卷和网络课程。
- Mac OCR、PDF、Office、语音和离线分享。

### P4：兼容矩阵、迁移和发布

- DSH、Claude、Codex 的逐功能兼容矩阵。
- DSH 历史课程与学习记录转移包。
- 全量回归、性能、安全、进程泄漏和 Obsidian 实机验收。
- 发布规定的三个插件文件。

## 11. 验收与测试

最低要求：

- `pnpm typecheck`、`pnpm build`、`pnpm test` 全部通过。
- 可迁移的领域测试逐条保留，DSH HTTP 测试改为本地服务测试。
- 新增 ACP 能力协商、消息归一化、取消、恢复和异常退出测试。
- 新增 MCP Schema、权限、路由凭证、请求上限和撤销测试。
- 验证重复启用/禁用插件后无残留进程、监听器、定时器和音频任务。
- 真实验证长课程、大 PDF、离线、超时、重复点击和 Vault 外部修改。
- 导出内容不得包含 API Key、路由凭证或未经选择的资料。

## 12. 风险与控制点

- Agent 能力差异：通过初始化能力矩阵和真实后端测试控制。
- 教学协议注入差异：提供 system prompt、工作区指令和 DSH profile 适配。
- 工具结果不一致：视图读取本地 Store，不依赖各 Agent 的 rawOutput 格式。
- 并发与迟到结果：课程写队列、runId、revision 和取消共同控制。
- ACP 版本变化：首版锁定 v1 兼容范围，v2 单独增加适配，不混用生命周期假设。
- 白板工作量：先打通段落显示，再决定复杂渲染器的原生迁移节奏。
- 本机服务安全：loopback、随机路由、权限确认和卸载清理必须早于公开测试。

## 13. 下一步

从 P0 开始，在当前 `main` 分支建立最小插件骨架和测试环境，先验证 `course_ask`、`course_plan` 及其所需的最小 CourseService。

P0 完成后，根据真实 Agent 行为确定 P1 的兼容层范围，再进入完整页面和白板迁移。首个连续开发批次按 [v0.1 one-shot 实施规格](one-shot-v0.1.md) 执行，交付范围覆盖五个首版工具和完整学习闭环。

## 参考资料

- Claudian：`https://github.com/yishentu/claudian`
- ACP TypeScript SDK：`https://agentclientprotocol.com/libraries/typescript`
- ACP 会话与 MCP：`https://agentclientprotocol.com/protocol/v1/session-setup`
- ACP Prompt Turn：`https://agentclientprotocol.com/protocol/v1/prompt-turn`
- ACP v2 迁移说明：`https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v2/migration.mdx`
- DSH ACP：`https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/acp/acp`
- Obsidian 插件规范：`https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines`
