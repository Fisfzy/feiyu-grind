/**
 * v2 的数据形状：`dtutor` 存储域五张表的 zod 定义，以及共用的 Evidence 形状。
 *
 * - 只依赖 zod。宿主端直接 import；界面只能 `import type`（zod 不进界面包）。
 * - 每条记录带 `v` 字段（现在都是 1），以后读的时候由代码升级；域版本永远是 1。
 * - 掌握状态不在这里：它只由 `derive.ts` 从证据算出来，从不存。
 * - 记录的键要符合 dsh-storage-json per-record 的规则 `[a-zA-Z0-9_-]+`
 *   （rc.5 asar:1902664），所以 blueprint 的键不能用架构草稿里的 `goalId:rev`。
 */
import { z } from 'zod'

/** 以覆盖完成诊断前，至少要作答几题。 */
export const MIN_PROBES = 5
/** 诊断默认最多问几题（用户 2026-12-09 定）。 */
export const MAX_PROBES = 15
/** 新诊断题最多可直接考查的知识点数。 */
export const MAX_PROBE_CONCEPTS = 2
/** 诊断题题干上限，包含代码。 */
export const MAX_QUESTION_LENGTH = 600
/** 单题回答的存储上限。 */
export const MAX_ANSWER_LENGTH = 4000
/** 一张地图最多几个没归档的知识点。 */
export const MAX_CONCEPTS = 40
/** per-record 布局的键规则。 */
export const SAFE_KEY = /^[A-Za-z0-9_-]{1,128}$/
/** 知识点 id：模型起名，跨版本不变。 */
export const CONCEPT_ID = /^[a-z][a-z0-9-]{0,39}$/

const Key = z.string().regex(SAFE_KEY)
const ConceptId = z.string().regex(CONCEPT_ID)
const Stamp = z.string().min(1).max(40)

export const LocaleSchema = z.enum(['zh', 'en'])
export type Locale = z.infer<typeof LocaleSchema>

/* ----------------------------------------------------------------- goals */

/** 自述：永远标成 self-report，永远不当成「会」。 */
export const SelfReportSchema = z.object({
  text: z.string().min(1).max(500),
  source: z.literal('self-report'),
  by: z.enum(['tutor', 'learner']),
  at: Stamp,
})
export type SelfReport = z.infer<typeof SelfReportSchema>

/** 自述字段（`goal` 可记录对目标的补充，原话在 `Goal.text`）。 */
export const INTAKE_FIELDS = ['goal', 'background', 'purpose', 'targetLevel', 'timeBudget'] as const
export type IntakeField = (typeof INTAKE_FIELDS)[number]

export const GoalSchema = z.object({
  v: z.literal(1),
  id: Key,
  /** 学习者说的目标原话。 */
  text: z.string().min(1).max(300),
  locale: LocaleSchema,
  createdAt: Stamp,
  intake: z.object({
    goal: SelfReportSchema.optional(),
    background: SelfReportSchema.optional(),
    purpose: SelfReportSchema.optional(),
    targetLevel: SelfReportSchema.optional(),
    timeBudget: SelfReportSchema.optional(),
  }),
  /** 学习者点了「结束诊断」。只有学习者通过 HTTP 写。 */
  diagnosisEndedByLearner: z.boolean(),
  /** 学习者确认过的大纲版本。只有学习者通过 HTTP 写（M2）。 */
  confirmedBlueprintRev: z.number().int().positive().optional(),
})
export type Goal = z.infer<typeof GoalSchema>

/* --------------------------------------------------------- session_links */

export const SessionLinkSchema = z.object({
  v: z.literal(1),
  sessionId: Key,
  goalId: Key,
  linkedAt: Stamp,
})
export type SessionLink = z.infer<typeof SessionLinkSchema>

/* ------------------------------------------------------------------ maps */

export const ConceptSchema = z.object({
  id: ConceptId,
  label: z.string().min(1).max(80),
  summary: z.string().max(300).optional(),
  archived: z.boolean().optional(),
})
export type Concept = z.infer<typeof ConceptSchema>
export type ConceptStatus = 'shown' | 'partial' | 'gap' | 'misconception' | 'claimed' | 'unprobed'

/** `from` 是 `to` 的前置。 */
export const EdgeSchema = z.object({ from: ConceptId, to: ConceptId })
export type Edge = z.infer<typeof EdgeSchema>

export const ConceptMapSchema = z.object({
  v: z.literal(1),
  goalId: Key,
  /** 每次写入加一；导师写入要带 expectedRev 防覆盖。 */
  rev: z.number().int().nonnegative(),
  concepts: z.array(ConceptSchema).max(MAX_CONCEPTS * 2),
  edges: z.array(EdgeSchema).max(400),
  updatedAt: Stamp,
})
export type ConceptMap = z.infer<typeof ConceptMapSchema>

/* ---------------------------------------------------------------- probes */

export const PROBE_KINDS = ['explain', 'apply', 'predict', 'compare', 'choice', 'self-rate'] as const
export const ProbeKindSchema = z.enum(PROBE_KINDS)
export type ProbeKind = z.infer<typeof ProbeKindSchema>

/** 导师能给的判断。`claimed` 不在里面：它只由程序从 self-rate 题的 solid 改记出来。 */
export const JUDGE_VERDICTS = ['solid', 'partial', 'gap', 'misconception', 'skipped'] as const
export const VerdictSchema = z.enum(['solid', 'partial', 'gap', 'misconception', 'skipped', 'claimed'])
export type Verdict = z.infer<typeof VerdictSchema>

/** 学习者的回答。只有插件写：从对话事件捕获（chat）或卡片作答（card）。 */
export const AnswerSchema = z.object({
  text: z.string().max(MAX_ANSWER_LENGTH),
  truncated: z.literal(true).optional(),
  via: z.enum(['chat', 'card']),
  messageId: z.string().max(200).optional(),
  option: z.number().int().nonnegative().optional(),
  at: Stamp,
})
export type Answer = z.infer<typeof AnswerSchema>

export const JudgmentSchema = z.object({
  verdict: VerdictSchema,
  reason: z.string().max(300),
  misconception: z.string().max(300).optional(),
  choiceDowngraded: z.literal(true).optional(),
  at: Stamp,
})
export type Judgment = z.infer<typeof JudgmentSchema>

/** 写入判定和读取历史判定时，使用同一套题型上限。 */
export function normalizeJudgment(kind: ProbeKind, judgment: Judgment): Judgment {
  if (judgment.verdict !== 'solid') return judgment
  if (kind === 'self-rate') return { ...judgment, verdict: 'claimed' }
  if (kind === 'choice') return { ...judgment, verdict: 'partial', choiceDowngraded: true }
  return judgment
}

export const ProbeSchema = z.object({
  v: z.literal(1),
  id: Key,
  goalId: Key,
  /** 这个目标里的第几题，从 1 开始。 */
  seq: z.number().int().positive(),
  sessionId: Key,
  // 存储记录曾允许 3 个知识点，读回时保留既有回答和判定。
  conceptIds: z.array(ConceptId).min(1).max(3),
  kind: ProbeKindSchema,
  question: z.string().min(1).max(MAX_QUESTION_LENGTH),
  options: z.array(z.string().min(1).max(120)).min(2).max(5).optional(),
  intent: z.string().max(300),
  askedAt: Stamp,
  answer: AnswerSchema.optional(),
  judgment: JudgmentSchema.optional(),
})
export type Probe = z.infer<typeof ProbeSchema>

/* ------------------------------------------------------------ blueprints */

// 骨架的 l- 前缀不能截掉原知识点 id 的末尾。
const LessonId = z.string().regex(/^(?:l-)?[a-z][a-z0-9-]{0,39}$/)
const Title = z.string().max(120).trim().min(1)
export const LessonSchema = z.strictObject({
  id: LessonId,
  title: Title,
  minutes: z.number().int().min(5).max(120),
  conceptIds: z.array(ConceptId).max(10),
  goal: z.string().max(300),
})
export const ModuleSchema = z.strictObject({
  id: ConceptId,
  title: Title,
  lessons: z.array(LessonSchema).min(1).max(40),
})
/** 每一版都不可变；学习者编辑就生成新版本。 */
export const BlueprintSchema = z.object({
  v: z.literal(1),
  goalId: Key,
  rev: z.number().int().positive(),
  parentRev: z.number().int().positive().optional(),
  author: z.enum(['tutor', 'learner', 'fallback']),
  modules: z.array(ModuleSchema).min(1).max(8),
  changeNote: z.string().max(300),
  createdAt: Stamp,
})
export type Blueprint = z.infer<typeof BlueprintSchema>

const Index = z.number().int().nonnegative()
export const LearnerOpSchema = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('rename-module'), moduleId: ConceptId, title: Title }),
  z.strictObject({ op: z.literal('rename-lesson'), lessonId: LessonId, title: Title }),
  z.strictObject({ op: z.literal('set-minutes'), lessonId: LessonId, minutes: LessonSchema.shape.minutes }),
  z.strictObject({ op: z.literal('move-lesson'), lessonId: LessonId, toModuleId: ConceptId, index: Index }),
  z.strictObject({ op: z.literal('move-module'), moduleId: ConceptId, index: Index }),
  z.strictObject({ op: z.literal('delete-lesson'), lessonId: LessonId }),
  z.strictObject({ op: z.literal('delete-module'), moduleId: ConceptId }),
])
export const LearnerOpsSchema = z.array(LearnerOpSchema).min(1)
export type LearnerOp = z.infer<typeof LearnerOpSchema>

/** blueprints 表的键（per-record 键不允许冒号）。 */
export function blueprintKey(goalId: string, rev: number): string {
  return `${goalId}-r${rev}`
}

/* -------------------------------------------------------------- evidence */

/**
 * 共用的证据形状。第一版只有 probe 一种来源；以后的练习（checks）也产出它，
 * `derive` 只读 Evidence，加练习时不用改状态逻辑。
 */
export interface Evidence {
  readonly source: 'probe'
  readonly id: string
  readonly conceptIds: readonly string[]
  readonly kind: ProbeKind
  readonly verdict: Verdict
  /** self-rate 题：只算自述。 */
  readonly selfReport: boolean
  readonly question: string
  readonly answer: Answer
  readonly reason: string
  readonly choiceDowngraded?: true
  /** verdict 为 misconception 时，导师写下的具体误解（M1）。 */
  readonly misconception?: string
  readonly at: string
}
