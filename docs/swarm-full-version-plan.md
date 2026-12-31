# obsidsh-grind 完整版 Swarm one-shot 执行规划

本文定义一次用户确认后，由协调者和多个 Orca worker 连续完成 macOS Obsidian 完整版的方式。

“one-shot”指用户只启动一次编排，后续由任务依赖自动推进；它不代表省略测试、合并、修复和真实验收。

## 1. 最终交付目标

交付一个可安装到 macOS Obsidian 的 DSH-Grind 完整版：

- 最终产物为 `main.js`、`manifest.json`、`styles.css`。
- Obsidian 原生课程、白板、设置、复习和交互界面。
- ACP v1 多 Agent 后端，至少真实验证 DSH、Claude Code、Codex。
- MCP 承载全部教学工具，Obsidian 本地服务拥有真实学习状态。
- Vault 保存课程、资料、讲课、小测、复习、笔记和导出内容。
- 覆盖 DSH-Grind `0.4.2` 当前公开功能，不以静态演示代替实现。
- `isDesktopOnly: true`，Node/Electron 能力只出现在桌面平台层。

`docs/one-shot-v0.1.md` 定义的最小学习闭环是内部首个集成门槛，不是本 Run 的最终交付上限。

## 2. 完整功能验收范围

### 课程与学习

- 短时间搞懂、长期自学、复习备考、论文阅读。
- 摸底、知识图谱、记忆检查、速通复习、路线生成与编辑。
- 加课、删课、换顺序、换日期、补讲、重讲和规则升级。
- 置顶、改名、归档、软删除、撤销和彻底删除。

### 白板与互动

- 讲课段落、播放、暂停、倍速、自动推进和逐步播放。
- 公式、图形、术语、书页、原题和真实照片。
- 圈选、文字选择提问、举手、纠错、重画和重新排课。
- 画笔、荧光笔、橡皮、文字、拖动、撤销和自动保存。
- 课后笔记、小抄、费曼复述和定位回看。

### 实验与电路

- 426 个实验及其预测、猜图、调参、对比、图线和读数。
- 电路绘制、改线、开关、测量、故障提示和带图小测。
- 所有实验注册、计算、渲染、交互和资源释放均有检查。

### 资料

- Vault 当前笔记、选区、多个笔记和文件夹。
- Markdown、TXT、PDF、照片和扫描件。
- Word、PPT、论文和往年试卷。
- 公开网页、网络课程、教材推荐和付费搜索确认。
- OCR、目录识别、图表裁切、题目拆分和逐页恢复。

### 语音与分享

- 系统语音、DeepSeek、OpenAI 兼容 TTS、GPT-SoVITS。
- 录音、DeepSeek ASR、文字输入降级。
- 单课离线 HTML、个人笔记、课程转移包和打印。
- DSH 历史课程与学习记录转移。

### 平台能力

- Vault、MetadataCache、Editor、MarkdownRenderer 和 SecretStorage。
- Agent 进程、会话、模型、推理档位、权限、取消和恢复。
- 中文和英文文案。
- 插件重复加载、异常退出和 Obsidian 重启恢复。

## 3. 编排角色

### 协调者

当前主会话担任协调者，负责：

- 冻结共享契约和依赖。
- 创建 Run、Task DAG 和 worker。
- 按 ready 状态启动任务，最多同时运行约 4 个 worker。
- 审核报告、合并工作区和解决集成问题。
- 执行真实 Agent、真实 Obsidian 和最终发布验收。
- 维护唯一功能覆盖矩阵和阻塞清单。

协调者不重复实现已经交给 worker 的模块。

### Foundation worker

负责模型、Vault、ACP、MCP 和原生 UI 基座。只有这些任务通过契约测试后，才开放完整功能任务。

### Feature worker

负责课程、白板、资料、实验、语音、分享等独立功能包。每个任务拥有明确目录和交付证据。

### Review worker

使用新的独立 worker 做代码审查和对抗测试，不由实现同一模块的 worker 自审代替。

## 4. 工作区与合并纪律

1. 启动 Swarm 前，协调者先让 `main` 包含规划、骨架和共享契约的初始提交；空仓库不能直接作为多工作区基线。
2. `reference/dsh-grind` 与 `reference/claudian` 永远只读。
3. 需要并行修改代码的任务使用 Orca `new-child` 工作区，禁止 worker 自行创建 Git worktree。
4. 每个任务规格写明允许编辑的目录、不得修改的共享文件和验收命令。
5. worker 不直接修改 `src/main.ts`、根构建配置、共享事件总线或 `package.json`；需要变更时向协调者提出。
6. 新依赖由协调者统一评审、安装和锁定，worker 不分别修改 lockfile。
7. 每个功能包通过入口工厂或注册接口接入，最终由协调者修改 composition root。
8. 合并顺序按本文 DAG，不在 worker 之间私下复制代码。
9. 每次集成后运行受影响测试；失败时优先让原 worker 修复。
10. 最终提交和推送分开处理；推送远端需要用户明确授权。

子工作区中的任务通过绝对路径读取主工作区的规划和 `reference/` 源码，避免依赖被忽略的参考目录是否出现在子工作区。

## 5. 必须先冻结的共享契约

### T00：基线与功能矩阵

从本地源码生成：

- DSH-Grind 文件和功能映射。
- 现有 352 个测试文件、4392 项测试的迁移分类。
- 426 个实验注册清单。
- 当前工具、Schema、存储域、提示词协议和外部服务清单。
- 每项公开功能对应的任务 ID 和最终验收用例。

### T01：骨架与共享接口

冻结：

- 插件入口、设置模型、错误类型和日志接口。
- `AgentAdapter`、`ACPSession`、`TeachingTool`、`TeachingToolContext`。
- `CourseRepository`、`LectureRepository`、`RecallRepository`、`LibraryRepository`。
- `GrindController` 和视图使用的方法。
- 本地事件名称、payload、订阅和清理方式。
- 内部 `courseId`、原生 ACP 会话 ID、runId 和 revision 规则。
- Vault 根目录、课程目录和 Agent 工作目录。
- 构建、lint、测试、Obsidian mock 和 fake Agent 测试设施。

### T02：纯模型与 Schema

迁移 `reference/dsh-grind/src/model` 及可复用测试，保证：

- 不引入 Node、DSH、原生 fetch 或危险 DOM 依赖。
- 保留 Zod 校验、状态推导、答案保护和 revision 语义。
- 所有平台相关能力通过接口注入。
- 形成纯模型测试基线，供所有 worker 使用。

共享契约冻结后，worker 不自行改变接口语义。确需变更时，由协调者评估所有受影响任务并统一修改。

## 6. Task DAG

| ID | 依赖 | 交付 | 主要代码所有权 |
|---|---|---|---|
| T00 | — | 基线、功能和测试矩阵 | `docs/`、只读分析 |
| T01 | T00 | 骨架、构建、共享契约、测试设施 | 根配置、`src/app`、`src/contracts`、测试基础设施 |
| T02 | T00 | 纯模型、Schema、协议和领域测试 | `src/core/model`、`src/core/protocols` |
| T10 | T01,T02 | Vault 仓储、迁移、写队列、外部修改恢复 | `src/platform/vault`、`src/core/store` |
| T11 | T01 | ACP 进程、连接、会话、取消、更新归一化 | `src/acp/core` |
| T12 | T01,T02 | MCP dispatcher、loopback、stdio bridge、权限和工具注册 | `src/mcp`、`src/core/tools/base` |
| T13 | T01 | 原生视图外壳、组件、样式、路由和生命周期 | `src/views/shell`、`src/style`、`src/views/shared` |
| T20 | T10,T12 | 课程、诊断、小测、复习服务和工具 | `src/core/course`、`src/core/recall`、`src/views/course` |
| T21 | T10,T12 | Vault 书架、Markdown/TXT、`book_read` 和笔记链接 | `src/core/library`、`src/views/library` |
| T22 | T02,T12,T13 | 白板服务、播放器、全部原生互动和讲课工具 | `src/core/lecture`、`src/whiteboard`、`src/views/board` |
| T23 | T11,T13 | DSH/Claude/Codex 适配器、模型与设置界面 | `src/acp/providers`、`src/views/settings` |
| T30 | T22 | 426 个实验、电路和带图题 | `src/labs`、`src/circuit`、`src/views/labs` |
| T31 | T21 | PDF、照片、OCR、Office、论文和试卷 | `src/platform/documents`、`src/core/documents` |
| T32 | T22,T23 | TTS、ASR、音频缓存、语音复述和设置 | `src/core/voice`、`src/platform/audio`、`src/views/voice` |
| T33 | T21,T23 | 公开网页、网络课程、教材推荐和搜索 | `src/core/web`、`src/views/web` |
| T34 | T20,T21,T22 | Markdown、离线 HTML、课程包、打印和 DSH 转移 | `src/core/export`、`src/core/migration`、`src/views/share` |
| T40 | T20,T22,T23 | v0.1 完整学习闭环集成和真实 DSH 验收 | 协调者集成 |
| T41 | T30,T31,T33,T40 | 资料、实验、网络课程与课堂集成 | 协调者集成 |
| T42 | T32,T34,T41 | 语音、分享、迁移与完整产品集成 | 协调者集成 |
| T50 | T42 | 独立审查、全量回归、多后端和真实 Obsidian 验收 | `tests/`、审查报告 |
| T51 | T50 | 三文件发布包、安装文档和最终交付报告 | 发布相关文件 |

依赖表示代码可以开始集成的顺序。只有前序报告达到本任务要求时，协调者才启动依赖它的真实功能验收。

## 7. 并行波次

### 波次 0：协调者准备

- T00、T01、T02。
- 初始提交、共享接口冻结和功能矩阵完成。
- 构建和 fake 测试先通过。

### 波次 1：四个基础任务

并行启动：T10、T11、T12、T13。

完成门槛：Vault、ACP、MCP、UI 外壳各自通过契约测试，组合时不需修改公共语义。

### 波次 2：四个核心产品任务

并行启动：T20、T21、T22、T23。

协调者在这些任务完成后立即集成 T40，先跑通真实 DSH 的完整学习闭环。

### 波次 3：扩展功能

并行启动：T30、T31、T32、T33；T34 在依赖满足后补入空闲槽位。

协调者同时推进 T41，再完成 T42。

### 波次 4：独立审查与发布

- T50 由新的审查 worker 执行。
- 协调者修复或退回问题。
- 全部通过后执行 T51。

## 8. worker 任务规格模板

每个 worker 的规格必须自包含，并写明：

```text
目标：本 Task 的功能和最终用户价值。
依据：需要阅读的规划文档、参考源码和共享接口。
允许编辑：明确目录和文件。
禁止编辑：共享契约、composition root、其他任务目录。
实现：完整行为、错误状态、生命周期和本地化。
测试：必须新增或迁移的测试及命令。
证据：通过的命令、真实调用结果、未验证项。
交付：可合并代码、测试结果和简短报告。
```

通用约束：

- 不实现静态假页面、空按钮或无真实调用的占位工具。
- 不自行缩小任务范围；阻塞时报告具体原因和证据。
- 不修改 `reference/`。
- 不直接使用原生 fetch、危险 DOM API 或废弃 Obsidian API。
- 所有监听、定时器、子进程、音频和对象 URL 都有清理。
- 新增文案进入统一文案接口。
- 新增依赖和共享接口变更先交协调者。

## 9. 集成顺序与验收门

### Gate A：契约

- 根构建和测试配置可用。
- 纯模型测试通过。
- 所有公开功能有任务归属。
- 所有共享接口有 fake 实现或契约测试。

### Gate B：基础服务

- Vault 并发、损坏记录和恢复测试通过。
- ACP fake 会话、取消、异常退出和恢复通过。
- MCP 参数、路由、权限、撤销和 stdio 单文件入口通过。
- 原生视图重复加载无资源残留。

### Gate C：v0.1 学习闭环

真实 DSH ACP 完成：

> 当前笔记 → 创建课程 → 摸底 → 排课 → 白板 → 提问 → 小测 → 复习 → 重启恢复 → 笔记写回

随后真实验证 Claude Code 和 Codex 的对应流程。后端缺失或未通过时如实记录，完整版不能宣称多后端验收完成。

### Gate D：资料与实验

- PDF、图片、OCR、Office、论文、试卷和网络课程逐项通过。
- 426 个实验全部注册、渲染和计算检查通过。
- 电路编辑与带图小测通过。
- 大文件和长课程执行性能与恢复测试。

### Gate E：语音、分享与迁移

- 语音失败降级、录音停止和音频缓存清理通过。
- 离线 HTML 无网络依赖，课程包不含私密回答或密钥。
- DSH 转移记录经过 Schema 校验，原数据不被修改。

### Gate F：完整版发布

- 全量自动化检查通过。
- 独立审查没有未解决的高优先级问题。
- 真实 macOS Obsidian 使用最终三文件产物通过核心及扩展场景。
- README、支持矩阵和已验证后端与真实结果一致。

## 10. 测试与质量合同

每个功能包至少提供：

- 正常流程。
- 无效输入和模型错误输出。
- 取消和重试。
- 重启恢复。
- 卸载清理。
- 权限和隐私边界。

全量命令：

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

额外静态检查：

- 禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`eval`。
- 禁止插件代码使用原生 `fetch`。
- 禁止 `workspace.activeLeaf`。
- 禁止未登记的全局监听和计时器。
- 禁止课程工具接受模型指定其他 `courseId`。
- 禁止日志和导出包含 API Key、MCP 路由凭证或授权请求头。

现有 DSH 测试按以下类别处理：

- 纯模型与算法：直接迁移并通过。
- DSH HTTP：改写为本地服务契约测试。
- DSH UI：替换为原生视图测试，保留用户行为断言。
- DSH 宿主专用：记录为适配器测试或明确不适用原因。

## 11. 失败与变更处理

- worker 运行的一条命令失败必须写入报告，不能包装成成功。
- 前序结果未达到后续任务要求时，由协调者先修复，不自动启动后续集成。
- 同一模块的后续修复优先交还原 worker，保留其上下文。
- 独立审查发现的问题交回实现 worker，审查者保持独立。
- Agent 异常、进程丢失或状态不明时，先确认真实状态，不重复启动相同工作。
- 任何功能降级都必须进入功能矩阵和最终报告，不能静默从“完整版”删除。

## 12. 最终交付报告

协调者最终提供：

- 每个 Task 的结果、提交和验证证据。
- 已实现功能矩阵及对应测试。
- DSH、Claude Code、Codex 的真实验证结果。
- 全量测试、构建和实机结果。
- 已知问题、外部安装要求和未验证项。
- 发布文件位置和本地 Git 状态。

只有最终范围全部有证据，才把本 Run 标记为完整版完成。

## 13. 启动指令

用户确认后，协调者按以下目标启动一个 Orca Run：

> 按 `docs/swarm-full-version-plan.md` 完成 obsidsh-grind macOS Obsidian 完整版。先建立初始提交并冻结共享契约，再按 Task DAG 和最多 4 个并行 worker 推进。`reference/` 只读。每个 worker 只改授权目录并提交测试证据。协调者统一合并、修复和集成，依次通过 Gate A–F。最终交付真实可用的三文件 Obsidian 插件、多后端验证和完整报告，不以骨架或 v0.1 门槛代替完整版。

本规划只定义编排，不在用户确认前创建 Run 或启动 worker。
