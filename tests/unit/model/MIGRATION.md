# T02 纯模型、Schema 与教学协议迁移记录

本文件位于 `tests/unit/model/`（T02 授权目录内），逐项记录文件映射、测试迁移与暂缓清单、语义保护范围及验证证据。

## 1. 总览

- `reference/dsh-grind/src/model`：**370 个 TypeScript 文件全部迁移**到 `src/core/model`，保留目录结构、相对导入和全部导出签名。外部依赖只有 `zod`（4.6.7）。
- 纯教学协议：迁移到 `src/core/protocols`（11 个文件，含 `prompt.ts` 纯组合函数与 `index.ts` 桶导出）。
- 参考仓库测试文件总数：**352 个**（`.test.ts` / `.test.tsx` / `.test.mjs`），与基线 352 个测试文件一致。
- 本次迁移的参考纯领域测试文件：**125 个**，加 **2 个新建纯领域/协议组合测试**（`domain-semantics.test.ts`、`protocols.test.ts`），共 **127 个测试文件、948 项测试全部通过**。
- 暂缓迁移的参考测试文件：**227 个**，逐项原因见第 6 节。参考迁移测试合计 932 项用例，新建 2 个文件 16 项用例，总计 948 项。

## 2. 源码文件映射

| 源路径（`reference/dsh-grind/` 下） | 目标路径 | 迁移方式 |
|---|---|---|
| `src/host/book/protocol.ts` | `src/core/protocols/book.ts` | 纯字符串协议与描述，原样迁移 |
| `src/host/course/protocol.ts` | `src/core/protocols/course.ts` | COURSE_PROTOCOL 与课程工具描述，原样迁移 |
| `src/host/course/review-protocol.ts` | `src/core/protocols/review.ts` | REVIEW_PROTOCOL 与 GAUGE_DESCRIPTION，原样迁移 |
| `src/host/lecture/protocol.ts` | `src/core/protocols/lecture.ts` | LECTURE_PROTOCOL、TOOL_DESCRIPTION，PHYSICS 改引 ./physics.js |
| `src/host/tutor/protocol.ts` | `src/core/protocols/tutor.ts` | TUTOR_PROTOCOL 等，MIN_PROBES 改引 ../model/schema.js |
| `src/host/lecture/physics.ts` | `src/core/protocols/physics.ts` | 纯实验提示词/读数计算辅助，仅改 model 导入前缀 |
| `src/host/lecture/demos.ts` | `src/core/protocols/demos.ts` | demosFor 纯函数，仅改 model 导入前缀 |
| `src/host/lecture/demo-guidance.ts` | `src/core/protocols/demo-guidance.ts` | boardGuidance 纯函数，仅改 model 导入前缀 |
| `src/host/lecture/voice.ts` | `src/core/protocols/voice.ts` | VOICE_ZH、voiceFor 纯文案，原样迁移 |
| `src/host/course/prompt.ts、lecture/prompt.ts、tutor/prompt.ts 中的纯部分` | `src/core/protocols/prompt.ts` | 提取 courseProtocolText、courseContextText、lectureProtocolText、tutorProtocolText、tutorContextText、readyFor；去掉 SystemPrompt/Context/createUserMessage 注入 |
| `—` | `src/core/protocols/index.ts` | 新增统一导出桶 |

### 2.1 `src/core/model` 完整文件清单（370 个）

所有文件均从 `reference/dsh-grind/src/model/<相对路径>` 原样复制到 `src/core/model/<相对路径>`（下表列出全部相对路径；部分文件仅按第 4 节做了 TS 严格编译兼容的等价改写）：

`blueprint.ts`、`book/align.ts`、`book/article.ts`、`book/dissect.ts`
`book/exam.ts`、`book/find.ts`、`book/formats.ts`、`book/ink.ts`
`book/lines.ts`、`book/outline.ts`、`book/paper.ts`、`book/pick.ts`
`book/sort.ts`、`book/split.ts`、`book/textbook.ts`、`book/types.ts`
`circuit/lesson.ts`、`circuit/plan.ts`、`circuit/quiz.ts`、`circuit/readout.ts`
`circuit/schema.ts`、`circuit/solve.ts`、`circuit/steps.ts`、`course/add.ts`
`course/carry.ts`、`course/check-plan.ts`、`course/evidence.ts`、`course/gauge-guide.ts`
`course/gauge.ts`、`course/guide.ts`、`course/level.ts`、`course/material-lines.ts`
`course/notes.ts`、`course/once.ts`、`course/reading.ts`、`course/schedule.ts`
`course/schema.ts`、`course/shared.ts`、`course/slips.ts`、`course/sprint.ts`
`course/types.ts`、`course/units.ts`、`derive.ts`、`done.ts`
`graph.ts`、`kept.ts`、`lecture/aloud.ts`、`lecture/ask.ts`
`lecture/bits.ts`、`lecture/cases.ts`、`lecture/check-numbers.ts`、`lecture/check-optics-table.ts`
`lecture/check-plane.ts`、`lecture/check.ts`、`lecture/circuit.ts`、`lecture/cut.ts`
`lecture/elements.ts`、`lecture/expr.ts`、`lecture/guess.ts`、`lecture/guide.ts`
`lecture/ink.ts`、`lecture/instant.ts`、`lecture/jots-limits.ts`、`lecture/jots.ts`
`lecture/labels.ts`、`lecture/labs/ai.ts`、`lecture/labs/algebra-limits.ts`、`lecture/labs/algebra.ts`
`lecture/labs/algorithms-order.ts`、`lecture/labs/algorithms.ts`、`lecture/labs/analytic-surfaces.ts`、`lecture/labs/analytic.ts`
`lecture/labs/applied-control.ts`、`lecture/labs/applied-inference.ts`、`lecture/labs/applied.ts`、`lecture/labs/approximations-cells.ts`
`lecture/labs/approximations.ts`、`lecture/labs/assessments-proof.ts`、`lecture/labs/assessments-signal.ts`、`lecture/labs/assessments.ts`
`lecture/labs/automata-search.ts`、`lecture/labs/automata-tree.ts`、`lecture/labs/automata.ts`、`lecture/labs/benchwork-cescope.ts`
`lecture/labs/benchwork-gatehazard.ts`、`lecture/labs/benchwork-kmap.ts`、`lecture/labs/benchwork-netfold.ts`、`lecture/labs/benchwork-nodewalk.ts`
`lecture/labs/benchwork-rectcap.ts`、`lecture/labs/benchwork-ripplecount.ts`、`lecture/labs/benchwork-shiftchain.ts`、`lecture/labs/benchwork-sourceport.ts`
`lecture/labs/benchwork.ts`、`lecture/labs/biology.ts`、`lecture/labs/bridges-arm.ts`、`lecture/labs/bridges-delivery.ts`
`lecture/labs/bridges.ts`、`lecture/labs/cad-depth.ts`、`lecture/labs/cad-offset.ts`、`lecture/labs/cad-resize.ts`
`lecture/labs/cad-sketch.ts`、`lecture/labs/cad.ts`、`lecture/labs/catalog.ts`、`lecture/labs/chance-relations.ts`
`lecture/labs/chance.ts`、`lecture/labs/chemistry.ts`、`lecture/labs/compiler-gc.ts`、`lecture/labs/compiler-types.ts`
`lecture/labs/compiler.ts`、`lecture/labs/computability-paradigms.ts`、`lecture/labs/computability.ts`、`lecture/labs/computer.ts`
`lecture/labs/constructions-primes.ts`、`lecture/labs/constructions-roots.ts`、`lecture/labs/constructions-rotation.ts`、`lecture/labs/constructions.ts`
`lecture/labs/continuum-elastic.ts`、`lecture/labs/continuum-flow.ts`、`lecture/labs/continuum-waves.ts`、`lecture/labs/continuum.ts`
`lecture/labs/counting-time.ts`、`lecture/labs/counting.ts`、`lecture/labs/crossover-earth.ts`、`lecture/labs/crossover-errors.ts`
`lecture/labs/crossover.ts`、`lecture/labs/database.ts`、`lecture/labs/decisions-search.ts`、`lecture/labs/decisions.ts`
`lecture/labs/definitions.ts`、`lecture/labs/detectors-cms.ts`、`lecture/labs/detectors-materials.ts`、`lecture/labs/detectors.ts`
`lecture/labs/devices-cmos.ts`、`lecture/labs/devices-diode.ts`、`lecture/labs/devices-opamp.ts`、`lecture/labs/devices.ts`
`lecture/labs/differential-fields.ts`、`lecture/labs/differential.ts`、`lecture/labs/digital-float.ts`、`lecture/labs/digital.ts`
`lecture/labs/discrete-geometry.ts`、`lecture/labs/discrete-graph.ts`、`lecture/labs/discrete.ts`、`lecture/labs/distributed-consensus.ts`
`lecture/labs/distributed.ts`、`lecture/labs/drafting-angle.ts`、`lecture/labs/drafting-fit.ts`、`lecture/labs/drafting-section.ts`
`lecture/labs/drafting-solid.ts`、`lecture/labs/drafting.ts`、`lecture/labs/drive-angles.ts`、`lecture/labs/drive-brush.ts`
`lecture/labs/drive-foc.ts`、`lecture/labs/drive-phase.ts`、`lecture/labs/drive-run.ts`、`lecture/labs/drive-six.ts`
`lecture/labs/drive-step.ts`、`lecture/labs/drive-sync.ts`、`lecture/labs/drives.ts`、`lecture/labs/dynamics-map.ts`
`lecture/labs/dynamics.ts`、`lecture/labs/economics.ts`、`lecture/labs/electric-field.ts`、`lecture/labs/electric.ts`
`lecture/labs/embedded-gpio.ts`、`lecture/labs/embedded-irq.ts`、`lecture/labs/embedded-pwm.ts`、`lecture/labs/embedded.ts`
`lecture/labs/engineering-design.ts`、`lecture/labs/engineering-training.ts`、`lecture/labs/engineering.ts`、`lecture/labs/ensemble-frames.ts`
`lecture/labs/ensemble-spin.ts`、`lecture/labs/ensemble.ts`、`lecture/labs/fieldlab-ampere.ts`、`lecture/labs/fieldlab-biot.ts`
`lecture/labs/fieldlab-brake.ts`、`lecture/labs/fieldlab-drift.ts`、`lecture/labs/fieldlab-gas.ts`、`lecture/labs/fieldlab-percussion.ts`
`lecture/labs/fieldlab-spool.ts`、`lecture/labs/fieldlab-wedge.ts`、`lecture/labs/fieldlab.ts`、`lecture/labs/flowcontrol.ts`
`lecture/labs/foundations-logic.ts`、`lecture/labs/foundations-set.ts`、`lecture/labs/foundations.ts`、`lecture/labs/foundry-process.ts`
`lecture/labs/foundry-time.ts`、`lecture/labs/foundry.ts`、`lecture/labs/geo.ts`、`lecture/labs/gravity-points.ts`
`lecture/labs/gravity-star.ts`、`lecture/labs/gravity.ts`、`lecture/labs/history.ts`、`lecture/labs/lab-kit.ts`
`lecture/labs/language.ts`、`lecture/labs/lattice-nucleus.ts`、`lecture/labs/lattice.ts`、`lecture/labs/learners-context.ts`
`lecture/labs/learners.ts`、`lecture/labs/learning-fit.ts`、`lecture/labs/learning.ts`、`lecture/labs/lightlab-count.ts`
`lecture/labs/lightlab-heat.ts`、`lecture/labs/lightlab-hom.ts`、`lecture/labs/lightlab-noise.ts`、`lecture/labs/lightlab-pairs.ts`
`lecture/labs/lightlab-rabi.ts`、`lecture/labs/lightlab-series.ts`、`lecture/labs/lightlab-solid.ts`、`lecture/labs/lightlab-thermal.ts`
`lecture/labs/lightlab.ts`、`lecture/labs/limits-stat.ts`、`lecture/labs/limits.ts`、`lecture/labs/logic.ts`
`lecture/labs/machines.ts`、`lecture/labs/math-algebra.ts`、`lecture/labs/math-curves.ts`、`lecture/labs/math.ts`
`lecture/labs/mechanics-double.ts`、`lecture/labs/mechanics-pendula.ts`、`lecture/labs/mechanics-symmetry.ts`、`lecture/labs/mechanics.ts`
`lecture/labs/memory-net.ts`、`lecture/labs/memory.ts`、`lecture/labs/messaging-primitives.ts`、`lecture/labs/messaging.ts`
`lecture/labs/music.ts`、`lecture/labs/numerical-opt.ts`、`lecture/labs/numerical-step.ts`、`lecture/labs/numerical.ts`
`lecture/labs/optical-frames.ts`、`lecture/labs/optical.ts`、`lecture/labs/particles-checks.ts`、`lecture/labs/particles.ts`
`lecture/labs/phases-light.ts`、`lecture/labs/phases-soft.ts`、`lecture/labs/phases.ts`、`lecture/labs/photonics-laser.ts`
`lecture/labs/photonics-lens.ts`、`lecture/labs/photonics-plate.ts`、`lecture/labs/photonics.ts`、`lecture/labs/policy-context.ts`
`lecture/labs/policy.ts`、`lecture/labs/powersystem.ts`、`lecture/labs/processor-os.ts`、`lecture/labs/processor.ts`
`lecture/labs/program-graph.ts`、`lecture/labs/program.ts`、`lecture/labs/quantized-bound.ts`、`lecture/labs/quantized-qubit.ts`
`lecture/labs/quantized-spectral.ts`、`lecture/labs/quantized.ts`、`lecture/labs/quantum-constants.ts`、`lecture/labs/quantum-tunnel.ts`
`lecture/labs/quantum.ts`、`lecture/labs/rendering-quality.ts`、`lecture/labs/rendering.ts`、`lecture/labs/rigid-body.ts`
`lecture/labs/rigid-frame.ts`、`lecture/labs/rigid.ts`、`lecture/labs/signals.ts`、`lecture/labs/silicon-bjtload.ts`
`lecture/labs/silicon-doping.ts`、`lecture/labs/silicon-logiccmos.ts`、`lecture/labs/silicon-material.ts`、`lecture/labs/silicon-mostube.ts`
`lecture/labs/silicon-pnfield.ts`、`lecture/labs/silicon.ts`、`lecture/labs/spectrum-matrix.ts`、`lecture/labs/spectrum.ts`
`lecture/labs/starlight-carriers.ts`、`lecture/labs/starlight-data.ts`、`lecture/labs/starlight.ts`、`lecture/labs/statics.ts`
`lecture/labs/statistics.ts`、`lecture/labs/step-film.ts`、`lecture/labs/structures-linear.ts`、`lecture/labs/structures-tree.ts`
`lecture/labs/structures.ts`、`lecture/labs/structureslab-bag.ts`、`lecture/labs/structureslab-prefix.ts`、`lecture/labs/structureslab-sums.ts`
`lecture/labs/structureslab-topo.ts`、`lecture/labs/structureslab-trace.ts`、`lecture/labs/structureslab-trie.ts`、`lecture/labs/structureslab-undo.ts`
`lecture/labs/structureslab.ts`、`lecture/labs/systems-cpu.ts`、`lecture/labs/systems.ts`、`lecture/labs/thermo-transfer.ts`
`lecture/labs/thermo.ts`、`lecture/labs/topic-context.ts`、`lecture/labs/topic-groups.ts`、`lecture/labs/topic-limits.ts`
`lecture/labs/topology-edges.ts`、`lecture/labs/topology.ts`、`lecture/labs/transactions-network.ts`、`lecture/labs/transactions.ts`
`lecture/labs/varieties-holes.ts`、`lecture/labs/varieties-number.ts`、`lecture/labs/varieties.ts`、`lecture/labs/waveflow-fluid.ts`
`lecture/labs/waveflow.ts`、`lecture/labs/waves-motor.ts`、`lecture/labs/waves-phasor.ts`、`lecture/labs/waves-switch.ts`
`lecture/labs/waves.ts`、`lecture/layout.ts`、`lecture/listen.ts`、`lecture/live.ts`
`lecture/loose.ts`、`lecture/molecule.ts`、`lecture/numbers.ts`、`lecture/order.ts`
`lecture/pauses.ts`、`lecture/pending.ts`、`lecture/physics/angles.ts`、`lecture/physics/choose.ts`
`lecture/physics/controls.ts`、`lecture/physics/extra.ts`、`lecture/physics/fluids.ts`、`lecture/physics/guide.ts`
`lecture/physics/mechanics.ts`、`lecture/physics/moments.ts`、`lecture/physics/prediction.ts`、`lecture/physics/registry.ts`
`lecture/physics/study.ts`、`lecture/physics/types.ts`、`lecture/physics/waves.ts`、`lecture/plane.ts`
`lecture/pointing.ts`、`lecture/ray.ts`、`lecture/readings.ts`、`lecture/retell.ts`
`lecture/said.ts`、`lecture/scene.ts`、`lecture/schema.ts`、`lecture/seen.ts`
`lecture/sheet.ts`、`lecture/shelf.ts`、`lecture/solid.ts`、`lecture/spoken.ts`
`lecture/stretch.ts`、`lecture/symbols.ts`、`lecture/talk.ts`、`lecture/task.ts`
`lecture/tellings.ts`、`lecture/things.ts`、`lecture/timing.ts`、`lecture/turns.ts`
`lecture/typed.ts`、`lecture/types.ts`、`lecture/units.ts`、`lecture/worked.ts`
`options.ts`、`own-model.ts`、`recall.ts`、`rules.ts`
`schema.ts`、`study.ts`、`summary.ts`、`sums/check.ts`
`sums/read.ts`、`text.ts`、`tts-types.ts`、`tts.ts`
`update.ts`、`voice-packs.ts`

## 3. 保留的核心领域语义

- **Zod 校验**：`AskArgsSchema`（1–5 题、选项去重、strict 拒绝模型传 `courseId`）、`PlanArgsSchema`（路线草稿与 `after`/`instead_of` 局部编辑）、`QuizArgsSchema`（1–12 题）、`GaugeArgsSchema`、`TeachArgsSchema`、`CourseSchema`、`QuizSchema`、`LectureSchema`、`SegmentSchema`、`RecallSchema` 全部保留。
- **课程状态推导**：`courseView` 的 `asking`/`picking`/`gauging`/`textbooks`/`planning`/`draft`/`learning`/`finished` 阶段推导与 `courseHint`、`courseSummary` 完整保留。
- **白板**：`TeachArgsSchema`、段落 Schema、`physics.ts` 实验读数/测量/静止判定（`measurements`、`motionless`）、`demosFor` 与实验纯模型计算及目录（`src/core/model/lecture/labs/`）全部保留。
- **复习**：`GAPS = [1, 3, 7, 14, 30]`、`turnAfter`（答错次日、五轮全对后 `due: null`）、`planRecall`、`dueToday`（答错优先、等待最久优先）保留并有测试断言。
- **答案保护**：`quizView` 只对 `i < quiz.answers.length` 的已答题暴露 `right`、`why`、`chosen`；未答题 ViewModel 不含正确答案；`RecallCard` 接口本身不带答案。
- **revision / rev 语义**：模型层完整保留 `Course.plan.rev`（正整数 Zod 校验）、`plan.by`、`plan.rules`（`ROUTE_RULES`）与课程 `rules`（`LESSON_RULES`、`isDated`）以及路线局部编辑保护（`addLessons` 拒绝替换已开始课节）。**Store 层的乐观并发锁（`CourseStore.editPlan/confirm` 的 `rev` 冲突拒绝、`LectureStore` 写队列与 `replan` 集合校验）依赖 DSH StorageDomain**，位于 `src/host/*/store.ts`，按规划归属 **T10（`src/core/store`、`src/platform/vault`）及 T20/T22 服务**，T02 不越权新建 `src/core/store`。

## 4. 迁移时的等价代码调整（非路径类）

为同时满足 T01 `tsconfig.json`（TypeScript 6.0.2、`noUnusedLocals`、`noUnusedParameters`、`noImplicitReturns`）且不改变运行时行为：
1. **5 个纯 `.tsx` 测试改名 `.ts`**：`drive-foc`、`drive-run`、`drive-six`、`drive-step`、`drive-sync` 文件内没有任何 JSX，仅扩展名为 `.tsx`，改名避免引入 React JSX runtime。
2. **TS 官方 `fixUnusedIdentifier` codefix**：对 149 处未使用符号，回调未用参数改名加 `_` 前缀（如 `t` -> `_t`，位置参数顺序不变），或删除未使用的 import 符号/解构键（纯数据对象，无副作用）。
3. **6 个函数末尾补显式 `return undefined`**：`circuit/quiz.ts` 的 `onOff`、`course/schedule.ts` 的 `examDay` 与 `weeklyTime`、`lecture/check-optics-table.ts` 的 `handoff`、`area`、`opticalIssue`，消除 `noImplicitReturns`（TS7030）报错，返回值与原先隐式 `undefined` 完全一致。
4. **ESLint `--fix`**：应用了自动修复项（`simple-import-sort/imports`、`simple-import-sort/exports`、`@typescript-eslint/no-unnecessary-type-assertion`、`no-useless-escape` 可自动修复部分），修复后已在 T01 原配置下重跑 `tsc` 与全部 948 项测试通过。

## 5. 已迁移测试逐项映射（125 个参考文件 + 2 个新增文件）

| 参考测试文件 | 本项目路径 | 测试用例数 | 说明 |
|---|---|---:|---|
| `tests/blueprint.test.ts` | `tests/unit/model/blueprint.test.ts` | 53 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/book/paper.test.ts` | `tests/unit/model/book/paper.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/derive.test.ts` | `tests/unit/model/derive.test.ts` | 18 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/fallback-blueprint.test.ts` | `tests/unit/model/fallback-blueprint.test.ts` | 11 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/graph.test.ts` | `tests/unit/model/graph.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/a03-machines.test.ts` | `tests/unit/model/lecture/a03-machines.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/a03-network.test.ts` | `tests/unit/model/lecture/a03-network.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/a03-power.test.ts` | `tests/unit/model/lecture/a03-power.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/a03-signals.test.ts` | `tests/unit/model/lecture/a03-signals.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/a03-statics.test.ts` | `tests/unit/model/lecture/a03-statics.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/ai-lab.test.ts` | `tests/unit/model/lecture/ai-lab.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/algebra.test.ts` | `tests/unit/model/lecture/algebra.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/algorithms.test.ts` | `tests/unit/model/lecture/algorithms.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/analytic.test.ts` | `tests/unit/model/lecture/analytic.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/analytical-labs.test.ts` | `tests/unit/model/lecture/analytical-labs.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/applied.test.ts` | `tests/unit/model/lecture/applied.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/approximations.test.ts` | `tests/unit/model/lecture/approximations.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/asked-aloud.test.ts` | `tests/unit/model/lecture/asked-aloud.test.ts` | 24 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/assessments.test.ts` | `tests/unit/model/lecture/assessments.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/automata.test.ts` | `tests/unit/model/lecture/automata.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/benchwork-analog.test.ts` | `tests/unit/model/lecture/benchwork-analog.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/benchwork-dc.test.ts` | `tests/unit/model/lecture/benchwork-dc.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/benchwork-digital.test.ts` | `tests/unit/model/lecture/benchwork-digital.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/biology-lab.test.ts` | `tests/unit/model/lecture/biology-lab.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/bridges.test.ts` | `tests/unit/model/lecture/bridges.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/chance.test.ts` | `tests/unit/model/lecture/chance.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/chemistry-lab.test.ts` | `tests/unit/model/lecture/chemistry-lab.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/circuit-devices-cmos.test.ts` | `tests/unit/model/lecture/circuit-devices-cmos.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/circuit-devices-diode.test.ts` | `tests/unit/model/lecture/circuit-devices-diode.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/circuit-devices-opamp.test.ts` | `tests/unit/model/lecture/circuit-devices-opamp.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/compiler.test.ts` | `tests/unit/model/lecture/compiler.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/computability.test.ts` | `tests/unit/model/lecture/computability.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/computer-lab.test.ts` | `tests/unit/model/lecture/computer-lab.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/constructions.test.ts` | `tests/unit/model/lecture/constructions.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/continuum.test.ts` | `tests/unit/model/lecture/continuum.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/counting.test.ts` | `tests/unit/model/lecture/counting.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/crossover.test.ts` | `tests/unit/model/lecture/crossover.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/cut.test.ts` | `tests/unit/model/lecture/cut.test.ts` | 10 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/database.test.ts` | `tests/unit/model/lecture/database.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/decisions.test.ts` | `tests/unit/model/lecture/decisions.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/demos.test.ts` | `tests/unit/model/lecture/demos.test.ts` | 9 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/detectors.test.ts` | `tests/unit/model/lecture/detectors.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/differential.test.ts` | `tests/unit/model/lecture/differential.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/digital.test.ts` | `tests/unit/model/lecture/digital.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/discrete.test.ts` | `tests/unit/model/lecture/discrete.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/distributed.test.ts` | `tests/unit/model/lecture/distributed.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/drive-foc.test.tsx` | `tests/unit/model/lecture/drive-foc.test.ts` | 3 | 文件内无 JSX，改名为 .test.ts 后迁移，避免引入 react/jsx-runtime |
| `tests/lecture/drive-run.test.tsx` | `tests/unit/model/lecture/drive-run.test.ts` | 4 | 文件内无 JSX，改名为 .test.ts 后迁移，避免引入 react/jsx-runtime |
| `tests/lecture/drive-six.test.tsx` | `tests/unit/model/lecture/drive-six.test.ts` | 3 | 文件内无 JSX，改名为 .test.ts 后迁移，避免引入 react/jsx-runtime |
| `tests/lecture/drive-step.test.tsx` | `tests/unit/model/lecture/drive-step.test.ts` | 3 | 文件内无 JSX，改名为 .test.ts 后迁移，避免引入 react/jsx-runtime |
| `tests/lecture/drive-sync.test.tsx` | `tests/unit/model/lecture/drive-sync.test.ts` | 3 | 文件内无 JSX，改名为 .test.ts 后迁移，避免引入 react/jsx-runtime |
| `tests/lecture/dynamics.test.ts` | `tests/unit/model/lecture/dynamics.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/economics-lab.test.ts` | `tests/unit/model/lecture/economics-lab.test.ts` | 9 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/electric.test.ts` | `tests/unit/model/lecture/electric.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/engineering.test.ts` | `tests/unit/model/lecture/engineering.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/ensemble.test.ts` | `tests/unit/model/lecture/ensemble.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/experiment-readout.test.ts` | `tests/unit/model/lecture/experiment-readout.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/fieldlab-gas.test.ts` | `tests/unit/model/lecture/fieldlab-gas.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/fieldlab-induction.test.ts` | `tests/unit/model/lecture/fieldlab-induction.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/fieldlab-mechanics.test.ts` | `tests/unit/model/lecture/fieldlab-mechanics.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/foundations.test.ts` | `tests/unit/model/lecture/foundations.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/foundry.test.ts` | `tests/unit/model/lecture/foundry.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/geo-lab.test.ts` | `tests/unit/model/lecture/geo-lab.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/gravity.test.ts` | `tests/unit/model/lecture/gravity.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/history-lab.test.ts` | `tests/unit/model/lecture/history-lab.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lab-numbers.test.ts` | `tests/unit/model/lecture/lab-numbers.test.ts` | 8 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lab-routing.test.ts` | `tests/unit/model/lecture/lab-routing.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/language-lab.test.ts` | `tests/unit/model/lecture/language-lab.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lattice.test.ts` | `tests/unit/model/lecture/lattice.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/learners.test.ts` | `tests/unit/model/lecture/learners.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/learning.test.ts` | `tests/unit/model/lecture/learning.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-count.test.ts` | `tests/unit/model/lecture/lightlab-count.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-heat.test.ts` | `tests/unit/model/lecture/lightlab-heat.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-hom.test.ts` | `tests/unit/model/lecture/lightlab-hom.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-noise.test.ts` | `tests/unit/model/lecture/lightlab-noise.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-pairs.test.ts` | `tests/unit/model/lecture/lightlab-pairs.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-rabi.test.ts` | `tests/unit/model/lecture/lightlab-rabi.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/lightlab-solid.test.ts` | `tests/unit/model/lecture/lightlab-solid.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/limits.test.ts` | `tests/unit/model/lecture/limits.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/logic-lab.test.ts` | `tests/unit/model/lecture/logic-lab.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/math-lab.test.ts` | `tests/unit/model/lecture/math-lab.test.ts` | 10 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/memory.test.ts` | `tests/unit/model/lecture/memory.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/music-lab.test.ts` | `tests/unit/model/lecture/music-lab.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/numerical.test.ts` | `tests/unit/model/lecture/numerical.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/optical.test.ts` | `tests/unit/model/lecture/optical.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/pace.test.ts` | `tests/unit/model/lecture/pace.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/particles.test.ts` | `tests/unit/model/lecture/particles.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/phases.test.ts` | `tests/unit/model/lecture/phases.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/photonics.test.ts` | `tests/unit/model/lecture/photonics.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/physics-fluids.test.ts` | `tests/unit/model/lecture/physics-fluids.test.ts` | 13 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/physics-mechanics.test.ts` | `tests/unit/model/lecture/physics-mechanics.test.ts` | 10 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/physics-waves.test.ts` | `tests/unit/model/lecture/physics-waves.test.ts` | 13 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/policy.test.ts` | `tests/unit/model/lecture/policy.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/processor.test.ts` | `tests/unit/model/lecture/processor.test.ts` | 8 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/program.test.ts` | `tests/unit/model/lecture/program.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/quantized.test.ts` | `tests/unit/model/lecture/quantized.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/quantum.test.ts` | `tests/unit/model/lecture/quantum.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/readings.test.ts` | `tests/unit/model/lecture/readings.test.ts` | 14 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/rendering.test.ts` | `tests/unit/model/lecture/rendering.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/repair-observations.test.ts` | `tests/unit/model/lecture/repair-observations.test.ts` | 8 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/repair-p18-clocks.test.ts` | `tests/unit/model/lecture/repair-p18-clocks.test.ts` | 16 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/repair-p18-limits.test.ts` | `tests/unit/model/lecture/repair-p18-limits.test.ts` | 4 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/repair-p48-readings.test.ts` | `tests/unit/model/lecture/repair-p48-readings.test.ts` | 8 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/rigid.test.ts` | `tests/unit/model/lecture/rigid.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/shelf.test.ts` | `tests/unit/model/lecture/shelf.test.ts` | 39 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/silicon-bjtload.test.ts` | `tests/unit/model/lecture/silicon-bjtload.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/silicon-doping.test.ts` | `tests/unit/model/lecture/silicon-doping.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/silicon-logiccmos.test.ts` | `tests/unit/model/lecture/silicon-logiccmos.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/silicon-mostube.test.ts` | `tests/unit/model/lecture/silicon-mostube.test.ts` | 2 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/silicon-pnfield.test.ts` | `tests/unit/model/lecture/silicon-pnfield.test.ts` | 3 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/solid.test.ts` | `tests/unit/model/lecture/solid.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/spectrum.test.ts` | `tests/unit/model/lecture/spectrum.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/starlight.test.ts` | `tests/unit/model/lecture/starlight.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/statistics-lab.test.ts` | `tests/unit/model/lecture/statistics-lab.test.ts` | 8 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/structures.test.ts` | `tests/unit/model/lecture/structures.test.ts` | 7 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/systems.test.ts` | `tests/unit/model/lecture/systems.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/thermo.test.ts` | `tests/unit/model/lecture/thermo.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/topology.test.ts` | `tests/unit/model/lecture/topology.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/transactions.test.ts` | `tests/unit/model/lecture/transactions.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/units.test.ts` | `tests/unit/model/lecture/units.test.ts` | 57 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/varieties.test.ts` | `tests/unit/model/lecture/varieties.test.ts` | 6 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/lecture/waveflow.test.ts` | `tests/unit/model/lecture/waveflow.test.ts` | 5 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/repair-engineering-conditions.test.ts` | `tests/unit/model/repair-engineering-conditions.test.ts` | 41 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/repair-engineering-selector.test.ts` | `tests/unit/model/repair-engineering-selector.test.ts` | 32 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| `tests/repair-teaching-review.test.ts` | `tests/unit/model/repair-teaching-review.test.ts` | 10 | 原样迁移，仅重写导入路径；TS 官方 codefix 处理未使用参数/导入 |
| （新增） | `tests/unit/model/domain-semantics.test.ts` | 12 | 直接覆盖 Zod Schema 边界、courseView 状态机、答案保护、复习间隔与 rev 校验（补齐参考中依赖 DSH Store 才能测到的纯模型语义） |
| （新增） | `tests/unit/model/protocols.test.ts` | 4 | 验证纯协议文本组合、locale/goal 门控、与 model 摘要一致性 |

合计：**127 个测试文件，948 项测试通过**。

另复制了 5 个纯测试辅助文件与 1 个纯 `.mjs` 剧本数据（均位于 `tests/unit/model/` 内）：
- `tests/lecture/lab-examples.ts` → `tests/unit/model/lecture/lab-examples.ts`
- `tests/lecture/lab-inputs.ts` → `tests/unit/model/lecture/lab-inputs.ts`
- `tests/lecture/lesson.ts` → `tests/unit/model/lecture/lesson.ts`（内部 `tools/e2e/lib/lecture-script.mjs` 改引同目录 `./lecture-script.mjs`）
- `tests/lecture/shelf-lessons.ts` → `tests/unit/model/lecture/shelf-lessons.ts`
- `tests/repair-engineering-questions.ts` → `tests/unit/model/repair-engineering-questions.ts`
- `tools/e2e/lib/lecture-script.mjs`（无 import 的纯课程剧本数据）→ `tests/unit/model/lecture/lecture-script.mjs`

## 6. 暂缓测试逐项清单（227 个）

下表列出每一个引用了模型/协议但未在本次迁移的参考测试文件及具体暂缓原因（部分测试同时存在多类耦合，已合并列出）：

| 参考测试文件 | 暂缓原因与后续归属 |
|---|---|
| `tests/about.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/again-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/again.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/art.test.tsx` | 使用 Node 内置模块 node:fs/node:path，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/ask-effort-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/ask-effort.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/blueprint-row.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-layout等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/board-signal.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/board.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/book/article.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/course.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/exam-ui.test.tsx` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/book/exam.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/folder.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/book/ink.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/large.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/model.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/notes.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/public-web.test.ts` | 使用 Node 内置模块 node:dns/node:http/node:https，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/book/recommend.test.ts` | 使用 Node 内置模块 node:dns/node:http/node:https，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/scan.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/seer.test.ts` | 使用 Node 内置模块 node:fs/node:os/node:path，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/shelf.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/split.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/textbooks.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/book/ui.test.tsx` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/carry-on.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/carry.test.ts` | 使用 Node 内置模块 node:crypto/node:dns/node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/circuit-dc.test.ts` | 引用 tools/lessons/circuit/plans.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/circuit-editor.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/circuit/plans.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/circuit-lecture.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/fold.ts），纯计算与播放器逻辑由 T22/T20 提取；引用 tools/lessons/circuit/lessons.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/circuit-quiz.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/circuit/plans.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/circuit-readout.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/circuit/plans.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/concept-map.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/course-add.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/course-changed.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/course-refresh.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/course-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/course.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/cover.test.ts` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/data-blueprint.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/divider.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/gauge-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/gauge.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/glass.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/goal-store.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/graph-layout.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/board/layers.ts, src/client/board/layout.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/hand-first.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/a03-cad.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/a03-course.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/a03-embedded-gpio.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/a03-embedded-irq.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/a03-embedded-pwm.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/academy-paths.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/academy/index.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/answer-parts.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/ask-mark.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/benchwork-class.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/between-parts.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/cases.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/order.ts, src/client/lecture/playing.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/circle.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/circuit-devices-classroom.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/circuit-routing.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/circuit-waves.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/correction.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/desk.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/desk.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/device-paths.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/device-predictions.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/dictate.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/hear/ear.ts, src/client/lecture/hear/mic.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/drafting-fit.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/drafting-section.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/drafting.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/drives.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/ear.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/hear/ear.ts, src/client/lecture/hear/host-ear.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/experiment-labels.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/experiment-room.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/experiment-turn.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/fieldlab-magnets.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/fieldlab-room.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/figures.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/follow.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/desk.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/guess.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/host.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/jots.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/keys.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/lab-player.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:vm，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/lecture/lab-topics.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/labs.test.ts` | 引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/lightlab-classroom.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/line.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/live.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/machines-stator.test.ts` | 引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/math-labels.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/mend.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/messaging.test.ts` | 使用 Node 内置模块 node:crypto，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/lecture/model.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/music-labels.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/notes-file.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/numbers.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/own-figure.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/own-wiring.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/circuit/plans.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/pen-place.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/physics-conditions.test.ts` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/physics-cues.test.ts` | 引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/physics-predict.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/physics/samples.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/physics.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-tools），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/pictures.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-agent、@deepseek-ai/dsh-storage-domain等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/player.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/plot-names.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/reading.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/fold.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/repair-bench.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-c01-memory.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-c01-pairs.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-c01-visual.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-m17.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-m82.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-measures.test.ts` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；依赖 DSH host 模块（src/host/lecture/trial.ts），Schema 已保留，处理器/HTTP/工具逻辑归属 T12/T20/T22 |
| `tests/lecture/repair-p18-labels.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-p48-boundaries.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-p48-clock.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/repair-queue.test.ts` | 使用 Node 内置模块 node:fs/node:os/node:path，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/order.ts, src/client/lecture/playing.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/replan-cursor.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/said.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/order.ts, src/client/lecture/playing.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/share.test.tsx` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots、@deepseek-ai/dsh-storage-domain），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/silicon-classroom.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/speaking.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/speech.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/spoken.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-tools），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/steady.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/store.test.ts` | 使用 Node 内置模块 node:fs/node:os/node:path，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/lecture/structureslab.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/labs/ai.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/talk.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/lessons/cost.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/lecture/task.test.ts` | 依赖 DSH host 模块（src/host/course/asked.ts, src/host/lecture/mix.ts），Schema 已保留，处理器/HTTP/工具逻辑归属 T12/T20/T22；引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/things.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/tts-multi.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:events，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lecture/tts-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-01.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-02.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-03.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-04.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-05.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-06.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-07.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-08.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01-09.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c01.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c94-01.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c94-02.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c94-05.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c94-07.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-c94.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-m17-08.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-m17.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-m82.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-p18-07.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-p18.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/visual-p48.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/voice-pick.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/lecture/voice.test.ts` | 引用 DSH 客户端白板/课程逻辑（src/client/lecture/cloud-voice.ts, src/client/lecture/order.ts），纯计算与播放器逻辑由 T22/T20 提取 |
| `tests/lessons.test.ts` | 使用 Node 内置模块 node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30）；引用 tools/lessons/cost.ts 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/level.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/levels.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/loose-math.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/mock-model.test.mjs` | 使用 Node 内置模块 node:child_process/node:crypto/node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；引用 tools/e2e/lib/book-script.mjs 工具脚本夹具（T30 实验或对应工具任务） |
| `tests/move-in.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/notes.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/obsidian/http.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/obsidian/markdown.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/obsidian/ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/often.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/options.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/outline-interaction.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/outline.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/own-model-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/own-model.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/pause-flow.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/pauses.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/prompt-and-capture.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/question-row.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-renderer等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/recall-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/recall.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/relist.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/remove.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-board.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-library.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-network.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-optics.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-plane.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/repair-engineering-plot.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/repair-engineering-rotation.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-engineering-values.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-intake.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-choices.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-demos.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-facts.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-help.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/repair-teaching-intake.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/repair-teaching-plan.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-promises.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-race.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-retell.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-target.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/repair-teaching-timing.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/retell-flow.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/retell.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/rich-text.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/room.test.ts` | 使用 Node 内置模块 node:crypto，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/route-why.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/sample-lesson.test.ts` | 使用 Node 内置模块 node:crypto/node:fs/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/shared-course-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/shared-course.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/skills.test.ts` | 使用 Node 内置模块 node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/sprint.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/stall.test.ts` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-llm），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/steady.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/structure.test.ts` | 使用 Node 内置模块 node:fs/node:path，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/study-ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/study.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/sums.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/tell-aloud.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/tools.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/update.test.ts` | 使用 Node 内置模块 node:fs，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/web/course.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-agent等），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/web/http.test.ts` | 使用 Node 内置模块 node:child_process/node:crypto/node:dns，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写）；依赖 DSH 宿主运行时（@deepseek-ai/cordis、@deepseek-ai/dsh-storage-domain），由 ACP/MCP 架构替代（T12/T20/T22 或 T23） |
| `tests/web/page.test.ts` | 使用 Node 内置模块 node:crypto/node:dns/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/web/site.test.ts` | 使用 Node 内置模块 node:crypto/node:dns/node:http，T02 纯模型禁用 Node 依赖（T10 Vault 或对应平台任务改写） |
| `tests/web/ui.test.tsx` | 依赖 DSH 宿主运行时（@deepseek-ai/dsh-client-ui-slots），由 ACP/MCP 架构替代（T12/T20/T22 或 T23）；React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |
| `tests/whole-math.test.tsx` | React/TSX 组件测试，迁移至原生 Obsidian 视图时重写（T13/T20/T22/T30） |

## 7. 已执行命令与结果

当前 T02 工作区分支从初始提交切出，尚无 `package.json`/`tsconfig.json`（T01 在并行 `plugin-skeleton` 工作区开发），因此除在本工作区直接运行外，还在 `/tmp` 下的隔离暂存目录中复制了 T01 的精确 `tsconfig.json`、`eslint.config.mjs`、`vitest.config.mts` 及其已安装的 `node_modules`（TS 6.0.2、Vitest 5.0.5、jsdom、ESLint 9.39.5）做集成预演。未修改任何根配置或 T01 文件。

- 独立沙箱 Vitest（node 环境，`zod@4.6.7`）：`vitest run` → **127 文件通过，948 项测试通过**。
- T01 精确配置预演 `./node_modules/.bin/tsc --noEmit`（TS 6.0.2，含 `strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`noImplicitReturns`、`noUnusedLocals`、`noUnusedParameters`）：**exit 0，0 错误**。
- T01 精确配置预演 `./node_modules/.bin/vitest run`（Vitest 5.0.5，`jsdom`，`tests/setup.ts`，`testTimeout: 15000`）：**127 文件全部通过，948/948 通过**。
- `esbuild` CJS 打包验证（`src/core/protocols/index.ts`，`bundle: true`，`format: cjs`）：打包成功，无任何外部 `require(...)` 依赖（`zod` 内联，零 `@deepseek-ai`、零 `node:` 模块、零原生 `fetch` 调用）。
- 生产源码无 DOM/Node 全局验证：在 `types: []`（无 Node 类型）下对 `src/core/model` + `src/core/protocols` 运行 `tsc` 通过，无 `process`/`Buffer`/`fetch`/`document` 全局依赖。
- 禁用模式静态扫描：`src/core` 中无 `@deepseek-ai`、无 `node:` import、无 Node builtins import、无原生 `fetch(`、无 `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`eval(`、无 `workspace.activeLeaf`、无 `console.`。测试文件外部 import 仅 `vitest`（生产源码仅 `zod`）。
- `git diff --check`：通过（提交前在仓库根执行，无空白错误）。

## 8. T01 集成后仍需完成的验证与协调项

1. **根目录全量命令复跑**（合并 T01 + T02 后）：`pnpm typecheck`、`pnpm test`（T01 的 `vitest.config.mts` `include` 已覆盖 `tests/unit/**/*.test.ts`，预演中全部 127 个文件被收集并通过）、`pnpm build`（`esbuild` 需确认 `src/main.ts` 组合根接入后无打包冲突）。
2. **`pnpm lint` 协调决策（需 T01/协调者处理）**：本包代码在 T01 当前 `eslint.config.mjs` 下经 `--fix` 后仍剩 **293 项 lint error**，属于参考纯模型/原测试的固有写法与 T01 通用规则冲突。T02 为避免篡改参考正则和测试断言未强行改写；建议协调者在 T01 eslint 配置中为纯模型及迁移测试加局部规则覆盖（或在后续专项统一重构）：

| 规则 | 数量 | 涉及文件数 | 说明与建议 |
|---|---:|---:|---|
| `vitest/no-conditional-expect` | 106 | 51 | 参考测试在 `if` 分支中针对条件分支断言；建议对迁移测试关闭该规则或后续专项重构 |
| `obsidianmd/regex-lookbehind` | 72 | 27 | 面向 iOS <16.4 WebView 的规则；本项目 `isDesktopOnly: true`（macOS Chromium 支持 lookbehind），且模型解析正则改动有错位风险，建议对 `src/core/model/**` 关闭 |
| `vitest/expect-expect` | 58 | 54 | 断言封装在自定义 helper 中，规则默认不识别；建议配置 `assertFunctionNames` 或对迁移测试关闭 |
| `vitest/valid-expect` | 30 | 7 | 参考使用 `expect(actual, "中文说明")` 消息参数写法，运行时 948 项测试已全部通过；建议调整规则选项或对迁移测试关闭 |
| `no-useless-escape` | 8 | 4 | 正则可以手工去除剩余冗余转义（语义不变） |
| `@typescript-eslint/no-deprecated` | 5 | 3 | Zod 4 将 `z.string().url()` 标记为 deprecated；保留原 Schema 写法可改 eslint 豁免，或统一替换为 `z.url()` |
| `@typescript-eslint/no-unsafe-assignment` | 5 | 4 | 参考少量数学/电路求解内部动态数组运算；建议对纯模型范围豁免或局部类型收窄 |
| `no-misleading-character-class` | 3 | 3 | 文本处理刻意匹配组合字符类，改写字符类会改变分词行为，建议豁免 |
| `@typescript-eslint/no-unsafe-return` | 2 | 2 | 少量动态数组返回，同上建议局部豁免 |
| `no-control-regex` | 1 | 1 | `book/lines.ts` 故意用正则剥离控制字符（`\x00` 等），属预期行为，建议行内豁免或规则豁免 |
| `no-loss-of-precision` | 1 | 1 | `labs/starlight.ts` 参考物理常数数值字面量原值，改动会改变物理计算基准，建议豁免该常量 |
| `@typescript-eslint/no-unnecessary-type-assertion` | 1 | 1 | 剩余 1 处未被 `--fix` 自动处理，可在 T01 集成后顺手清理 |
| `@typescript-eslint/no-unused-vars` | 1 | 1 | `demos.test.ts` 中 `_` 解构未用变量，可加 `argsIgnorePattern: ^_` 或清理 |

3. **仓储级 revision/写队列契约测试**：由 T10 接入 `src/core/store` 时，把 `CourseStore`（`editPlan`/`confirm` 的 `rev` 冲突、串行写队列）和 `LectureStore`（`addSegment` 的 `replan` 集合校验）的 DSH HTTP 测试改写为 Vault 仓储契约测试（参考 `tests/course.test.ts`、`tests/lecture/store.test.ts` 等已在第 6 节标注归属）。
4. **ACP 协议注入接线**：T23/T20/T22 通过 `src/core/protocols` 导出的 `courseProtocolText` / `lectureProtocolText` / `tutorProtocolText` 与 `courseContextText` / `tutorContextText` 接到 ACP 后端的 `systemPrompt.append`、课程工作区 `AGENTS.md` 或首 prompt 静态协议/动态状态，并在真实 DSH 与第二后端上验证。
