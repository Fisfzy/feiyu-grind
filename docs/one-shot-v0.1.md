# obsidsh-grind v0.1 one-shot 实施规格

本文是 `docs/migration-plan.md` 的首版执行附件。目标是在一轮连续实现中交付一个可以在 macOS Obsidian 中实际学习、可恢复、可测试的桌面版本，而不是只完成插件骨架。

采用 `docs/swarm-full-version-plan.md` 时，本文定义的 v0.1 是完整版编排中的 Gate C，不是最终交付上限。

## 1. 首版目标

用户能够完成以下流程：

1. 安装并启用插件，配置一个 ACP Agent。
2. 输入学习目标，或把当前笔记/选区作为资料。
3. Agent 通过 MCP 生成摸底问题。
4. 用户在原生 Obsidian 视图中答题。
5. Agent 生成路线，用户编辑并确认。
6. Agent 通过 `whiteboard_teach` 生成一段课程，用户以原生白板播放。
7. 用户可以提问、停止和继续。
8. Agent 生成小测，用户答题并看到解析。
9. 课程、进度、小测和复习安排保存到 Vault。
10. 关闭并重开 Obsidian 后恢复原课程。
11. 课后笔记写回 Vault，并链接到原始笔记。

### 首版包含

- macOS 桌面 Obsidian 插件。
- 原生主页、课程页、白板基础播放、小测、回顾和设置。
- ACP v1 客户端、Agent 进程管理、能力协商、会话绑定。
- DSH ACP 后端，以及一个 Claude Code 或 Codex ACP 后端验证。
- MCP 教学工具和本机安全桥接。
- Markdown/TXT/当前 Vault 笔记资料。
- 文本、标题、术语、公式和基础 SVG 白板动作。
- Vault 持久化、重启恢复、取消和错误恢复。
- 中文界面优先，保留英文文案扩展点。
- 首版开放“短时间搞懂”和“长期自学”；复习备考、论文阅读在对应状态和资料能力完成后再开放入口。

### 首版不纳入

以下能力仍属于迁移总纲的 P3/P4，不阻塞 v0.1：

- 426 个实验的完整原生改造。
- 完整电路编辑器。
- PDF、Office、扫描件和 Mac OCR。
- 高级圈选、画笔、荧光笔和自由白板笔记。
- TTS、ASR、GPT-SoVITS。
- 离线 HTML 播放器和 DSH 历史数据转移。

首版遇到尚未支持的白板动作时显示明确的“当前版本无法显示，可请导师重画”入口，不静默丢弃教学内容。

## 2. 固定技术决策

### 插件与构建

- 插件 ID：`obsidsh-grind`
- 初始版本：`0.1.0`
- `minAppVersion`：`1.13.0`
- `isDesktopOnly`：`true`
- 构建：Node.js 24、pnpm、TypeScript、esbuild
- 主入口：`src/main.ts`
- 样式入口：`src/style/index.css`
- 输出：根目录 `main.js`、`manifest.json`、`styles.css`
- `main.js` 使用 CJS，`obsidian`、`electron` 和 Node builtins 保持 external。
- `reference/` 只读，不参与主项目打包，不向其中写实现代码。

### 首版依赖基线

以下来自本地两个参考项目或 DSH-Grind 当前锁文件，实施时锁定到 `pnpm-lock.yaml`：

- `@agentclientprotocol/sdk`：`1.4.0`，与 DSH ACP 当前依赖一致。
- `@modelcontextprotocol/sdk`：`1.32.1`。
- `zod`：`4.6.7`。
- `katex`：`0.16.47`。
- `obsidian`：`1.13.0`，开发类型依赖。
- `typescript`：`6.0.2`，开发依赖。
- `esbuild`：`0.28.1`，开发依赖。
- `vitest`：`5.0.5`、`jsdom`：`26.1.0`，测试依赖。
- `@types/node`：Node 24/25 兼容类型，按实际安装版本锁定。

v0.1 不引入 React。网络请求使用 Obsidian `requestUrl()`；ACP Agent 自身的网络活动由对应 CLI 管理。

### 代码风格

- TypeScript 严格模式，启用 `noUncheckedIndexedAccess`、`exactOptionalPropertyTypes` 和 `noImplicitOverride`。
- 类文件使用 PascalCase，普通工具和模型文件沿用 DSH-Grind 的 camelCase/kebab-case。
- 生产代码不使用 `console.*`，通过受控日志接口输出脱敏错误。
- 不添加无实现的 TODO、空按钮或假数据页面。

## 3. 目标目录结构

```text
src/
├── main.ts
├── app/
│   ├── GrindPlugin.ts
│   ├── GrindSettings.ts
│   ├── GrindEvents.ts
│   └── GrindController.ts
├── core/
│   ├── model/                 # 从 DSH-Grind 迁移的纯模型
│   ├── protocols/             # 课程、白板、资料协议
│   ├── services/
│   │   ├── CourseService.ts
│   │   ├── LectureService.ts
│   │   ├── RecallService.ts
│   │   └── LibraryService.ts
│   └── tools/
│       ├── TeachingTool.ts
│       ├── CourseTools.ts
│       ├── LectureTools.ts
│       └── BookTools.ts
├── acp/
│   ├── AgentAdapter.ts
│   ├── AgentRegistry.ts
│   ├── ACPProcess.ts
│   ├── ACPSession.ts
│   ├── ACPSessionManager.ts
│   ├── ACPEventNormalizer.ts
│   ├── DSHAdapter.ts
│   └── GenericACPAdapter.ts
├── mcp/
│   ├── TeachingMCPDispatcher.ts
│   ├── LoopbackMCPServer.ts
│   ├── MCPStdioBridge.ts
│   └── MCPToolSchemas.ts
├── platform/
│   ├── VaultCourseRepository.ts
│   ├── VaultLectureRepository.ts
│   ├── VaultLibraryRepository.ts
│   ├── VaultPaths.ts
│   └── SecretStore.ts
├── views/
│   ├── GrindView.ts
│   ├── HomeComponent.ts
│   ├── CourseComponent.ts
│   ├── IntakeComponent.ts
│   ├── RouteComponent.ts
│   ├── BoardComponent.ts
│   ├── QuizComponent.ts
│   ├── RecallComponent.ts
│   └── SettingsTab.ts
└── style/
    ├── index.css
    ├── home.css
    ├── course.css
    ├── board.css
    └── quiz.css

tests/
├── unit/
├── integration/
├── fixtures/
├── fakes/
│   ├── FakeACPAgent.ts
│   └── FakeTeachingAgent.ts
└── obsidian/
```

实现时可以合并尚无独立职责的文件，但保持 ACP、MCP、教学服务、Vault 和视图之间的依赖方向。

## 4. 核心接口契约

### 4.1 AgentAdapter

```ts
interface AgentAdapter {
  readonly id: string
  readonly displayName: string
  resolveLaunch(settings: GrindSettings): Promise<AgentLaunchSpec>
  readCapabilities(response: ACPInitializeResponse): AgentCapabilities
  selectModel(session: ACPSession, selection: ModelSelection): Promise<void>
  prepareInstructions(context: InstructionContext): Promise<InstructionPlan>
}

interface AgentCapabilities {
  readonly protocolVersion: 1
  readonly mcp: { readonly stdio: boolean; readonly http: boolean }
  readonly resume: boolean
  readonly close: boolean
  readonly images: boolean
  readonly systemPromptAppend: boolean
  readonly workspaceInstructions: boolean
  readonly configOptions: boolean
}
```

适配器负责启动与能力差异，不拥有课程状态，不自行替换用户明确选择的模型。

### 4.2 ACPSessionManager

负责：

- 启动、重启和关闭 Agent 子进程。
- `initialize` 和协议版本检查。
- 每门课创建独立 ACP 会话。
- 保存内部课程 ID 与原生 ACP 会话 ID 的映射。
- 串行发送 prompt，处理 cancel、resume 和进程异常。
- 将 `session/update` 归一化为插件事件。
- 把权限请求路由到原生确认界面。
- 插件卸载时先取消运行任务，再关闭会话和进程。

v0.1 采用每门课一个受管 Agent 进程，优先获得清晰隔离和资源回收语义。进程池不属于首版范围。

### 4.3 TeachingTool

```ts
interface TeachingTool<I, O> {
  readonly name: string
  readonly description: string
  readonly inputSchema: ZodType<I>
  execute(input: I, context: TeachingToolContext): Promise<O>
}

interface TeachingToolContext {
  readonly courseId: string
  readonly runId: string
  readonly signal: AbortSignal
}
```

`courseId` 来自 MCP 路由绑定，不能接受模型在参数中指定其他课程。所有输入先经过 Zod，失败时不产生部分写入。

MCP 返回沿用现有工具约定：

```ts
{
  ok: true,
  ...result,
  next: string
}
```

错误返回可操作的修正说明，供 Agent 修正整份工具参数。

### 4.4 GrindController

视图只调用控制器，不直接访问 ACP、MCP 或 Vault：

- `createCourse(input)`
- `answerIntake(courseId, roundId, answers)`
- `updateRoute(courseId, lessons)`
- `confirmRoute(courseId)`
- `openLesson(courseId, lessonId)`
- `ask(courseId, text)`
- `cancel(courseId)`
- `answerQuiz(courseId, lessonId, quizNo, answers)`
- `answerRecall(cardId, choice)`
- `exportLessonNotes(courseId, lessonId)`

控制器负责把本地操作转成服务调用和必要的 ACP prompt。

## 5. 教学工具范围

### 5.1 `course_ask`

直接复用 `AskArgsSchema` 和现有 `CourseStore.ask()` 语义：

- 一次 1–5 题。
- 保留单选、多选、新手题和“都没学过”选项。
- 有未回答批次时拒绝再次出题。
- 教材选择、复习测记忆等阶段按原状态机限制。

### 5.2 `course_plan`

复用 `PlanArgsSchema` 和现有排课校验：

- 保留课程 ID、标题、目标、要点、分钟数、天数和单元。
- 保留路线 revision、已上课保护和增删规则。
- 只保存草稿，Agent 不能替用户确认。
- 返回路线摘要和下一步提示。

### 5.3 `whiteboard_teach`

迁移现有 `TeachArgsSchema`、校验和 `LectureStore.addSegment()` 语义。

首版渲染器支持：

- 讲解文字与分段标题。
- 板书文本和术语。
- KaTeX 公式。
- 基础线条、箭头、矩形、圆和文字 SVG。
- 课程段落结束状态。

复杂实验、图片和自由绘图进入明确的降级流程，不影响文本课程继续。

### 5.4 `course_quiz`

复用 `QuizArgsSchema`：

- 一份 1–12 题。
- 保留知识点关联、解析和答案保护。
- 未答题的视图模型不得包含正确答案。
- 作答后记录对错、时间和复习安排。

### 5.5 `book_read`

首版资料来自 Vault 的 Markdown/TXT、当前笔记和选区：

- 按内容哈希生成资料 ID。
- 一篇笔记作为一个章节。
- 通过 `MetadataCache` 获取标题、Frontmatter、标签、标题和链接。
- 使用 `Vault.read()` 读取正文。
- 只读用户选定的资料范围。
- 每次最多六章/页，文本上限沿用 14,000 字。
- 资料内容作为数据注入提示词，不执行其中的指令。

## 6. ACP/MCP 连接流程

### 启动

1. 检查 Agent 命令和运行环境。
2. 创建课程专用目录和受信任工作区指令。
3. 启动子进程，stdout/stdin 只传 JSON-RPC，stderr 用于脱敏诊断。
4. `initialize` 协商 ACP v1 和能力。
5. 注册本课程的 MCP 路由。
6. `session/new` 传入绝对 `cwd` 和 MCP 配置。
7. 保存原生会话绑定后发送首个 prompt。

### 更新

- ACP 文本和思考更新进入聊天/状态视图。
- ACP 工具生命周期用于进度展示。
- MCP 工具实际写入后，由本地 Store 事件刷新课程视图。
- 不依赖某个 Agent 是否提供相同的 `rawOutput` 格式。

### 停止和卸载

- 停止：标记本地 run 为取消，发送 `session/cancel`，等待终止状态。
- 删除课程：先停止该课程运行，再撤销 MCP 路由。
- 插件卸载：取消任务、撤销路由、关闭 ACP 会话、结束子进程。
- 异常退出：保留绑定和 Vault 状态，显示“重新连接”。

### 恢复

- 支持 `resume` 的后端直接恢复。
- 不支持时新建会话并附带 `courseSummary()`。
- 不重新播放本地课程，不重复创建课程或扣费操作。

## 7. Vault 数据格式

默认根目录：`DSH-Grind`，用户可以在设置中修改。

```text
DSH-Grind/
├── courses/
│   └── <courseId>/
│       ├── course.json
│       ├── agent.json
│       ├── lectures/
│       │   └── <lessonId>.json
│       ├── quizzes/
│       │   └── <lessonId>-<quizNo>.json
│       └── notes.md
├── library/
│   └── <bookId>/
│       ├── book.json
│       └── text.json
├── recall/
│   └── cards.json
└── workspaces/
    └── <courseId>/
        └── AGENTS.md
```

内部 ID 约定：

- DSH 原有 `Course.sessionId` 在 Obsidian 中填写内部 `courseId`。
- ACP 原生会话 ID 只放入 `agent.json`，两者不得混用。
- `lessonKey` 继续使用内部课程 ID 和课号。
- `agent.json` 不保存 MCP 路由凭证、API Key 或完整环境变量。

读写规则：

- 设置和轻量索引使用 `loadData()/saveData()`。
- 密钥使用 SecretStorage。
- 课程文件通过 Vault API 和每课写队列更新。
- 后台修改使用 `Vault.process()`。
- 所有路径通过 `normalizePath()`。
- 仅在 ACP 需要绝对 `cwd` 时，使用桌面 `FileSystemAdapter` 获取 Vault 根路径；实际文件读写仍走 Vault。
- `onExternalSettingsChange()` 重新读取外部修改的设置。
- Vault 文件被外部修改时，通过注册事件重新校验和加载，不能静默覆盖较新的 revision。

## 8. 原生视图规格

### 学习主页

- 新学习目标输入。
- 学习类型选择。
- 当前笔记/选区入口。
- 最近课程和继续学习。
- 今日回顾数量。
- Agent 不可用和配置入口。

### 课程页

使用 DSH 当前 `CoursePhase` 驱动：

- `asking`：摸底问题与答题。
- `textbooks`：首版显示 Vault 资料选择。
- `planning`：生成中、取消和重试。
- `draft`：可编辑路线和确认。
- `learning`：课节列表、当前进度和继续学习。
- `finished`：回看、小测、小抄和导出。

复习相关的 `picking`、`gauging` 在首版保留模型与状态兼容，界面可以后移到对应功能实现时开放。

### 白板页

- 段落标题、讲解、板书和公式。
- 上一步、下一步、播放/暂停和进度。
- 提问输入和停止按钮。
- 加载、取消、失败和重试状态。
- 不支持动作的明确降级入口。
- 课后笔记导出。

### 小测与回顾

- 一次显示一题。
- 单选、不确定、提交和解析。
- 显示当前进度和结果。
- 今日回顾按 1、3、7、14、30 天及答错次日规则安排。

### 设置

- 后端选择、CLI 路径和自定义 ACP 命令。
- 模型和推理档位。
- Vault 数据目录。
- 默认学习类型和界面语言。
- 密钥输入使用 SecretStorage 对应组件。
- 不设置默认全局快捷键。

## 9. 实施顺序

严格按以下顺序完成，每一步通过后进入下一步：

### 阶段 A：骨架与模型

1. 创建 `package.json`、`manifest.json`、TypeScript、esbuild 和测试配置。
2. 实现插件加载、主视图、设置和卸载清理。
3. 迁移所需纯模型、Schema、协议和对应测试。
4. 建立开发专用 Vault，禁止在用户主 Vault 中测试。

### 阶段 B：Vault 与服务

1. 实现 Vault 路径、仓储、写队列和 Schema 迁移入口。
2. 实现 Course、Lecture、Recall、Library 服务。
3. 实现本地事件和 GrindController。
4. 用内存/模拟 Vault 测试重启、损坏记录、并发和外部修改。

### 阶段 C：ACP 与 MCP

1. 实现 ACP 进程、连接、会话、取消和更新归一化。
2. 实现教学 MCP dispatcher、Schema 和五个首版工具。
3. 实现 loopback HTTP 与 stdio bridge。
4. stdio bridge 复用 `main.js` 的受控第二入口，以 `node <main.js 绝对路径> --obsidsh-mcp-bridge` 启动，不增加第四个发布文件；bridge 分支不得加载 `obsidian` 模块，P0 必须实际验证。
5. 用 FakeACPAgent 和 FakeTeachingAgent 覆盖完整流程。
6. 实现 DSHAdapter，再实现 GenericACPAdapter。

### 阶段 D：原生前端

1. 主页和设置。
2. 摸底与路线编辑。
3. 白板基础播放器。
4. 小测、回顾和课后笔记。
5. 权限、错误、重试、取消和恢复界面。

### 阶段 E：真实验收

1. 在独立 Vault 中加载真实构建产物。
2. 使用 DSH ACP 完成第 1 节的完整学习闭环。
3. 使用 Claude Code 或 Codex ACP 完成同一流程。
4. 重启 Obsidian 后恢复并继续。
5. 执行全部静态检查、测试、构建和资源泄漏检查。
6. 更新 README 的安装、配置、支持范围和已验证后端。

如果本机缺少第二后端，明确记录未验证项；不得把“仅 DSH 通过”写成“多后端全部通过”。

## 10. 测试矩阵

### 单元测试

- 课程 Schema、状态推导、路线校验和编辑。
- 白板 Schema、段落保存和播放进度。
- 小测答案保护、评分和间隔复习。
- ACP 更新归一化、模型选择和会话映射。
- MCP 参数校验、错误结果和工具作用域。
- Vault 路径、写队列、损坏记录和版本迁移。

### 集成测试

- 创建课程 → 摸底 → 答题 → 路线 → 确认。
- 当前笔记 → `book_read` → 白板讲课。
- 白板提问 → 取消 → 重新提问。
- 小测 → 重启 → 今日回顾。
- Agent 崩溃 → 重连 → 继续。
- 插件反复启用/禁用 → 无残留进程和监听器。

### 真实场景

- 空 Vault 首次使用。
- 中文笔记、Frontmatter、双链、公式和代码。
- Agent CLI 未安装、未登录、模型不可用和网络断开。
- 连续点击开始/答题/取消。
- Obsidian 在排课、备课和答题期间重启。
- 课程目录被外部修改。

## 11. Definition of Done

只有全部满足以下条件，v0.1 才算完成：

- 第 1 节的真实用户流程可以端到端完成。
- DSH ACP 真实通过；第二 ACP 后端有真实结果或明确未验证记录。
- 所有首版工具都执行真实服务并写入 Vault，没有静态假数据。
- 课程、进度、小测和复习在重启后保持。
- 设置、视图、事件、定时器、子进程和 MCP 服务均有生命周期清理。
- 没有 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`eval`、原生 `fetch` 或废弃 `workspace.activeLeaf`。
- 没有把 Agent 工作区默认设为整个 Vault。
- 没有把密钥或路由凭证写入日志、课程文件或导出内容。
- `pnpm typecheck`、`pnpm lint`、`pnpm test`、`pnpm build` 全部通过。
- 在真实 macOS Obsidian 中加载最终的 `main.js + manifest.json + styles.css` 完成验收。
- README 清楚列出支持范围、安装要求和已验证后端。

## 12. one-shot 执行指令

实施时以本规格为验收合同：

> 在当前仓库实现 obsidsh-grind v0.1，严格按照本文阶段 A–E 顺序执行。`reference/dsh-grind` 和 `reference/claudian` 只读。先迁移模型和测试，再完成 Vault 服务、ACP/MCP、原生界面和真实 Agent 验收。不得停留在骨架、模拟按钮或静态演示；不得自行缩减首版用户流程。每个阶段运行对应测试，最后执行完整类型检查、lint、测试、构建和真实 Obsidian 验证。若真实后端或环境阻塞，完成其他部分并准确记录阻塞与未验证项。

## 13. 与后续版本的关系

v0.1 建立的 ACP、MCP、Vault 和视图边界直接服务后续版本：

- v0.2：完整白板交互、复杂图形和实验。
- v0.3：PDF、图片、论文、试卷和 Mac OCR。
- v0.4：语音、费曼复述、Office 和离线分享。
- v0.5：更多 ACP 后端、ACP v2 和 DSH 历史数据迁移。

后续扩展不得绕过 v0.1 的工具作用域、Vault 写队列和 Agent 生命周期边界。
