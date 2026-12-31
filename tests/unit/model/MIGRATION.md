# T02 纯模型、Schema 与教学协议迁移记录

本文件位于 `tests/unit/model/`（T02 授权目录内），逐项记录文件映射、测试迁移与暂缓清单、语义保护与已执行验证。最新状态已合并 `main`（含 T01 骨架契约与 `docs/baseline-matrix.md`）。

## 1. 总览

- `reference/dsh-grind/src/model`：**370 个 TypeScript 文件全部迁移**到 `src/core/model`；另提取 2 个纯模型辅助模块（`lecture/trial.ts`、`lecture/check-tex.ts`），`src/core/model` 共 **372 个 `.ts` 文件**。外部运行时依赖只有 `zod`（模型）与 `katex`（纯公式校验/测试），无任何 `@deepseek-ai` 引用。
- 纯教学协议：`src/core/protocols` 共 **11 个 `.ts` 文件**（9 个纯协议/实验提示模块、`prompt.ts` 纯组合函数、`index.ts` 显式桶导出）。
- **合并导出规范**：`src/core/protocols/index.ts` 使用 TypeScript checker 生成的**显式命名导出与 `export type` 导出**（36 个导出符号，0 冲突），不使用 `export *`；`tts.ts` 中原有的 `export * from './tts-types.js'` 也已改为显式导出（15 个值、24 个类型），`src/core` 内 **0 个 `export *`**。`src/core/model` 不建合并 barrel，避免 `LocaleSchema`（同时定义于 `model/schema.ts` 与 `model/lecture/schema.ts`）同名冲突；`AskArgsSchema` 以 `course/schema.ts` 的模型 Schema 为准，tutor 工具私有的同名参数 Schema 留在 T20 工具处理器迁移范围。

- 参考仓库测试文件总数：**352 个**（与 T00 基线 352 / 4392 一致）：本次迁移参考纯测试文件 **143 个**，暂缓 **209 个**（逐项原因见第 6 节）。
- `tests/unit/model` 下共 **145 个测试文件、1604 项测试全部通过**：143 个参考迁移文件含 1588 项用例，2 个新建文件 `domain-semantics.test.ts`（12 项）与 `protocols.test.ts`（4 项）含 16 项。

## 2. 源码文件映射

| 源路径（`reference/dsh-grind/` 下） | 目标路径 | 迁移方式 |
|---|---|---|
| `src/model/**（370 个 `.ts` 文件）` | `src/core/model/**（原相对路径不变）` | 整目录复制，仅按下述第 4 节做 TS6/ESLint 严格模式等价调整与导入路径适配 |
| `src/host/lecture/trial.ts` | `src/core/model/lecture/trial.ts` | 纯试算事实计算（trialFacts），仅依赖 model，导入前缀改为模型内相对路径 |
| `src/host/lecture/tools.ts 中的 checkTex` | `src/core/model/lecture/check-tex.ts` | 单独提取纯 KaTeX 公式校验函数（throwOnError、trust:false、mathml），不引入 DSH tools/Agent/Store 依赖 |
| `src/host/book/protocol.ts` | `src/core/protocols/book.ts` | EXAM_PROTOCOL、BOOK_PROTOCOL、TEXT_PROTOCOL、WEB_PROTOCOL、PAPER_PROTOCOL 原样迁移 |
| `src/host/course/protocol.ts` | `src/core/protocols/course.ts` | COURSE_PROTOCOL 与课程工具描述原样迁移 |
| `src/host/course/review-protocol.ts` | `src/core/protocols/review.ts` | REVIEW_PROTOCOL、GAUGE_DESCRIPTION 原样迁移 |
| `src/host/lecture/protocol.ts` | `src/core/protocols/lecture.ts` | LECTURE_PROTOCOL、TOOL_DESCRIPTION，PHYSICS 改引 ./physics.js |
| `src/host/tutor/protocol.ts` | `src/core/protocols/tutor.ts` | TUTOR_PROTOCOL 等，MIN_PROBES 改引 ../model/schema.js |
| `src/host/lecture/physics.ts` | `src/core/protocols/physics.ts` | PHYSICS、modelLine、directDemos、measurements、motionless 等纯函数，仅改 model 导入前缀 |
| `src/host/lecture/demos.ts` | `src/core/protocols/demos.ts` | demosFor 纯函数，仅改 model 导入前缀 |
| `src/host/lecture/demo-guidance.ts` | `src/core/protocols/demo-guidance.ts` | boardGuidance 纯函数，仅改 model 导入前缀 |
| `src/host/lecture/voice.ts` | `src/core/protocols/voice.ts` | VOICE_ZH、voiceFor 原样迁移 |
| `src/host/course/prompt.ts、lecture/prompt.ts、tutor/prompt.ts 中的纯部分` | `src/core/protocols/prompt.ts` | 提取 courseProtocolText、courseContextText、lectureProtocolText、tutorProtocolText、tutorContextText、readyFor；去除 DSH SystemPrompt/Context/createUserMessage 注入 |
| `—` | `src/core/protocols/index.ts` | 显式命名/类型导出桶，无 export *，无同名冲突 |

## 3. 保留的核心领域语义

- **Zod 校验与 426 实验纯模型**：`ActionSchema`/`StepSchema`/`TeachArgsSchema` 依赖的 `labs/`（402 个）与 `physics/`（24 个）全部实验纯计算模型、`modelOf` 注册表、`ActionSchema` 中 `modelOf` refine 校验完整落地；`AskArgsSchema`（1–5 题）、`PlanArgsSchema`、`QuizArgsSchema`（1–12 题）等完整保留。
- **课程状态与路线**：`courseView` 阶段推导（`asking`/`picking`/`gauging`/`textbooks`/`planning`/`draft`/`learning`/`finished`）、`courseHint`、`addLessons` 已开始课节保护、`checkPlan` 校验保留。
- **答案保护**：`quizView` 仅对已答项（`i < quiz.answers.length`）暴露 `right`/`why`/`chosen`；`RecallCard` 不含答案字段。
- **复习**：`GAPS = [1,3,7,14,30]`、`turnAfter`（答错次日、五轮毕业 `due:null`）、`planRecall`、`dueToday` 排序保留。
- **revision 与 plan.rev 区分**（对照 T00 §9.1 第 8 条）：模型层保留 `Course.plan.rev`（正整数，`Plan` 草稿版号）、`rules`（`ROUTE_RULES`/`LESSON_RULES`）与 `isDated`；写队列单调 `revision` 由 T01 `src/contracts` 定义、T10 仓储实现，二者未混用。DSH `CourseStore`/`LectureStore` 的 Store 级乐观锁与串行队列测试归 T10/T20/T22（见暂缓表）。
- **实验纯模型边界（T00 §9.2 第 2 条）**：labs/physics 纯计算、`modelOf` 与 `labs.test.ts`（426 实验逐项离线试讲 + 模型编号不重叠检查）已在 T02 落地并通过；T30 后续聚焦原生渲染/交互/资源。

## 4. 迁移时的等价代码调整（非路径类）

1. **5 个纯 `.tsx` 测试改名 `.ts`**：`drive-foc`、`drive-run`、`drive-six`、`drive-step`、`drive-sync` 内部无 JSX，改为 `.test.ts` 以免引入 React JSX runtime。
2. **TS 官方 `fixUnusedIdentifier` codefix**：对未使用符号，回调未用参数加 `_` 前缀（位置不变）或删除未用 import/解构键，纯数据无行为变化。
3. **显式 `return undefined`**：7 个函数（模型内 6 个 + `fixtures` 中 `working`）末尾补 `return undefined` 以满足 `noImplicitReturns`，与原隐式返回完全一致。
4. **Zod 4 弃用 API 更新（5 处）**：`z.string().url()` 改为 `z.url()`（3 处，保留 `.max`/`.regex` 链）、`z.number().finite()` 改为 `z.number()`（Zod 4 默认拒绝非有限数，官方说明 `.finite()` 为 no-op）、`refine` 选项 `{ message }` 改为 `{ error }`（保持同一自定义报错文案）；T01 ESLint 禁止禁用 `no-deprecated`，更新后全部通过测试。
5. **ESLint 收敛方式**：先运行 `--fix` 处理 `simple-import-sort` 与冗余类型断言；对参考测试中刻意保留的条件/循环断言、helper 断言与双参数消息断言（`vitest/no-conditional-expect`、`vitest/expect-expect`、`vitest/valid-expect`）以及少量故意匹配组合字符类/控制字符的模型正则，使用**仅针对该文件/该行实际触发规则的窄范围内联 `eslint-disable` 注释**，未修改 T01 `eslint.config.mjs`，`pnpm lint --max-warnings=0` 通过。
6. **`skills.test.ts` 与实验剧本 fixtures**：技能一致性测试读取的 `lesson-kinds.md`、`plan-course.md` 作为测试夹具放在 `tests/unit/model/skills/`，测试内改用 `resolve(process.cwd(), "tests/unit/model/skills", ...)` 读取，避开 Vite 对 `new URL(..., import.meta.url)` 的资产路径重写；`labs.test.ts` 等依赖的纯离线试讲数据（`tools/lessons/**` 中的 88 个纯 `.ts` 模块及 1 个电路数据模块）复制到 `tests/unit/model/fixtures/tools/...` 并保留相对引用。`node:fs`/`node:path`/`node:crypto` 仅出现在测试代码中用于读取夹具与标准加密向量比对，生产 `src/core` 零 Node 依赖。

## 5. 已迁移测试逐项映射（143 个参考文件 + 2 个新增文件）

| 参考测试文件 | 本项目路径 | 测试用例数 |
|---|---|---:|
| `tests/blueprint.test.ts` | `tests/unit/model/blueprint.test.ts` | 53 |
| `tests/book/paper.test.ts` | `tests/unit/model/book/paper.test.ts` | 4 |
| `tests/circuit-dc.test.ts` | `tests/unit/model/circuit-dc.test.ts` | 5 |
| `tests/derive.test.ts` | `tests/unit/model/derive.test.ts` | 18 |
| `tests/fallback-blueprint.test.ts` | `tests/unit/model/fallback-blueprint.test.ts` | 11 |
| `tests/graph.test.ts` | `tests/unit/model/graph.test.ts` | 4 |
| `tests/lecture/a03-course.test.ts` | `tests/unit/model/lecture/a03-course.test.ts` | 2 |
| `tests/lecture/a03-machines.test.ts` | `tests/unit/model/lecture/a03-machines.test.ts` | 3 |
| `tests/lecture/a03-network.test.ts` | `tests/unit/model/lecture/a03-network.test.ts` | 4 |
| `tests/lecture/a03-power.test.ts` | `tests/unit/model/lecture/a03-power.test.ts` | 3 |
| `tests/lecture/a03-signals.test.ts` | `tests/unit/model/lecture/a03-signals.test.ts` | 2 |
| `tests/lecture/a03-statics.test.ts` | `tests/unit/model/lecture/a03-statics.test.ts` | 7 |
| `tests/lecture/ai-lab.test.ts` | `tests/unit/model/lecture/ai-lab.test.ts` | 6 |
| `tests/lecture/algebra.test.ts` | `tests/unit/model/lecture/algebra.test.ts` | 6 |
| `tests/lecture/algorithms.test.ts` | `tests/unit/model/lecture/algorithms.test.ts` | 7 |
| `tests/lecture/analytic.test.ts` | `tests/unit/model/lecture/analytic.test.ts` | 6 |
| `tests/lecture/analytical-labs.test.ts` | `tests/unit/model/lecture/analytical-labs.test.ts` | 6 |
| `tests/lecture/applied.test.ts` | `tests/unit/model/lecture/applied.test.ts` | 6 |
| `tests/lecture/approximations.test.ts` | `tests/unit/model/lecture/approximations.test.ts` | 6 |
| `tests/lecture/asked-aloud.test.ts` | `tests/unit/model/lecture/asked-aloud.test.ts` | 24 |
| `tests/lecture/assessments.test.ts` | `tests/unit/model/lecture/assessments.test.ts` | 7 |
| `tests/lecture/automata.test.ts` | `tests/unit/model/lecture/automata.test.ts` | 6 |
| `tests/lecture/benchwork-analog.test.ts` | `tests/unit/model/lecture/benchwork-analog.test.ts` | 2 |
| `tests/lecture/benchwork-dc.test.ts` | `tests/unit/model/lecture/benchwork-dc.test.ts` | 3 |
| `tests/lecture/benchwork-digital.test.ts` | `tests/unit/model/lecture/benchwork-digital.test.ts` | 4 |
| `tests/lecture/biology-lab.test.ts` | `tests/unit/model/lecture/biology-lab.test.ts` | 5 |
| `tests/lecture/bridges.test.ts` | `tests/unit/model/lecture/bridges.test.ts` | 5 |
| `tests/lecture/chance.test.ts` | `tests/unit/model/lecture/chance.test.ts` | 6 |
| `tests/lecture/chemistry-lab.test.ts` | `tests/unit/model/lecture/chemistry-lab.test.ts` | 6 |
| `tests/lecture/circuit-devices-cmos.test.ts` | `tests/unit/model/lecture/circuit-devices-cmos.test.ts` | 3 |
| `tests/lecture/circuit-devices-diode.test.ts` | `tests/unit/model/lecture/circuit-devices-diode.test.ts` | 2 |
| `tests/lecture/circuit-devices-opamp.test.ts` | `tests/unit/model/lecture/circuit-devices-opamp.test.ts` | 2 |
| `tests/lecture/circuit-routing.test.ts` | `tests/unit/model/lecture/circuit-routing.test.ts` | 2 |
| `tests/lecture/compiler.test.ts` | `tests/unit/model/lecture/compiler.test.ts` | 6 |
| `tests/lecture/computability.test.ts` | `tests/unit/model/lecture/computability.test.ts` | 6 |
| `tests/lecture/computer-lab.test.ts` | `tests/unit/model/lecture/computer-lab.test.ts` | 6 |
| `tests/lecture/constructions.test.ts` | `tests/unit/model/lecture/constructions.test.ts` | 6 |
| `tests/lecture/continuum.test.ts` | `tests/unit/model/lecture/continuum.test.ts` | 6 |
| `tests/lecture/counting.test.ts` | `tests/unit/model/lecture/counting.test.ts` | 5 |
| `tests/lecture/crossover.test.ts` | `tests/unit/model/lecture/crossover.test.ts` | 6 |
| `tests/lecture/cut.test.ts` | `tests/unit/model/lecture/cut.test.ts` | 10 |
| `tests/lecture/database.test.ts` | `tests/unit/model/lecture/database.test.ts` | 5 |
| `tests/lecture/decisions.test.ts` | `tests/unit/model/lecture/decisions.test.ts` | 5 |
| `tests/lecture/demos.test.ts` | `tests/unit/model/lecture/demos.test.ts` | 9 |
| `tests/lecture/detectors.test.ts` | `tests/unit/model/lecture/detectors.test.ts` | 5 |
| `tests/lecture/differential.test.ts` | `tests/unit/model/lecture/differential.test.ts` | 7 |
| `tests/lecture/digital.test.ts` | `tests/unit/model/lecture/digital.test.ts` | 5 |
| `tests/lecture/discrete.test.ts` | `tests/unit/model/lecture/discrete.test.ts` | 7 |
| `tests/lecture/distributed.test.ts` | `tests/unit/model/lecture/distributed.test.ts` | 6 |
| `tests/lecture/drive-foc.test.tsx` | `tests/unit/model/lecture/drive-foc.test.ts` | 3 |
| `tests/lecture/drive-run.test.tsx` | `tests/unit/model/lecture/drive-run.test.ts` | 4 |
| `tests/lecture/drive-six.test.tsx` | `tests/unit/model/lecture/drive-six.test.ts` | 3 |
| `tests/lecture/drive-step.test.tsx` | `tests/unit/model/lecture/drive-step.test.ts` | 3 |
| `tests/lecture/drive-sync.test.tsx` | `tests/unit/model/lecture/drive-sync.test.ts` | 3 |
| `tests/lecture/dynamics.test.ts` | `tests/unit/model/lecture/dynamics.test.ts` | 6 |
| `tests/lecture/economics-lab.test.ts` | `tests/unit/model/lecture/economics-lab.test.ts` | 9 |
| `tests/lecture/electric.test.ts` | `tests/unit/model/lecture/electric.test.ts` | 5 |
| `tests/lecture/engineering.test.ts` | `tests/unit/model/lecture/engineering.test.ts` | 6 |
| `tests/lecture/ensemble.test.ts` | `tests/unit/model/lecture/ensemble.test.ts` | 7 |
| `tests/lecture/experiment-readout.test.ts` | `tests/unit/model/lecture/experiment-readout.test.ts` | 7 |
| `tests/lecture/fieldlab-gas.test.ts` | `tests/unit/model/lecture/fieldlab-gas.test.ts` | 3 |
| `tests/lecture/fieldlab-induction.test.ts` | `tests/unit/model/lecture/fieldlab-induction.test.ts` | 4 |
| `tests/lecture/fieldlab-mechanics.test.ts` | `tests/unit/model/lecture/fieldlab-mechanics.test.ts` | 6 |
| `tests/lecture/foundations.test.ts` | `tests/unit/model/lecture/foundations.test.ts` | 6 |
| `tests/lecture/foundry.test.ts` | `tests/unit/model/lecture/foundry.test.ts` | 4 |
| `tests/lecture/geo-lab.test.ts` | `tests/unit/model/lecture/geo-lab.test.ts` | 7 |
| `tests/lecture/gravity.test.ts` | `tests/unit/model/lecture/gravity.test.ts` | 5 |
| `tests/lecture/history-lab.test.ts` | `tests/unit/model/lecture/history-lab.test.ts` | 4 |
| `tests/lecture/lab-numbers.test.ts` | `tests/unit/model/lecture/lab-numbers.test.ts` | 8 |
| `tests/lecture/lab-routing.test.ts` | `tests/unit/model/lecture/lab-routing.test.ts` | 4 |
| `tests/lecture/labs.test.ts` | `tests/unit/model/lecture/labs.test.ts` | 427 |
| `tests/lecture/language-lab.test.ts` | `tests/unit/model/lecture/language-lab.test.ts` | 4 |
| `tests/lecture/lattice.test.ts` | `tests/unit/model/lecture/lattice.test.ts` | 5 |
| `tests/lecture/learners.test.ts` | `tests/unit/model/lecture/learners.test.ts` | 5 |
| `tests/lecture/learning.test.ts` | `tests/unit/model/lecture/learning.test.ts` | 7 |
| `tests/lecture/lightlab-count.test.ts` | `tests/unit/model/lecture/lightlab-count.test.ts` | 3 |
| `tests/lecture/lightlab-heat.test.ts` | `tests/unit/model/lecture/lightlab-heat.test.ts` | 3 |
| `tests/lecture/lightlab-hom.test.ts` | `tests/unit/model/lecture/lightlab-hom.test.ts` | 3 |
| `tests/lecture/lightlab-noise.test.ts` | `tests/unit/model/lecture/lightlab-noise.test.ts` | 2 |
| `tests/lecture/lightlab-pairs.test.ts` | `tests/unit/model/lecture/lightlab-pairs.test.ts` | 3 |
| `tests/lecture/lightlab-rabi.test.ts` | `tests/unit/model/lecture/lightlab-rabi.test.ts` | 3 |
| `tests/lecture/lightlab-solid.test.ts` | `tests/unit/model/lecture/lightlab-solid.test.ts` | 3 |
| `tests/lecture/limits.test.ts` | `tests/unit/model/lecture/limits.test.ts` | 6 |
| `tests/lecture/logic-lab.test.ts` | `tests/unit/model/lecture/logic-lab.test.ts` | 4 |
| `tests/lecture/machines-stator.test.ts` | `tests/unit/model/lecture/machines-stator.test.ts` | 2 |
| `tests/lecture/math-lab.test.ts` | `tests/unit/model/lecture/math-lab.test.ts` | 10 |
| `tests/lecture/memory.test.ts` | `tests/unit/model/lecture/memory.test.ts` | 7 |
| `tests/lecture/messaging.test.ts` | `tests/unit/model/lecture/messaging.test.ts` | 6 |
| `tests/lecture/model.test.ts` | `tests/unit/model/lecture/model.test.ts` | 34 |
| `tests/lecture/music-lab.test.ts` | `tests/unit/model/lecture/music-lab.test.ts` | 4 |
| `tests/lecture/numbers.test.ts` | `tests/unit/model/lecture/numbers.test.ts` | 31 |
| `tests/lecture/numerical.test.ts` | `tests/unit/model/lecture/numerical.test.ts` | 6 |
| `tests/lecture/optical.test.ts` | `tests/unit/model/lecture/optical.test.ts` | 7 |
| `tests/lecture/pace.test.ts` | `tests/unit/model/lecture/pace.test.ts` | 7 |
| `tests/lecture/particles.test.ts` | `tests/unit/model/lecture/particles.test.ts` | 6 |
| `tests/lecture/phases.test.ts` | `tests/unit/model/lecture/phases.test.ts` | 5 |
| `tests/lecture/photonics.test.ts` | `tests/unit/model/lecture/photonics.test.ts` | 6 |
| `tests/lecture/physics-cues.test.ts` | `tests/unit/model/lecture/physics-cues.test.ts` | 4 |
| `tests/lecture/physics-fluids.test.ts` | `tests/unit/model/lecture/physics-fluids.test.ts` | 13 |
| `tests/lecture/physics-mechanics.test.ts` | `tests/unit/model/lecture/physics-mechanics.test.ts` | 10 |
| `tests/lecture/physics-predict.test.ts` | `tests/unit/model/lecture/physics-predict.test.ts` | 13 |
| `tests/lecture/physics-waves.test.ts` | `tests/unit/model/lecture/physics-waves.test.ts` | 13 |
| `tests/lecture/policy.test.ts` | `tests/unit/model/lecture/policy.test.ts` | 5 |
| `tests/lecture/processor.test.ts` | `tests/unit/model/lecture/processor.test.ts` | 8 |
| `tests/lecture/program.test.ts` | `tests/unit/model/lecture/program.test.ts` | 6 |
| `tests/lecture/quantized.test.ts` | `tests/unit/model/lecture/quantized.test.ts` | 7 |
| `tests/lecture/quantum.test.ts` | `tests/unit/model/lecture/quantum.test.ts` | 5 |
| `tests/lecture/readings.test.ts` | `tests/unit/model/lecture/readings.test.ts` | 14 |
| `tests/lecture/rendering.test.ts` | `tests/unit/model/lecture/rendering.test.ts` | 5 |
| `tests/lecture/repair-observations.test.ts` | `tests/unit/model/lecture/repair-observations.test.ts` | 8 |
| `tests/lecture/repair-p18-clocks.test.ts` | `tests/unit/model/lecture/repair-p18-clocks.test.ts` | 16 |
| `tests/lecture/repair-p18-limits.test.ts` | `tests/unit/model/lecture/repair-p18-limits.test.ts` | 4 |
| `tests/lecture/repair-p48-readings.test.ts` | `tests/unit/model/lecture/repair-p48-readings.test.ts` | 8 |
| `tests/lecture/rigid.test.ts` | `tests/unit/model/lecture/rigid.test.ts` | 7 |
| `tests/lecture/shelf.test.ts` | `tests/unit/model/lecture/shelf.test.ts` | 39 |
| `tests/lecture/silicon-bjtload.test.ts` | `tests/unit/model/lecture/silicon-bjtload.test.ts` | 2 |
| `tests/lecture/silicon-doping.test.ts` | `tests/unit/model/lecture/silicon-doping.test.ts` | 2 |
| `tests/lecture/silicon-logiccmos.test.ts` | `tests/unit/model/lecture/silicon-logiccmos.test.ts` | 2 |
| `tests/lecture/silicon-mostube.test.ts` | `tests/unit/model/lecture/silicon-mostube.test.ts` | 2 |
| `tests/lecture/silicon-pnfield.test.ts` | `tests/unit/model/lecture/silicon-pnfield.test.ts` | 3 |
| `tests/lecture/solid.test.ts` | `tests/unit/model/lecture/solid.test.ts` | 7 |
| `tests/lecture/spectrum.test.ts` | `tests/unit/model/lecture/spectrum.test.ts` | 7 |
| `tests/lecture/starlight.test.ts` | `tests/unit/model/lecture/starlight.test.ts` | 6 |
| `tests/lecture/statistics-lab.test.ts` | `tests/unit/model/lecture/statistics-lab.test.ts` | 8 |
| `tests/lecture/structures.test.ts` | `tests/unit/model/lecture/structures.test.ts` | 7 |
| `tests/lecture/systems.test.ts` | `tests/unit/model/lecture/systems.test.ts` | 6 |
| `tests/lecture/talk.test.ts` | `tests/unit/model/lecture/talk.test.ts` | 15 |
| `tests/lecture/thermo.test.ts` | `tests/unit/model/lecture/thermo.test.ts` | 6 |
| `tests/lecture/topology.test.ts` | `tests/unit/model/lecture/topology.test.ts` | 6 |
| `tests/lecture/transactions.test.ts` | `tests/unit/model/lecture/transactions.test.ts` | 6 |
| `tests/lecture/units.test.ts` | `tests/unit/model/lecture/units.test.ts` | 57 |
| `tests/lecture/varieties.test.ts` | `tests/unit/model/lecture/varieties.test.ts` | 6 |
| `tests/lecture/waveflow.test.ts` | `tests/unit/model/lecture/waveflow.test.ts` | 5 |
| `tests/repair-engineering-board.test.ts` | `tests/unit/model/repair-engineering-board.test.ts` | 12 |
| `tests/repair-engineering-conditions.test.ts` | `tests/unit/model/repair-engineering-conditions.test.ts` | 41 |
| `tests/repair-engineering-library.test.ts` | `tests/unit/model/repair-engineering-library.test.ts` | 7 |
| `tests/repair-engineering-network.test.ts` | `tests/unit/model/repair-engineering-network.test.ts` | 32 |
| `tests/repair-engineering-optics.test.ts` | `tests/unit/model/repair-engineering-optics.test.ts` | 19 |
| `tests/repair-engineering-rotation.test.ts` | `tests/unit/model/repair-engineering-rotation.test.ts` | 7 |
| `tests/repair-engineering-selector.test.ts` | `tests/unit/model/repair-engineering-selector.test.ts` | 32 |
| `tests/repair-engineering-values.test.ts` | `tests/unit/model/repair-engineering-values.test.ts` | 33 |
| `tests/repair-teaching-review.test.ts` | `tests/unit/model/repair-teaching-review.test.ts` | 10 |
| `tests/skills.test.ts` | `tests/unit/model/skills.test.ts` | 5 |
| （新增） | `tests/unit/model/domain-semantics.test.ts` | 12 |
| （新增） | `tests/unit/model/protocols.test.ts` | 4 |

合计：**145 个测试文件，1604 项测试通过**。

## 6. 暂缓测试逐项清单（209 个参考文件）

| 参考测试文件 | 暂缓原因与后续归属 |
|---|---|
| `tests/about.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/folder.ts, src/client/book/photo.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/again-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/again.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/art.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/study/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/ask-effort-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/ask-effort.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/blueprint-row.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-layout），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/board-signal.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/board.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/book/article.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/book/course.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/book/exam-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/book/exam.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/book/folder.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/book/ink.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/large.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/model.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/notes.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/public-web.test.ts` | 测试间接引用含 Node 内置模块（node:dns/promises, node:http, node:https）的生产模块，归属 T10 Vault/平台层或 T31–T34；引用 DSH host 服务模块（src/host/textbooks/public-web.ts, src/host/textbooks/timeout.ts），归属 T10/T12/T20/T22 |
| `tests/book/recommend.test.ts` | 测试间接引用含 Node 内置模块（node:dns/promises, node:http, node:https）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/scan.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/seer.test.ts` | 测试间接引用含 Node 内置模块（node:fs/promises, node:os, node:path）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/shelf.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/split.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/book/textbooks.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/book/ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/carry-on.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/carry.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:dns/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/circuit-editor.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/circuit/connect.ts, src/client/circuit/drawing.tsx等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/circuit-lecture.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/fold.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/circuit-quiz.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/circuit-readout.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/concept-map.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/course-add.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/course-changed.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/course-refresh.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/course/state.ts, src/client/course/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/course-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/course.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/cover.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/cover.tsx），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/data-blueprint.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/data-blueprint.ts, src/client/goal-store.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/divider.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/layout/divider.tsx等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/gauge-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/gauge.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/glass.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/glass-styles.ts, src/client/ui/glass.tsx等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/goal-store.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/graph-layout.test.ts` | 测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/hand-first.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/lecture/a03-cad.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/a03-embedded-gpio.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/a03-embedded-irq.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/a03-embedded-pwm.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/academy-paths.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言） |
| `tests/lecture/answer-parts.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/ask-mark.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/benchwork-class.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/between-parts.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/cases.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/order.ts, src/client/lecture/playing.ts），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/circle.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/circuit-devices-classroom.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/circuit-waves.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/correction.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/desk.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/desk.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/device-paths.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言） |
| `tests/lecture/device-predictions.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/dictate.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:fs）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/lecture/hear/ear.ts, src/client/lecture/hear/mic.ts），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/drafting-fit.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/drafting-section.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/drafting.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/drives.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/ear.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/hear/ear.ts, src/client/lecture/hear/host-ear.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/experiment-labels.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/experiment-room.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/lecture/physics/room.ts），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/experiment-turn.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/sheets.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/fieldlab-magnets.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/fieldlab-room.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/figures.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/sheets.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/follow.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/desk.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/guess.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/host.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:createRegistry,TOOL_NAME），工具处理器归属 T12/T20/T22 |
| `tests/lecture/jots.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/keys.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/lab-player.test.ts` | 测试间接引用含 Node 内置模块（node:crypto）的生产模块，归属 T10 Vault/平台层或 T31–T34；引用 DSH host 服务模块（src/host/lecture/player.ts），归属 T10/T12/T20/T22 |
| `tests/lecture/lab-topics.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/lecture/lightlab-classroom.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/line.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/sheets.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/live.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-tools），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/sheets.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/math-labels.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/mend.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/sheets.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/music-labels.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/notes-file.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/own-figure.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/own-wiring.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/pen-place.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/physics-conditions.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/lecture/physics/drag.tsx），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/physics.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-tools），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/pictures.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/dsh-agent、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/lecture/player.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/plot-names.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/reading.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/fold.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-bench.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-c01-memory.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-c01-pairs.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-c01-visual.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-m17.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-m82.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-measures.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/lecture/physics/drag.tsx），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-p18-labels.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-p48-boundaries.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-p48-clock.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/repair-queue.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/lecture/order.ts, src/client/lecture/playing.ts），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/replan-cursor.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/lecture/said.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/order.ts, src/client/lecture/playing.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/share.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/silicon-classroom.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/speaking.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/speech.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:fs）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/spoken.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-tools），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/lecture/steady.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/store.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/lecture/structureslab.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/task.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移；引用 DSH host 服务模块（src/host/course/asked.ts, src/host/lecture/mix.ts），归属 T10/T12/T20/T22 |
| `tests/lecture/things.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/plain.tsx, src/client/ui/things.tsx），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/tts-multi.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:fs）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/tts-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/folder.ts, src/client/book/photo.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-01.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-02.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-03.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-04.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-05.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-06.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-07.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-08.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01-09.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c01.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c94-01.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c94-02.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c94-05.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c94-07.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-c94.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-m17-08.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-m17.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-m82.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-p18-07.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-p18.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/visual-p48.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/voice-pick.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/folder.ts, src/client/book/photo.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lecture/voice.test.ts` | 测试目标包含 DSH 客户端模块（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/lessons.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/level.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/levels.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/loose-math.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/tex.ts, src/client/ui/words.tsx等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/mock-model.test.mjs` | 测试间接引用含 Node 内置模块（node:crypto, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/move-in.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/notes.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/obsidian/http.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/obsidian/markdown.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；引用 DSH host 服务模块（src/host/book/notes.ts, src/host/book/read.ts等），归属 T10/T12/T20/T22 |
| `tests/obsidian/ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/often.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/options.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/outline-interaction.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/outline.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/own-model-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/folder.ts, src/client/book/photo.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/own-model.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/pause-flow.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/pauses.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/prompt-and-capture.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/question-row.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/recall-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/recall.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/relist.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/folder.ts, src/client/book/photo.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/remove.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-engineering-plane.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/repair-engineering-plot.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/lecture/api.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/repair-intake.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-choices.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-demos.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-facts.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-help.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/course/state.ts, src/client/course/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-intake.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/course/state.ts, src/client/course/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-plan.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-promises.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-race.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:fs/promises, node:os）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:createTeachTool），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-retell.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-target.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/repair-teaching-timing.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/course/state.ts, src/client/course/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/retell-flow.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/retell.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/rich-text.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/tex.ts, src/client/ui/words.tsx等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/room.test.ts` | 测试间接引用含 Node 内置模块（node:crypto）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/route-why.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/host-types.ts, src/client/text.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/sample-lesson.test.ts` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/lecture/api.ts, src/client/lecture/cloud-voice.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/shared-course-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/layers.ts, src/client/board/layout.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/shared-course.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/sprint.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/stall.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-llm），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/steady.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/steady.tsx），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/structure.test.ts` | 测试入口使用 Node 本地文件/子进程处理（node:fs, node:path），归属 T31/T33 等平台解析或本地集成任务 |
| `tests/study-ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/board/graph-view.tsx, src/client/board/layers.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/study.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/sums.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/tell-aloud.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/tools.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/update.test.ts` | 测试间接引用含 Node 内置模块（node:fs）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/web/course.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；除纯 checkTex 外还调用 DSH 工具工厂/注册（tools.ts:），工具处理器归属 T12/T20/T22 |
| `tests/web/http.test.ts` | 测试间接引用含 Node 内置模块（node:child_process, node:crypto, node:dns/promises）的生产模块，归属 T10 Vault/平台层或 T31–T34；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写 |
| `tests/web/page.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:dns/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；引用 DSH host 服务模块（src/host/book/web-book.ts, src/host/textbooks/public-web.ts等），归属 T10/T12/T20/T22 |
| `tests/web/site.test.ts` | 测试间接引用含 Node 内置模块（node:crypto, node:dns/promises, node:http）的生产模块，归属 T10 Vault/平台层或 T31–T34；引用 DSH host 服务模块（src/host/textbooks/public-web.ts, src/host/textbooks/timeout.ts等），归属 T10/T12/T20/T22 |
| `tests/web/ui.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 T10/T12/T20/T22 或 T23 以本地服务/ACP/MCP 重写；测试目标包含 DSH 客户端模块（src/client/book/clip.tsx, src/client/book/folder.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |
| `tests/whole-math.test.tsx` | React/TSX 视图或交互测试（T13/T20/T21/T22/T30 原生视图重写时迁移行为断言）；测试目标包含 DSH 客户端模块（src/client/ui/label.tsx, src/client/ui/tex.ts等），随该纯函数/播放器归属 T20/T22/T13/T30 一并提取与迁移 |

## 7. 已执行命令与实测结果（合并 T01 后的真实根目录环境）

本分支已合并 `main`（含 T01 骨架、共享契约、`eslint.config.mjs`、`tsconfig.json`、`vitest.config.mts` 与 T00 `docs/baseline-matrix.md`），并执行 `pnpm install --frozen-lockfile`（lockfile 未改动）。在仓库根目录实际执行：

- `pnpm typecheck`：**exit 0，0 错误**（TypeScript 6.0.2，启用全部严格 flags）。
- `pnpm lint`：**exit 0，0 错误 0 警告**（`--max-warnings=0`，覆盖 T01 与本包全部代码，未修改 eslint 配置）。
- `pnpm test`：**exit 0**，全仓库 **157 个测试文件、1667 项测试全部通过**（含 T01 自身的契约/控制器/构建三文件产物测试，以及本目录 145 个文件 1604 项模型/协议/实验测试）。注：曾发现 `skills.test.ts` 中 Vite 重写 `new URL(..., import.meta.url)` 导致 1 个失败（ENOENT），改为 `process.cwd()` 路径后复跑全绿。
- `pnpm build`：**exit 0**，产物为根目录 `main.js`、`manifest.json`、`styles.css`（产物均已被 `.gitignore` 忽略，不入库）。
- `git diff --check` 与暂存前 `git diff --cached --check`：提交前执行并确认通过。

## 8. T01 合并后剩余验证/后续事项

- **T02 范围内的自动化验证已全部在根目录实测通过**，无遗留失败测试或待豁免 lint 错误。
- **T10/T20/T22 后续承接**：DSH Store 级 `revision`/`plan.rev` 乐观锁、写队列、`LectureStore.addSegment` 的 `replan` 集合校验与第 6 节列出的 C2/Store 测试需改写为 Vault 本地服务契约测试；工具处理器 `src/host/*/tools.ts`（含 `whiteboard_teach` 的第三次 salvage 等策略）由 T12/T20/T22 提取为 `src/core/tools` 的 `TeachingTool` 实现。
- **T23/T20/T22 协议注入接线**：把 `src/core/protocols` 的 `courseProtocolText`、`lectureProtocolText`、`tutorProtocolText` 与动态状态函数 `courseContextText`/`tutorContextText` 接入 ACP 后端的 `systemPrompt.append`、课程工作区 `AGENTS.md` 或首 prompt，并在真实 DSH 与第二后端完成 Gate C 验证。
- **关于 `skills/*.md` 文档落点**：参考 `skills/` 目录本身是面向人的说明文档（非注入 prompt），T02 不越权新建根目录 `skills/`；本任务将其两份被断言引用的文件作为测试夹具存于 `tests/unit/model/skills/` 以保留一致性测试。若协调者决定把 5 份说明文档放到根目录 `skills/` 或 `docs/` 作为项目文档，可把测试读取路径再指回文档目录。
