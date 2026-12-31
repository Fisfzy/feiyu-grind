/**
 * 全仓唯一的派生模块：知识点掌握状态、阶段、待答/待判问题、下一题建议。
 *
 * - 纯函数，不依赖宿主或 React。
 * - 掌握状态永远从真实记录的证据计算，不出现任何百分比。
 * - self-rate 和 choice 题的 `solid` 分别按 `claimed` 和 `partial` 算。
 */
import { type BlueprintView,blueprintView } from './blueprint.js'
import { topologicalOrder } from './graph.js'
import type { Blueprint, ConceptMap, ConceptStatus, Edge, Evidence, Goal, IntakeField, Probe } from './schema.js'
import { INTAKE_FIELDS, MAX_PROBES, MIN_PROBES, normalizeJudgment } from './schema.js'

export type { BlueprintView } from './blueprint.js'
export { hasCycle, topologicalOrder } from './graph.js'
export type { ConceptStatus } from './schema.js'
export { formatContextSummary, nextHint, TUTOR_SILENT_THRESHOLD } from './summary.js'

export type GoalPhase =
  | 'intake'
  | 'diagnosing'
  | 'ready-for-blueprint'
  | 'blueprint-draft'
  | 'confirmed'

export type DiagnosisCompleteReason = 'learner-ended' | 'max-probes' | 'all-covered'

export interface ConceptView {
  readonly id: string
  readonly label: string
  readonly summary?: string
  readonly archived?: boolean
  readonly status: ConceptStatus
  readonly probeCount: number
  readonly evidence: readonly Evidence[]
  readonly needsMisconceptionFollowUp?: true
  /**
   * 这个知识点没有证据、但它的（直接或间接）前置已经判成 gap 时，列出那些前置的 id（M1）。
   * 只标出暂不测的原因，status 仍按证据计算。
   */
  readonly blockedBy?: readonly string[]
}

export interface NextFocus {
  readonly conceptId: string
  readonly label: string
  readonly reason: 'follow-up-partial' | 'follow-up-misconception' | 'gap-prerequisite' | 'next-unprobed' | 'everyday-check'
}

export interface GoalView {
  readonly goal: Goal
  readonly blueprint: BlueprintView | null
  readonly phase: GoalPhase
  readonly missingIntake: readonly IntakeField[]
  readonly mapRev: number
  readonly concepts: readonly ConceptView[]
  readonly edges: readonly Edge[]
  readonly probes: readonly Probe[]
  readonly pendingProbe: Probe | null
  readonly unjudgedProbe: Probe | null
  readonly probeCount: number
  readonly maxProbes: number
  readonly diagnosisComplete: boolean
  readonly diagnosisCompleteReason?: DiagnosisCompleteReason
  readonly nextFocus: NextFocus | null
  /** 诊断中连续多个学习者回合结束且未调用 tutor_* 工具时为 true（M1，白板据此如实提示）。 */
  readonly tutorSilent?: boolean
}

/** 从已作答且已判断的 probe 投影出共用 Evidence 列表（按题号顺序）。 */
export function evidenceFromProbes(probes: readonly Probe[]): Evidence[] {
  const ordered = [...probes].sort((a, b) => a.seq - b.seq)
  const items: Evidence[] = []
  for (const probe of ordered) {
    if (probe.answer === undefined || probe.judgment === undefined) continue
    const { verdict, reason, misconception, choiceDowngraded, at } = normalizeJudgment(probe.kind, probe.judgment)
    items.push({
      source: 'probe',
      id: probe.id,
      conceptIds: probe.conceptIds,
      kind: probe.kind,
      verdict,
      selfReport: probe.kind === 'self-rate' || verdict === 'claimed',
      question: probe.question,
      answer: probe.answer,
      reason,
      ...(choiceDowngraded ? { choiceDowngraded } : {}),
      ...(misconception !== undefined && misconception.length > 0 ? { misconception } : {}),
      at,
    })
  }
  return items
}

/** 真实误解保留到后续真实 solid，自述永远不当成 shown。 */
export function deriveConceptStatus(evidence: readonly Evidence[]): ConceptStatus {
  const real = evidence.filter((item) => !item.selfReport).map((item) => item.verdict)
    .filter((verdict) => verdict !== 'claimed' && verdict !== 'skipped')
  if (real.findLast((verdict) => verdict === 'solid' || verdict === 'misconception') === 'misconception') {
    return 'misconception'
  }
  const latestReal = real.at(-1)
  if (latestReal !== undefined) return latestReal === 'solid' ? 'shown' : latestReal

  const selfReports = evidence.filter((item) => item.verdict !== 'skipped')
  const latestSelf = selfReports[selfReports.length - 1]
  if (latestSelf === undefined) return 'unprobed'
  if (latestSelf.verdict === 'solid' || latestSelf.verdict === 'claimed') return 'claimed'
  if (latestSelf.verdict === 'partial') return 'partial'
  if (latestSelf.verdict === 'gap') return 'gap'
  if (latestSelf.verdict === 'misconception') return 'misconception'
  return 'unprobed'
}

/** 找出当前尚未捕获到学习者回答的那道题（按协议最多一道）。 */
export function findPendingProbe(probes: readonly Probe[]): Probe | null {
  const ordered = [...probes].sort((a, b) => a.seq - b.seq)
  return ordered.find((p) => p.answer === undefined) ?? null
}

/** 找出已捕获回答但导师尚未判断的那道题。 */
export function findUnjudgedProbe(probes: readonly Probe[]): Probe | null {
  const ordered = [...probes].sort((a, b) => a.seq - b.seq)
  return ordered.find((p) => p.answer !== undefined && p.judgment === undefined) ?? null
}

/** 缺哪些自述字段。 */
export function missingIntakeFields(goal: Goal): IntakeField[] {
  return INTAKE_FIELDS.filter((field) => field !== 'goal' && goal.intake[field] === undefined)
}

/** 首次记下误解的题只需复测其中一个知识点。解除误解仍逐个知识点看真实 solid。 */
function pendingMisconceptionFollowUps(evidence: readonly Evidence[]): Set<string> {
  const unresolved = new Set<string>()
  let pending: (readonly string[])[] = []
  for (const { conceptIds, verdict, selfReport } of evidence) {
    if (selfReport) continue
    pending = pending.filter((group) => !group.some((id) => conceptIds.includes(id)))
    if (verdict === 'misconception' && !conceptIds.some((id) => unresolved.has(id))) {
      pending.push(conceptIds)
    }
    for (const id of conceptIds) {
      if (verdict === 'solid') unresolved.delete(id)
      if (verdict === 'misconception') unresolved.add(id)
    }
  }
  return new Set(pending.flat())
}

/** 已归档、被前置 gap 阻断，或已有非自评判断（含跳过）且无需再追问误解。 */
export function isConceptCovered(concept: ConceptView): boolean {
  if (concept.archived) return true
  if (concept.blockedBy !== undefined && concept.blockedBy.length > 0) return true
  return !concept.needsMisconceptionFollowUp
    && concept.evidence.some((item) => !item.selfReport || item.verdict === 'skipped')
}

/** 推断无非自评证据、但直接或间接未归档前置已判 gap 的知识点（按拓扑序列出前置 id）。 */
function computeBlockedBy(
  concepts: readonly ConceptView[],
  edges: readonly Edge[],
): Map<string, readonly string[]> {
  const active = concepts.filter((c) => !c.archived)
  const activeById = new Map(active.map((c) => [c.id, c]))
  const topoRank = new Map(topologicalOrder(active, edges).map((c, idx) => [c.id, idx]))
  const prereqsOf = new Map<string, string[]>()
  for (const edge of edges) {
    if (edge.from === edge.to || !activeById.has(edge.from) || !activeById.has(edge.to)) continue
    const list = prereqsOf.get(edge.to)
    if (list === undefined) prereqsOf.set(edge.to, [edge.from])
    else list.push(edge.from)
  }

  const out = new Map<string, readonly string[]>()
  for (const concept of active) {
    if (concept.evidence.some((item) => !item.selfReport)) continue
    const visited = new Set<string>([concept.id])
    const queue = [...(prereqsOf.get(concept.id) ?? [])]
    const gapAncestors: string[] = []
    for (let head = 0; head < queue.length; head += 1) {
      const ancId = queue[head]!
      if (visited.has(ancId)) continue
      visited.add(ancId)
      if (activeById.get(ancId)?.status === 'gap') gapAncestors.push(ancId)
      for (const parentId of prereqsOf.get(ancId) ?? []) {
        if (!visited.has(parentId)) queue.push(parentId)
      }
    }
    if (gapAncestors.length > 0) {
      gapAncestors.sort((a, b) => (topoRank.get(a) ?? 0) - (topoRank.get(b) ?? 0))
      out.set(concept.id, gapAncestors)
    }
  }
  return out
}

function pickNextFocus(
  concepts: readonly ConceptView[],
  edges: readonly Edge[],
  needsMoreAnswers: boolean,
): NextFocus | null {
  const active = concepts.filter((c) => !c.archived)
  if (active.length === 0) return null
  const byId = new Map(active.map((c) => [c.id, c]))

  // 1. 优先追问还没复测的真实误解，其次考虑只问过一次的部分会或自评误解。
  const misconception = active.find((concept) => concept.needsMisconceptionFollowUp)
  if (misconception !== undefined) {
    return { conceptId: misconception.id, label: misconception.label, reason: 'follow-up-misconception' }
  }
  for (const { id, label, status, probeCount, blockedBy, evidence } of active) {
    if (blockedBy !== undefined || probeCount >= 2) continue
    if (status === 'partial') return { conceptId: id, label, reason: 'follow-up-partial' }
    if (status === 'misconception' && evidence.every((item) => item.selfReport)) {
      return { conceptId: id, label, reason: 'follow-up-misconception' }
    }
  }

  // 2. gap 的前置中，只选没有非自评证据、也没被更早的 gap 阻断的知识点。
  for (const edge of edges) {
    const target = byId.get(edge.to)
    const prereq = byId.get(edge.from)
    const prereqBlocked = prereq?.blockedBy !== undefined && prereq.blockedBy.length > 0
    if (
      target?.status === 'gap' &&
      prereq !== undefined &&
      !prereqBlocked &&
      prereq.evidence.every((item) => item.selfReport)
    ) {
      return {
        conceptId: prereq.id,
        label: prereq.label,
        reason: 'gap-prerequisite',
      }
    }
  }

  // 3. 按拓扑序找下一个未用真实题探过的知识点
  const ordered = topologicalOrder(active, edges)
  const untested = ordered.find((concept) => !isConceptCovered(concept))
  if (untested !== undefined) {
    return { conceptId: untested.id, label: untested.label, reason: 'next-unprobed' }
  }

  // 4. 问题还不够时，从最浅的前置层选一个被阻断的知识点。
  const blocked = needsMoreAnswers ? ordered.find((concept) => concept.blockedBy !== undefined) : undefined
  return blocked === undefined ? null : { conceptId: blocked.id, label: blocked.label, reason: 'everyday-check' }
}

/** 汇总目标、地图、题目与大纲，算出全仓唯一的 GoalView。 */
export function deriveGoalView(input: {
  readonly goal: Goal
  readonly map: ConceptMap | undefined
  readonly probes: readonly Probe[]
  readonly blueprints?: readonly Blueprint[]
  readonly maxProbes?: number
}): GoalView {
  const maxProbes = input.maxProbes ?? MAX_PROBES
  const sortedProbes = input.probes.map((probe) => {
    if (probe.judgment === undefined) return probe
    const judgment = normalizeJudgment(probe.kind, probe.judgment)
    return judgment === probe.judgment ? probe : { ...probe, judgment }
  }).sort((a, b) => a.seq - b.seq)
  const allEvidence = evidenceFromProbes(sortedProbes)
  const pendingFollowUps = pendingMisconceptionFollowUps(allEvidence)
  const rawConcepts = input.map?.concepts ?? []
  const edges = input.map?.edges ?? []

  const baseConcepts: ConceptView[] = rawConcepts.map((concept) => {
    const evidence = allEvidence.filter((e) => e.conceptIds.includes(concept.id))
    const probeCount = sortedProbes.filter((p) => p.conceptIds.includes(concept.id)).length
    return {
      id: concept.id,
      label: concept.label,
      ...(concept.summary === undefined ? {} : { summary: concept.summary }),
      ...(concept.archived === undefined ? {} : { archived: concept.archived }),
      status: deriveConceptStatus(evidence),
      ...(pendingFollowUps.has(concept.id) ? { needsMisconceptionFollowUp: true } : {}),
      probeCount,
      evidence,
    }
  })

  const blockedByMap = computeBlockedBy(baseConcepts, edges)
  const concepts: ConceptView[] = baseConcepts.map((c) => {
    const blockedBy = blockedByMap.get(c.id)
    return blockedBy === undefined ? c : { ...c, blockedBy }
  })

  const activeConcepts = concepts.filter((c) => !c.archived)
  const pendingProbe = findPendingProbe(sortedProbes)
  const unjudgedProbe = findUnjudgedProbe(sortedProbes)
  const needsMoreAnswers = sortedProbes.filter((probe) => probe.answer !== undefined).length < MIN_PROBES

  let diagnosisCompleteReason: DiagnosisCompleteReason | undefined
  if (input.goal.diagnosisEndedByLearner) {
    diagnosisCompleteReason = 'learner-ended'
  } else if (sortedProbes.length >= maxProbes && pendingProbe === null && unjudgedProbe === null) {
    diagnosisCompleteReason = 'max-probes'
  } else if (
    !needsMoreAnswers &&
    activeConcepts.length > 0 &&
    pendingProbe === null &&
    unjudgedProbe === null &&
    activeConcepts.every(isConceptCovered)
  ) {
    diagnosisCompleteReason = 'all-covered'
  }
  const diagnosisComplete = diagnosisCompleteReason !== undefined

  const hasBlueprint = (input.blueprints?.length ?? 0) > 0
  let phase: GoalPhase
  if (input.goal.confirmedBlueprintRev !== undefined) {
    phase = 'confirmed'
  } else if (hasBlueprint) {
    phase = 'blueprint-draft'
  } else if (diagnosisComplete) {
    phase = 'ready-for-blueprint'
  } else if (activeConcepts.length > 0 || sortedProbes.length > 0) {
    phase = 'diagnosing'
  } else {
    phase = 'intake'
  }

  const nextFocus = phase === 'diagnosing' ? pickNextFocus(concepts, edges, needsMoreAnswers) : null

  return {
    goal: input.goal,
    blueprint: blueprintView(input.blueprints ?? [], input.goal, { concepts, edges }),
    phase,
    missingIntake: missingIntakeFields(input.goal),
    mapRev: input.map?.rev ?? 0,
    concepts,
    edges,
    probes: sortedProbes,
    pendingProbe: diagnosisComplete ? null : pendingProbe,
    unjudgedProbe,
    probeCount: sortedProbes.length,
    maxProbes,
    diagnosisComplete,
    ...(diagnosisCompleteReason === undefined ? {} : { diagnosisCompleteReason }),
    nextFocus,
  }
}
