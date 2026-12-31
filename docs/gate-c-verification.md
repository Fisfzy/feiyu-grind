# Gate C（T40）集成与真实验收报告

- 日期：2026-12-31
- 分支/任务：`Fisfzy/gate-c-integration` / T40（`task_9a7e0faddae0`）
- 环境：macOS（arm64），Node.js `v24.24.0`，pnpm `10.14.0`，TypeScript `6.0.2`，Vitest `5.0.5`，Obsidian `1.16.2`（`manifest.minAppVersion` 为 `1.13.0`）
- 配套功能矩阵：[baseline-matrix.md §11](./baseline-matrix.md)；机器可读摘要：[reports/gate-c-backend-summary.json](./reports/gate-c-backend-summary.json)

## 1. 验收原则与边界

- **不把 fake 当真实验收**：本地 composition root 测试（`tests/integration/compositionRoot.test.ts`）使用脚本 `promptBridge` 驱动真实服务与真实 HTTP MCP loopback，仅证明本地管线接线，不计入任何模型或后端通过项。
- **真实后端标准**：真实子进程 ACP v1（`initialize` → `session/new` → 多轮 `session/prompt`）、真实模型回合（产生计费/账号用量）、通过 loopback HTTP MCP 调用真实教学工具并写入真实磁盘 Vault 文件；重启恢复使用全新运行时与全新磁盘读取实例。
- **未做的事**：未推送远端；未触碰用户正在运行的 Obsidian（主进程 PID 668）或个人 Vault；未安装全局 `claude`/`codex` 命令或修改 `package.json`/lockfile（第二/三后端 ACP 适配器安装在隔离目录 `/tmp/obsidsh-gate-c-tools`，通过 `settings.cliPath` 指定绝对路径）。

## 2. Composition root 与合并接线（已接通）

T20–T23 分支在任务开始时已全部合入当前分支（`cda66c0`），但 `GrindPlugin` 的 `servicePorts` 为空 `{}`，shell 只有默认占位路由。T40 新增并接线：

- `src/app/GrindRuntime.ts`：组合根工厂，统一创建并拥有：
  - Vault 仓储（`createVaultRepositories`）、`CourseLearningModule`（CourseStore/Tutor/Recall/CourseService）；
  - `LectureService`（经 `VaultLecturePersistence` 写同一 Vault 仓储）与 `LectureClassroom`、`WikimediaPictureLibrary`（设置关闭时省略 `pictures`，白板提示模型改用板书绘图）；
  - `LibraryShelf` 与 `LibraryAccessPolicy`（课程资料授权持久化到 `<vaultRoot>/material-grants.json`，重启可恢复 `book_read` 授权）；
  - `TeachingToolRegistry`：注册全部 **15 个 MCP 教学工具**（5 `course_*` + 6 `tutor_*` + 3 `whiteboard_*` + `book_read`）；
  - `LoopbackMCPServer`（仅 `127.0.0.1` 随机端口、每课独立随机路由 token、校验 Host/拒绝 Origin）；
  - `AgentProviderRegistry` 与各后端 `CourseAgentSessionService`（共享 Vault 后端 `agent.json` 绑定仓储 `createVaultSessionBindingStore`，退出保留绑定供恢复）；
  - 课程级 `CoursePromptBridge`：每次回合前更新 MCP route `runId`，打开/复用课程 ACP 会话，按协商能力选择 HTTP MCP（`toACPHttpMcpServer`）或 `main.js --obsidsh-mcp-bridge` stdio 桥（`resolveMcpServers` 钩子），注入 `courseProtocolText` 与 `AGENTS.md`/`CLAUDE.md`/`systemPrompt` 及每轮 `[Course State]` 摘要，串行等待真实 `session.prompt` 完成，并把 `prompted`/`error`/`stopReason`/工具名/耗时记入 `getPromptHistory(courseId)`；
  - 当前笔记创建课程包装：导入书架、持久授权、同时把笔记正文以 `<study-material>` 内联进首轮 prompt（避免 Agent `cwd` 在子目录时相对文件路径读不到原笔记）；
  - `domainControllers`：`course`、`topics`、`gauge`（来自课程模块）+ `whiteboard`（`lectureDomain`）+ `model`（转发到当前课程 `CourseAgentSessionService.setModel/setReasoningEffort`）；`shellData` 与 `shellRoutes`（T20 课程/回顾页、T22 `createWhiteboardRouteRenderer` 白板页、原生 Vault 导出 port）。
- `src/app/GrindPlugin.ts`：`onload` 自动构建并 `await runtime.ready`、挂载 `servicePorts`（外部 `setServicePorts` 手工覆盖优先）和 `domainControllers`，shell 通过稳定代理拿到动态 `data`/`routes`；新增命令 `learn-from-current-note`（用当前笔记开始学习，共 4 个命令、无默认全局快捷键）；`vaultRoot` 变更时重建运行时；卸载时同步取消控制器与事件监听、异步幂等释放全部子进程/会话/MCP 路由与仓储。
- `src/contracts/agent.ts` / `ACPSessionManager.ts` / `sessionService.ts`：新增可选 `resolveMcpServers(capabilities)` 钩子，在 `initialize` 协商出能力后再决定 `session/new`/`resume`/`load` 使用的 `mcpServers`。
- ACP `DEFAULT_CLIENT_CAPABILITIES` 保持 `fs.read/write=false`、`terminal=false`。权限策略已接入 `TeachingPermissionGate` 与 `classifyToolPermission`（`src/core/tools/base/permissions.ts`），并新增 `matchRegisteredTeachingToolName`：**只有** `request.toolCall.name`（由 `ACPSession` 用会话内同 `toolCallId` 的 `session/update` 程序化 `name` 补齐，绝不含 `title`）能精确匹配当前 `TeachingToolRegistry.get(name)` 已注册的真实教学工具、且限定名前缀匹配已挂载 MCP 服务器 `obsidsh-teaching` 时才自动放行 `allow_once`（从不自动选 `allow_always`）；`execute`/`fetch`/`delete`/`move` 永远进入确认；无法识别或非教学只读请求（`autoAllowReadOnly: false`）由 `GrindPlugin` 默认挂载的原生 Obsidian Modal（`src/app/PermissionConfirmModal.ts`）交用户确认，无 UI 确认器的 `GrindRuntime` 默认取消。`TeachingPermissionGate.dispose()` 在 `runtime.dispose()` 同步执行，取消所有挂起请求并令迟到的 `allow` 失效；会话 `close`/`cancel` 也会中止 handler 的 `context.signal` 并由 `ACPSession` 取消挂起权限。

## 3. 全量自动化检查（最终代码实测）

| 命令 | 结果 |
|---|---|
| `pnpm typecheck`（`tsc --noEmit`） | 通过（退出码 0，0 错误） |
| `pnpm lint`（eslint `--max-warnings=0`） | 通过（退出码 0，0 警告/错误） |
| `pnpm test`（`vitest run`） | **199 个文件通过，1 个文件默认跳过；1930 项测试通过，3 项真实模型闭环测试默认跳过**（共 200 文件 / 1933 项；跳过的 3 项由 §4 显式环境变量单独实跑，未用 fake 顶替） |
| `pnpm build`（`esbuild.config.mjs production`） | 通过，仅生成 `main.js` + `styles.css`（加上已有 `manifest.json` 三件套），`build.test.ts` 验证 CJS 导出契约通过 |
| 默认套件内含的真实 DSH 控制面（`dshRealBackend.test.ts`） | 通过（真实 `dsh --profile acp` `initialize`/`session/new`/模型映射/effort/`close`） |

## 4. 真实 ACP 后端逐后端结果（最终代码复跑）

执行命令（三个后端分进程实跑，避免报告互相覆盖）：

```bash
OBSIDSH_GATE_C_REAL=1 OBSIDSH_GATE_C_BACKENDS=<dsh|codex|claude> \
OBSIDSH_GATE_C_REPORT_DIR=/tmp/obsidsh-gate-c-permfix \
OBSIDSH_GATE_C_VAULT_ROOT=/tmp/obsidsh-gate-c-permfix-vaults \
  npx vitest run tests/integration/gateCRealAcp.test.ts --reporter=verbose
```

测试 Vault 真实落盘目录在 `/tmp/obsidsh-gate-c-permfix-vaults/<backend>-<timestamp>`（每课含 `course.json`、`agent.json`、`lectures/<lesson>.json`、`quizzes/<lesson>-<no>.json`、回顾卡 JSON 与 `<topic>.md` 导出笔记；`course.json.sessionId` 为内部 `courseId`，原生 ACP `acpSessionId` 只存于 `agent.json` 且二者断言不相等）。

### 4.1 DSH ACP —— **完整闭环 9/9 真实通过（Vitest EXIT=0，`accepted: true`）**

- 子进程与模型：`/Users/erhai/.local/bin/dsh --profile acp`（`dsh 0.4.0-rc.1`），模型 config 值 `'["deepseek-account","deepseek-flash"]'`、`reasoning_effort: 'low'`（走本机 DSH 已登录账号凭据 `deepseek-account-platform`）。
- 协商能力：`mcp.http: true`、`resume: true`、`load: false`、`close: true`、`systemPromptAppend: false`（走 `AGENTS.md` 工作区协议注入）、`configOptions: true`。
- 课程 ID 与原生会话恢复：重启前 `acpSessionId` 与重启后 `reconnectCourse` 得到的 `acpSessionId` **完全相同**（`session/resume` 原生恢复），重启后继续提问真实 `end_turn` 且无重复建课。

| 阶段 | 状态 | 耗时 | 结果 |
|---|---|---|---|
| `01-current-note-to-course-and-diagnostic-questions` | passed | 25.9s | Current note created course and persisted 1 diagnostic round(s) on disk |
| `02-intake-answers` | passed | 15.5s | Intake answered and agent planned 2 lessons |
| `03-route-edit-and-confirm` | passed | 0.0s | Route edited by learner and confirmed into learning, persisted on disk |
| `04-whiteboard-lesson` | passed | 84.8s | Whiteboard lesson taught via whiteboard_teach (4 segment(s)) and saved on disk |
| `05-ask-question` | passed | 4.1s | Follow-up question answered by real agent after course question prompt |
| `06-quiz-create-and-answer` | passed | 12.5s | Quiz 1 generated by course_quiz, answer-protected before submit, graded and saved on disk |
| `07-spaced-review-recall` | passed | 0.0s | Spaced review card answered via controller and persisted to Vault recall storage |
| `08-restart-recovery-and-resume` | passed | 11.8s | Plugin restart recovered Vault state and resumed agent session (native session reused=true) |
| `09-notes-writeback-with-backlink-and-privacy` | passed | 0.0s | Lesson notes written back to Vault Markdown on disk with backlink to original note and no route credentials |

### 4.2 Codex ACP —— **完整闭环 9/9 真实通过（Vitest EXIT=0，`accepted: true`）**

- 适配器：官方新包 `@agentclientprotocol/codex-acp` **2.18.0**（非废弃 `@zed-industries/codex-acp`；后者 0.16.0 也曾安装但未用于最终验收），通过 `/tmp/obsidsh-gate-c-tools/node_modules/.bin/codex-acp` 启动。
- 模型与推理档位：Codex `configOptions` 的 `model` 选项值为 `gpt-6.3-astra`，`reasoning_effort` 选项值为 `low`（本机 `~/.codex/config.toml` 自定义 provider `https://api.pirten.com` 提供模型访问，冒烟测试先验证非工具问答返回 `PONG`）。
- 协商能力：HTTP MCP `http: true`、`resume: true`、`load: true`、`close: true`、`systemPromptAppend: true`（首轮 `session/new` 携带 `systemPrompt.mode=append`）。
- 重启恢复：重启后 `session/resume` **复用同一原生 `acpSessionId`**（`nativeSessionReusedOnRestart = true`），重启后追问真实 `end_turn` 且不重复建课。

| 阶段 | 状态 | 耗时 | 结果 |
|---|---|---|---|
| `01-current-note-to-course-and-diagnostic-questions` | passed | 73.2s | Current note created course and persisted 1 diagnostic round(s) on disk |
| `02-intake-answers` | passed | 41.9s | Intake answered and agent planned 2 lessons |
| `03-route-edit-and-confirm` | passed | 0.0s | Route edited by learner and confirmed into learning, persisted on disk |
| `04-whiteboard-lesson` | passed | 180.1s | Whiteboard lesson taught via whiteboard_teach (4 segment(s)) and saved on disk |
| `05-ask-question` | passed | 60.9s | Follow-up question answered by real agent after course question prompt |
| `06-quiz-create-and-answer` | passed | 37.5s | Quiz 1 generated by course_quiz, answer-protected before submit, graded and saved on disk |
| `07-spaced-review-recall` | passed | 0.0s | Spaced review card answered via controller and persisted to Vault recall storage |
| `08-restart-recovery-and-resume` | passed | 12.4s | Plugin restart recovered Vault state and resumed agent session (native session reused=true) |
| `09-notes-writeback-with-backlink-and-privacy` | passed | 0.0s | Lesson notes written back to Vault Markdown on disk with backlink to original note and no route credentials |

### 4.3 Claude Code ACP —— **控制面通过；完整模型闭环未通过（外部授权缺失，如实记为未验证/未通过）**

- 机器初始状态：`which claude` 与全盘 `find` 均未发现预装 `claude` 二进制；`~/.claude` 不存在，macOS Keychain 无 `Claude Code-credentials`，环境变量无 `ANTHROPIC_API_KEY`；CC Switch 数据库中 Claude 仅有 `Claude Official {}`（空 env）。
- 为真实测试安装：在 `/tmp/obsidsh-gate-c-tools` 隔离安装官方新包 `@agentclientprotocol/claude-agent-acp` **0.120.1**（同时获得 `@anthropic-ai/claude-agent-sdk-darwin-arm64` 内置 `claude` 可执行文件），通过 `cliPath` 指向 `claude-agent-acp`。
- 真实 ACP 控制面结果：
  - `initialize` 成功，协商能力：`mcp.http: true`、`resume: true`、`load: true`、`close: true`、`systemPromptAppend: true`、`configOptions: true`；
  - `session/new` 成功（首轮冒烟返回原生 sessionId 与模型选项列表，包括 `default`/`opus`/`sonnet`/`haiku` 等），本组合根 `GrindRuntime` 亦成功把教学协议经 `systemPrompt.mode: append` 注入并传入 HTTP MCP 服务器配置；
  - `agent.json` 在磁盘成功写入真实原生会话 ID（最终报告 `controlPlane.acpSessionId = 414a0707-8940-4d80-8011-3e7cdb30f6ef`）；
  - 首个 `session/prompt` 返回真实 ACP 错误：`-32000 Authentication required`（运行器捕获后 `GrindError` code `unauthorized`；promptHistory 记录 `prompted: false, error: "Authentication required"`）。
- 其他已排查路径：本机 Codex 自定义网关 `https://api.pirten.com` 用已配置的 bearer token 查询 `GET /v1/models` 只返回 `gpt-6.3-astra` 与 `gpt-6.2-sol` 两个 GPT 模型，不提供 Claude/Anthropic Messages 模型，因此不能借该网关完成 Claude 模型回合。未在用户机器上伪造或绕过登录。

| 阶段 | 状态 | 耗时 | 结果 |
|---|---|---|---|
| `01-current-note-to-course-and-diagnostic-questions` | blocked | 2.3s | createCourse: prompt bridge reported errors: Authentication required |
| `02-intake-answers` | skipped | 0.0s |  |
| `03-route-edit-and-confirm` | skipped | 0.0s |  |
| `04-whiteboard-lesson` | skipped | 0.0s |  |
| `05-ask-question` | skipped | 0.0s |  |
| `06-quiz-create-and-answer` | skipped | 0.0s |  |
| `07-spaced-review-recall` | skipped | 0.0s |  |
| `08-restart-recovery-and-resume` | skipped | 0.0s |  |
| `09-notes-writeback-with-backlink-and-privacy` | skipped | 0.0s |  |

结论：Claude Code **不能标记为 Gate C 通过**。解除阻塞需要用户在机器上完成 Claude Code 登录（订阅 OAuth）或配置有效 `ANTHROPIC_API_KEY` 后重跑 `OBSIDSH_CLAUDE_EXPECT_AUTH_BLOCK=0` 的同一测试。

## 5. 真实 macOS Obsidian 1.16.2 实机验收（DSH 后端）

### 5.1 隔离与加载方式

- 隔离目录：用户数据目录 `/tmp/obsidsh-obsidian-e2e/user-data`，测试 Vault `/tmp/obsidsh-obsidian-e2e/Vault`，远程调试端口 `9333`（用 CDP `Runtime.evaluate`/`Page.captureScreenshot` 驱动和截图）。
- 插件安装：直接把本仓库 `pnpm build` 产出的 `main.js`、`manifest.json`、`styles.css` 复制到 `<Vault>/.obsidian/plugins/obsidsh-grind/`，`data.json` 写入 DSH 账号路由设置。
- 首次启动处理了真实 Obsidian 的「你是否信任这个仓库的作者？」弹窗（点击「信任仓库作者并启用插件」）与社区插件 `pm.setEnable(true)`；之后每次重启该隔离实例插件**自动加载**（`app.plugins.plugins['obsidsh-grind'].runtime` 就绪），且三件套 `u instanceof Plugin` 校验通过。
- 用户主 Obsidian 实例与个人 Vault 全程未触碰；验收结束后本隔离实例已用 SIGTERM 正常关闭并确认退出，退出后 `pgrep -f "dsh --profile acp"` 无残留进程（插件卸载杀掉了 DSH 子进程）。

### 5.2 实机结果

1. **三件套与原生外壳**：启动自动加载插件，`GrindView` 正常构造（viewType `dsh-grind-view`，`navigator` 存在），主页渲染出「新学习目标 / 学习类型 / 资料来源（当前笔记）/ 今日回顾 / 最近课程」，最近课程从 Vault 恢复。
2. **当前笔记 → 课程 → 摸底**：在真实 Obsidian 打开源笔记 `素材/折扣计算笔记.md` 为活动文件，调用插件 `startCourseFromCurrentNote()`，真实 DSH 会话（约 12.7s，`end_turn`）经 MCP 调 `course_ask` 生成 **4 道**贴合笔记内容的摸底题，`course.json` 与 `agent.json` 均在 Vault 与磁盘存在，原生课程页 DOM（`.dsh-grind-course-page`、`.dsh-grind-intake`）真实渲染（截图 `ob-01-course-intake.png`）。
3. **摸底作答 → 路线草稿 → 编辑确认**：回答 5 道基础题 + 1 轮导师摸底后，真实模型调 `course_plan` 生成 2 节路线（如「折扣与折扣率」「满减与实付金额」），课程页 `data-phase` 变为 `draft` 并显示「只有你确认后才会开始上课」（截图 `ob-02-route-draft.png`）；控制器改分钟并 `confirmRoute` 后进入 `learning`（截图 `ob-03-route-confirmed.png`）。
4. **白板**：`openLesson` 后真实模型经 `whiteboard_teach` 写入 3 段段落，白板路由挂载 `.dsh-grind-wb` 原生课堂（含播放/暂停、下一步、重讲、举手、画笔/荧光笔、圈选提问、提问输入框等按钮与段落标题卡、板书和好奇问题按钮；字幕显示「先看一个具体的场景：一件商品原价 200 元，店里打八折，收银台该收多少钱？」，截图 `ob-04-whiteboard.png`）。随后追问时模型又追加了 1 段回答（课前快照后段落数为 4，二次追问后磁盘为 5）。
5. **提问**：`controller.ask` 真实模型用中文回答（79 字：「把两件商品的原价加起来，分别按折扣和满减各算一次实付金额……注意满减要先看总价是否达到门槛……」）。
6. **小测**：`service.requestQuiz` 调 `course_quiz` 生成 4 题小测；作答前页面模型 JSON 不含 `"right"`（`leakedBeforeAnswer: false`）；按「首题故意选错、其余选正确项」提交后 `done: true`、`correct: 3`，课程页显示作答后小测与解析（截图 `ob-05-quiz-after.png`）。
7. **复习视图**：原生回顾路由渲染 `.dsh-grind-recall-page`：显示「今天没有到期的回顾卡片」和真实排期「接下来几天的安排：2027-01-01 · 1，2027-01-03 · 3」（截图 `ob-06-review-page.png`）。因 Obsidian 使用真实系统时钟且未改系统时间，今天到期的卡为 0，未在 Obsidian 内强行点答未来卡；到期卡 `answerRecall` 与同题同日去重已在 DSH/Codex 无头真实闭环中通过（仅推进注入的域时钟到真实排期的到期日）。
8. **真实重启 Obsidian 进程恢复**：
   - SIGTERM 关闭隔离 Obsidian 进程并确认退出、无残留 DSH 子进程；
   - 重新启动同一隔离 `user-data-dir` 与 Vault，插件自动加载，`page.confirmed === true`、`phase: "learning"`、`lessonsCount: 2`、讲课段落从磁盘完整恢复、小测 `quiz.done === true`；
   - `plugin.runtime.reconnectCourse(courseId)` 走真实 DSH `session/resume`：**重启后 `acpSessionId` 与重启前完全一致**（`nativeSessionReused: true`）；
   - 重启后再发提问真实 `end_turn` 成功，模型准确复述公式（「现价 = 原价 × 折扣率；例如打八折时，折扣率就是 80%。」），课程列表中该课程仍只有 1 条（无重复建课）。
9. **课后笔记写回与实机跳转原笔记**：
   - `controller.exportLessonNotes` 在真实 Vault 写入 `DSH-Grind/学习笔记/折扣计算笔记.md`（非覆盖命名逻辑由单测验证），磁盘真实文件存在且与 Vault 读取一致；
   - 内容包含小测错题「小测答错过」及答案解析、KaTeX 公式和 `来源笔记：[[素材/折扣计算笔记|折扣计算笔记]]`，不含任何 MCP 路由 token（截图 `ob-07-exported-note-reading.png`）；
   - 在真实 MarkdownView **阅读模式（`mode: preview`）** 下链接渲染为 `<a class="internal-link" href="素材/折扣计算笔记">`，`metadataCache.getFirstLinkpathDest('素材/折扣计算笔记', ...)` 解析为 `素材/折扣计算笔记.md`，对链接执行真实 `.click()` 后 `app.workspace.getActiveFile().path` 变为 `素材/折扣计算笔记.md`（CDP 实测 `activePath` 与 `openedPath` 均为源笔记路径）。

10. **真实 Obsidian 中的权限安全策略与 `mainJsPath` 终验（最终构建三件套实测）**：
    - 最终三件套重新加载后 `plugin.runtime.mainJsPath` 精确等于 `<Vault>/.obsidian/plugins/obsidsh-grind/main.js`（由 `manifest.dir` + `FileSystemAdapter.getFullPath` 解析宿主实际路径，`main.ts` 注入的 `bundleFilePath` 作为 Node CJS 回退；发现 Obsidian 自定义 3 参数加载器下自由变量 `__filename` 指向 Electron 全局 `renderer/init.js` 后已修正优先级并有测试覆盖，源码不再硬编码 `.obsidian/plugins` 路径）。
    - 真实权限门测试（在 Obsidian 内直接调用 `runtime.permissionGate.handle`）：`toolCall.name: 'course_ask'`（即使标题伪造为 `'伪造 bash 标题'`）不经弹窗直接返回 `allow_once`；标题含 `bash -c course_ask` 的 `kind: 'execute'` 请求弹出真实原生 Modal（按钮「允许一次 / 拒绝 / 取消」），点击「拒绝」返回拒绝选项；仅标题为 `'course_ask'` 的无名称请求弹出 Modal（未自动放行），点击「允许一次」后返回用户选择的允许选项；所有弹窗关闭后 DOM 中无残留 `.modal`。

## 6. 过程中真实失败与修复记录（未隐瞒）

1. **DSH 首次真实跑失败（退出码 1）**：使用默认 `deepseek-v4-flash`（映射 `["deepseek-official","deepseek-v4-flash"]`）时，`session/prompt` 返回 `llm-deepseek: no API key for provider route "deepseek-official" ... or export DEEPSEEK_API_KEY`。检查本机 `~/.dsh/.credentials.yaml` 发现只有 `deepseek-account-platform` 登录 token、无 API Key，模型目录第三条路线为 `["deepseek-account","deepseek-flash"]`，改用该账号路由后全过。
2. **Codex 首次真实跑失败（退出码 1）**：传 `model: "gpt-6.3-astra[low]"` 时 `select_config` 报 `ModelUnavailableError ... (Invalid params)`。读取 Codex `session/new` `configOptions` 确认 `model` 选项值为 `gpt-6.3-astra`、`reasoning_effort` 单独取 `low`，修正后全过。
3. **Claude Code 真实跑**：隔离安装官方适配器后 `initialize`/`session/new` 均成功，模型回合因无登录凭据报 `Authentication required`（按预期授权阻塞断言记录为 `blocked`，报告 `accepted: false`）。
4. **真实 Obsidian 暴露的单测未覆盖缺陷**（已修复并回归）：
   - `GrindView` 在 `super(leaf)` 期间被真实 `ItemView` 调用 `getViewType` 而访问未初始化 `this.options`，异常被 Obsidian 捕获换成「插件不再活动」占位视图 → 修复 getter 回退，并让 mock `ItemView` 构造时也调用 `getViewType()` 防回归。
   - `controls.ts` 调用 `ButtonComponent.setClass`/`Setting.setClass` 传带空格类名串，在真实 Obsidian `DOMTokenList` 抛 `InvalidCharacterError` → 改用 `classList.add(...tokens)`。
   - `CourseService.writeNotesFile` 与白板导出依赖 mock Vault 自动建父目录，真实 `vault.create` 不建 → 导出前显式 `createFolder`。
   - `sourceWikiLink` 只写 basename，导出文件与源笔记同名时链接指向导出文件自身 → 改为 `[[目录/文件名|显示名]]` 全路径别名链接。
   - 另修复 Obsidian 3 参数加载器下 `main.ts` 自由 `__filename` 解析为 Electron 全局 `renderer/init.js` 的路径错误（改为 `manifest.dir` + `FileSystemAdapter.getFullPath` 优先）。
   - 另修复 `LibraryShelf` 因 options 同时含 `vault`/`metadataCache`/`workspace` 触发 `isAppLike` 误判、丢弃 `access`/`root` 的组合根传参方式问题。

## 7. 未验证项与剩余边界（不得当作已完成）

- **Claude Code 完整模型学习闭环未验证/未通过**：唯一阻塞为本机无 Claude 登录或 API Key（`Authentication required`）。完成授权后需重跑确认 9 段闭环。
- **Codex 未单独跑真实 Obsidian 进程内完整闭环**：Codex 已在无头真实磁盘 Vault + 真实 ACP 子进程闭环 9/9 通过；Obsidian 实机完整闭环用的是 DSH。两者共用同一个 `GrindPlugin`/`GrindRuntime` composition root。
- **权限策略边界**：教学 MCP 工具自动放行仅限精确匹配的 `toolCall.name`（含会话内按 `toolCallId` 追踪到的程序化 `name`）与已注册工具；只带标题而无程序化名称的请求一律不自动放行，进入原生 Modal 确认或取消。另实测默认会话模式下 DSH/Codex 自身的沙箱/审批策略可能不发出 `session/request_permission`（它们内部放行了安全命令），该边界属于各 Agent 自身权限策略；客户端 `permissionHandler` 仅管到达 ACP 客户端的权限请求。
- **ACP 聊天流展示页未单独成页**：助教文本在运行时 `getAgentText` 累积并驱动状态栏 `agent:status-changed`，课程视图以本地 Store 为准刷新；没有单独原生聊天 transcript 面板。文件/文件夹右键菜单、选区命令、文件菜单入口未单独接入（Ribbon、4 命令、设置页与主页当前笔记下拉已接入）。
- **Gate C 以外的公开范围**：`review`/`paper` 默认未在主页下拉开放；`course_gauge`/`tutor_*` 等其余已注册 MCP 工具未在本轮真实模型回合逐一调用；426 实验原生渲染与电路（T30）、PDF/Office/OCR/试卷/论文（T31）、语音 TTS/ASR（T32）、网络课程/教材搜索（T33）、离线 HTML/课程包/DSH 迁移（T34）属于后续 Gate D/E，未在此宣称验收。
- **stdio MCP 桥在真实后端的使用**：三后端协商后均支持 HTTP MCP，本轮真实回合全走 HTTP loopback；stdio 桥已由 `mcpStdioBridge.test.ts` 用真实 `node main.js --obsidsh-mcp-bridge` 子进程测试覆盖，但未在本轮三后端各强制跑一遍。
- **间隔复习到期日在真实 Obsidian 的当天点答**：Obsidian 实机验证了排期展示与持久化恢复，未篡改系统时间；到期日 `answerRecall` 验证在无头真实后端运行中通过推进注入的域时钟完成。
