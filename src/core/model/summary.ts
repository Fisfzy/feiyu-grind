/**
 * 给模型看的精简状态摘要与工具返回值 `next` 提示（纯函数）。
 */
import { requiresLesson } from './blueprint.js'
import type { GoalView } from './derive.js'
import { topologicalOrder } from './graph.js'
import { INTAKE_FIELDS, MIN_PROBES } from './schema.js'

/** 每个工具返回值里附带的一句话下一步提示。 */
export function nextHint(view: GoalView): string {
  if (view.phase === 'confirmed') {
    return 'Blueprint is confirmed by the learner. Do not modify intake or ask diagnostic probes. If the learner asks to start a lesson, say honestly in one sentence that lesson-by-lesson teaching is not available yet, and offer to answer questions in ordinary chat.'
  }
  const pending = view.unjudgedProbe ? `Call tutor_judge for ${view.unjudgedProbe.id} first. ` : ''
  if (view.phase === 'ready-for-blueprint') {
    return `Diagnosis is complete (${view.diagnosisCompleteReason ?? 'done'}). ${pending}Summarize the diagnosis, then call tutor_blueprint (expectedRev: 0) in this same turn.`
  }
  if (view.phase === 'blueprint-draft') {
    const rev = view.blueprint!.latestRev
    return `${pending}Only if the learner requests changes, read the latest draft with tutor_state and call tutor_blueprint (expectedRev: ${rev}, basedOnRev: ${rev}). Otherwise stop and wait.`
  }
  if (view.pendingProbe !== null) {
    return `Waiting for learner answer to probe ${view.pendingProbe.id}. Do not ask another question; stop and wait.`
  }
  if (view.unjudgedProbe !== null) {
    return `Learner answered probe ${view.unjudgedProbe.id}. Call tutor_judge with that probeId before asking another question.`
  }
  if (view.phase === 'intake') {
    return view.missingIntake.includes('background')
      ? 'Ask for background in ordinary chat (at most two brief questions). Record what the learner shares with tutor_intake and proceed to the map when they reply. Optional fields can wait.'
      : 'Background is already recorded. Build the initial map with tutor_map (expectedRev: 0), then ask the first question with tutor_ask.'
  }
  if (view.nextFocus !== null) {
    return `Call tutor_ask for concept "${view.nextFocus.conceptId}" (${view.nextFocus.label}; reason: ${view.nextFocus.reason}).`
  }
  if (view.concepts.every((concept) => concept.archived)) {
    return 'Add active concepts with tutor_map before asking the next question.'
  }
  return `Call tutor_ask to check a new aspect of an active concept. All-covered requires at least ${MIN_PROBES} answered questions.`
}

/** 诊断中连续多少个有学习者发言的回合结束且未调用 tutor_* 时触发提醒。 */
export const TUTOR_SILENT_THRESHOLD = 3

function selfReportSnippet(text: string): string {
  const excerpt = text.replace(/\s+/g, ' ').trim()
  return excerpt.length > 200 ? `${excerpt.slice(0, 200)}…` : excerpt
}

/** 放进 systemPrompt.context 的精简状态摘要（每步刷新，只保留最近 3 题防膨胀）。 */
export function formatContextSummary(
  view: GoalView,
  options?: { readonly silentTurnCount?: number },
): string {
  const lines: string[] = [
    '[Diagnostic Tutor State]',
    `Goal (${view.goal.id}, learner self-report): ${JSON.stringify(selfReportSnippet(view.goal.text))}`,
    `Locale: ${view.goal.locale} | Phase: ${view.phase} | Probes: ${view.probeCount}/${view.maxProbes} | Map rev: ${view.mapRev}`,
  ]
  const intake = INTAKE_FIELDS.flatMap((field) => {
    const report = view.goal.intake[field]
    if (report === undefined) return []
    const budget = field === 'timeBudget' && (view.phase === 'ready-for-blueprint' || view.phase === 'blueprint-draft')
    return [`${field}: ${JSON.stringify(budget ? report.text : selfReportSnippet(report.text))}`]
  })
  lines.push(`Self-reports are not mastery evidence.${intake.length > 0 ? ` Recorded intake: ${intake.join(', ')}` : ''}`)
  if (view.tutorSilent) {
    const count = options?.silentTurnCount ?? TUTOR_SILENT_THRESHOLD
    lines.push(
      `${count} learner turns ended without any tutor_* tool call; resume the protocol: call tutor_state, then judge or ask.`,
    )
  }
  if (view.missingIntake.length > 0) {
    lines.push(`Missing self-report intake: ${view.missingIntake.join(', ')}`)
  }
  if (view.pendingProbe !== null) {
    lines.push(`Pending unanswered probe: ${view.pendingProbe.id} (#${view.pendingProbe.seq}, ${view.pendingProbe.kind}) — "${view.pendingProbe.question}"`)
  }
  if (view.unjudgedProbe !== null) {
    const answerText = view.unjudgedProbe.answer?.text ?? ''
    const snippet = answerText.length > 200 ? `${answerText.slice(0, 200)}…` : answerText
    lines.push(
      `Answered probe awaiting tutor_judge: ${view.unjudgedProbe.id} (#${view.unjudgedProbe.seq}, via ${view.unjudgedProbe.answer?.via ?? 'chat'}) — learner answer: ${JSON.stringify(snippet)}`,
    )
  }
  if (view.nextFocus !== null) {
    lines.push(`Recommended nextFocus: ${view.nextFocus.conceptId} (${view.nextFocus.label}) [${view.nextFocus.reason}]`)
  }
  const active = view.concepts.filter((c) => !c.archived)
  if (active.length > 0) {
    lines.push(
      `Concepts (${active.length}): ${active
        .map((c) => {
          const blocked =
            c.blockedBy !== undefined && c.blockedBy.length > 0 ? `,blocked:${c.blockedBy.join('+')}` : ''
          return `${c.id}=${c.status}(${c.probeCount}${blocked})`
        })
        .join(', ')}`,
    )
  }
  if (view.phase === 'ready-for-blueprint') {
    const required = topologicalOrder(active, view.edges)
      .filter(c => requiresLesson(c.status)).map(c => `${c.id}=${c.status}`)
    lines.push(`Required lesson coverage (prerequisites first): ${required.join(', ') || 'none'}`)
  }
  if (view.phase === 'blueprint-draft' && view.blueprint) {
    const { latest, warnings } = view.blueprint
    const marker = latest.author === 'learner' ? ' (learner edits)' : latest.author === 'fallback' ? ' (program-generated skeleton)' : ''
    lines.push(`Latest blueprint rev: ${latest.rev} | author: ${latest.author}${marker} | warnings: ${warnings.length} | changeNote: ${JSON.stringify(latest.changeNote)}`)
  }
  const recent = view.probes.slice(-3)
  if (recent.length > 0) {
    lines.push('Recent probes:')
    for (const probe of recent) {
      const state =
        probe.judgment !== undefined
          ? `verdict=${probe.judgment.verdict}`
          : probe.answer !== undefined
            ? `answered(${probe.answer.via}), unjudged`
            : 'unanswered'
      lines.push(`- #${probe.seq} ${probe.id} [${probe.conceptIds.join(',')}] (${probe.kind}): ${state}`)
    }
  }
  lines.push(`Next: ${nextHint(view)}`)
  return lines.join('\n')
}
