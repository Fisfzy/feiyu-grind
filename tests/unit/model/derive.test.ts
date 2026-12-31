import { describe, expect, it } from 'vitest'

import {
  deriveConceptStatus,
  deriveGoalView,
  evidenceFromProbes,
  formatContextSummary,
  hasCycle,
  isConceptCovered,
  nextHint,
} from '../../../src/core/model/derive.js'
import type { ConceptMap, Goal, Probe } from '../../../src/core/model/schema.js'

const NOW = '2026-12-10T10:00:00.000Z'

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    v: 1,
    id: 'g-1',
    text: 'Learn HTTP caching',
    locale: 'zh',
    createdAt: NOW,
    intake: {},
    diagnosisEndedByLearner: false,
    ...overrides,
  }
}

function makeMap(concepts: ConceptMap['concepts'], edges: ConceptMap['edges'] = []): ConceptMap {
  return { v: 1, goalId: 'g-1', rev: 1, concepts, edges, updatedAt: NOW }
}

function makeProbe(overrides: Partial<Probe> = {}): Probe {
  return {
    v: 1,
    id: 'p-1',
    goalId: 'g-1',
    seq: 1,
    sessionId: 'sess-1',
    conceptIds: ['cache-control'],
    kind: 'explain',
    question: 'What does max-age do?',
    intent: 'Check freshness understanding',
    askedAt: NOW,
    ...overrides,
  }
}

function resequence(probe: Probe, seq: number): Probe {
  return { ...probe, id: `p-${seq}`, seq }
}

describe('deriveConceptStatus & evidenceFromProbes', () => {
  it('returns unprobed when no judged answers exist, and never uses percentages', () => {
    const unanswered = makeProbe()
    const answeredOnly = makeProbe({ answer: { text: '60 seconds', via: 'chat', at: NOW } })
    expect(evidenceFromProbes([unanswered, answeredOnly])).toEqual([])
    expect(deriveConceptStatus([])).toBe('unprobed')
  })

  it('maps self-rate solid to claimed, never shown, until real evidence arrives', () => {
    const selfRate = makeProbe({
      id: 'p-self',
      seq: 1,
      kind: 'self-rate',
      answer: { text: 'I know it well', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Learner claims fluency', at: NOW },
    })
    const ev1 = evidenceFromProbes([selfRate])
    expect(ev1[0]?.verdict).toBe('claimed')
    expect(deriveConceptStatus(ev1)).toBe('claimed')

    const real = makeProbe({
      id: 'p-real',
      seq: 2,
      kind: 'explain',
      answer: { text: 'Browser reuses response for 60s', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Accurate explanation', at: NOW },
    })
    expect(deriveConceptStatus(evidenceFromProbes([selfRate, real]))).toBe('shown')
  })

  it('treats historical choice solid judgments as partial in the view and evidence', () => {
    const probe = makeProbe({
      kind: 'choice',
      answer: { text: '60 seconds', via: 'card', option: 0, at: NOW },
      judgment: { verdict: 'solid', reason: 'Selected the correct option', at: NOW },
    })
    const map = makeMap([{ id: 'cache-control', label: 'Cache-Control' }])
    const view = deriveGoalView({ goal: makeGoal(), map, probes: [probe] })

    expect(view.probes[0]?.judgment).toMatchObject({ verdict: 'partial', choiceDowngraded: true })
    expect(evidenceFromProbes([probe])[0]).toMatchObject({ verdict: 'partial', choiceDowngraded: true, selfReport: false })
    expect(view.concepts[0]?.status).toBe('partial')
    expect(probe.judgment?.verdict).toBe('solid')
  })

  it('keeps a real misconception through partial, gap, and self-rate solid until a real solid', () => {
    const p1 = makeProbe({
      id: 'p-1',
      seq: 1,
      answer: { text: 'a', via: 'chat', at: NOW },
      judgment: { verdict: 'partial', reason: 'half right', at: NOW },
    })
    const p2 = makeProbe({
      id: 'p-2',
      seq: 2,
      answer: { text: 'b', via: 'chat', at: NOW },
      judgment: { verdict: 'misconception', reason: 'confused with cookies', at: NOW },
    })
    const p3 = makeProbe({
      id: 'p-3',
      seq: 3,
      answer: { text: 'c', via: 'chat', at: NOW },
      judgment: { verdict: 'partial', reason: 'half right', at: NOW },
    })
    const gap = makeProbe({ ...p1, id: 'p-gap', seq: 4, judgment: { verdict: 'gap', reason: 'missed', at: NOW } })
    const solid = makeProbe({ ...p1, id: 'p-solid', seq: 5, judgment: { verdict: 'solid', reason: 'clear', at: NOW } })
    const selfRate = makeProbe({ ...solid, id: 'p-self', seq: 6, kind: 'self-rate' })
    expect(deriveConceptStatus(evidenceFromProbes([p1]))).toBe('partial')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2]))).toBe('misconception')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2, p3]))).toBe('misconception')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2, gap]))).toBe('misconception')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2, selfRate]))).toBe('misconception')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2, p3, solid]))).toBe('shown')
    expect(deriveConceptStatus(evidenceFromProbes([p1, p2, solid, { ...gap, seq: 6 }]))).toBe('gap')
  })

  it('carries judgment.misconception into Evidence.misconception when present', () => {
    const withMis = makeProbe({
      id: 'p-mis',
      seq: 1,
      answer: { text: 'max-age is milliseconds', via: 'chat', at: NOW },
      judgment: {
        verdict: 'misconception',
        reason: 'Confused seconds with milliseconds',
        misconception: 'Believes Cache-Control max-age uses milliseconds instead of seconds',
        at: NOW,
      },
    })
    const withoutMis = makeProbe({
      id: 'p-ok',
      seq: 2,
      answer: { text: '60 seconds', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Accurate', at: NOW },
    })

    const evidence = evidenceFromProbes([withMis, withoutMis])
    expect(evidence[0]?.misconception).toBe(
      'Believes Cache-Control max-age uses milliseconds instead of seconds',
    )
    expect(evidence[1]?.misconception).toBeUndefined()
  })
})

describe('blockedBy prerequisite inference and tutorSilent summary', () => {
  it('checks the nearest blocked concepts until five answers on an eleven-concept prerequisite chain', () => {
    const ids = [
      'http-requests', 'cache-reuse', 'browser-cache', 'refresh', 'freshness', 'cache-control',
      'revalidation', 'validators', 'not-modified', 'shared-cache', 'cache-invalidation',
    ]
    const map = makeMap(
      ids.map((id) => ({ id, label: id })).reverse(),
      ids.slice(1).map((to, index) => ({ from: ids[index]!, to })),
    )
    const goal = makeGoal()
    const probes = ids.slice(0, 5).map((id, index) => resequence(makeProbe({
      conceptIds: [id],
      answer: { text: index === 0 ? 'No idea' : 'It can use the saved copy', via: 'chat', at: NOW },
      judgment: { verdict: index === 0 ? 'gap' : 'solid', reason: 'Judged the captured answer', at: NOW },
    }), index + 1))

    for (let answered = 1; answered < 5; answered += 1) {
      const view = deriveGoalView({ goal, map, probes: probes.slice(0, answered) })
      expect(view.phase).toBe('diagnosing')
      expect(view.diagnosisComplete).toBe(false)
      expect(view.nextFocus).toMatchObject({ conceptId: ids[answered], reason: 'everyday-check' })
      const blocked = view.concepts.filter((concept) => concept.blockedBy !== undefined)
      expect(blocked.map((concept) => concept.id).reverse()).toEqual(ids.slice(answered))
      expect(blocked.every((concept) => concept.status === 'unprobed')).toBe(true)
      expect(blocked.every((concept) => concept.blockedBy?.join() === 'http-requests')).toBe(true)
    }

    const fifth = probes[4]!
    for (const incomplete of [{ ...fifth, answer: undefined, judgment: undefined }, { ...fifth, judgment: undefined }]) {
      const view = deriveGoalView({ goal, map, probes: [...probes.slice(0, 4), incomplete] })
      expect(view.diagnosisComplete).toBe(false)
    }

    const completed = deriveGoalView({ goal, map, probes })
    expect(completed).toMatchObject({ phase: 'ready-for-blueprint', diagnosisComplete: true, diagnosisCompleteReason: 'all-covered', nextFocus: null })
    expect(completed.concepts.find((concept) => concept.id === 'cache-reuse')?.status).toBe('shown')
    expect(completed.concepts.filter((concept) => concept.blockedBy !== undefined)).toHaveLength(6)

    const summary = formatContextSummary(deriveGoalView({ goal, map, probes: probes.slice(0, 1) }))
    expect(summary).toContain('Recommended nextFocus: cache-reuse (cache-reuse) [everyday-check]')
    expect(summary).toContain('cache-invalidation=unprobed(0,blocked:http-requests)')
    expect(summary).not.toMatch(/\d+%/)
  })

  it('does not block concepts with non-self-report evidence, but still blocks self-rated claimed concepts', () => {
    const map = makeMap(
      [
        { id: 'js-closures', label: 'JS Closures' },
        { id: 'react-hooks', label: 'React Hooks' },
        { id: 'custom-hooks', label: 'Custom Hooks' },
      ],
      [
        { from: 'js-closures', to: 'react-hooks' },
        { from: 'react-hooks', to: 'custom-hooks' },
      ],
    )
    const gapClosures = makeProbe({
      id: 'p-1',
      seq: 1,
      conceptIds: ['js-closures'],
      answer: { text: 'dunno', via: 'chat', at: NOW },
      judgment: { verdict: 'gap', reason: 'No knowledge of closures', at: NOW },
    })
    const claimedHooks = makeProbe({
      id: 'p-2',
      seq: 2,
      conceptIds: ['react-hooks'],
      kind: 'self-rate',
      answer: { text: 'I use hooks daily', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Self-reported', at: NOW },
    })
    const realCustom = makeProbe({
      id: 'p-3',
      seq: 3,
      conceptIds: ['custom-hooks'],
      kind: 'explain',
      answer: { text: 'Extracts stateful logic with use* prefix', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Clear explanation', at: NOW },
    })

    const view = deriveGoalView({
      goal: makeGoal(),
      map,
      probes: [gapClosures, claimedHooks, realCustom],
    })
    const hooks = view.concepts.find((c) => c.id === 'react-hooks')
    const custom = view.concepts.find((c) => c.id === 'custom-hooks')

    expect(hooks?.status).toBe('claimed')
    expect(hooks?.blockedBy).toEqual(['js-closures'])
    expect(custom?.status).toBe('shown')
    expect(custom?.blockedBy).toBeUndefined()

    const summary = formatContextSummary(view)
    expect(summary).toContain('react-hooks=claimed(1,blocked:js-closures)')
  })

  it('lists multiple gap prerequisites in topological order and makes rule 2 skip blocked prerequisites', () => {
    const map = makeMap(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'd', label: 'D' },
        { id: 'c', label: 'C' },
        { id: 'e', label: 'E' },
      ],
      [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'd', to: 'c' },
        { from: 'c', to: 'e' },
      ],
    )
    const gapA = makeProbe({
      id: 'p-a',
      seq: 1,
      conceptIds: ['a'],
      answer: { text: 'no', via: 'chat', at: NOW },
      judgment: { verdict: 'gap', reason: 'Gap on A', at: NOW },
    })
    const gapC = makeProbe({
      id: 'p-c',
      seq: 2,
      conceptIds: ['c'],
      answer: { text: 'no', via: 'chat', at: NOW },
      judgment: { verdict: 'gap', reason: 'Gap on C', at: NOW },
    })

    const view = deriveGoalView({ goal: makeGoal(), map, probes: [gapA, gapC] })
    expect(view.phase).toBe('diagnosing')
    // b is blocked by a, so rule 2 skips b and selects unblocked prerequisite d of gap c
    expect(view.concepts.find((x) => x.id === 'b')?.blockedBy).toEqual(['a'])
    expect(view.concepts.find((x) => x.id === 'e')?.blockedBy).toEqual(['a', 'c'])
    expect(view.nextFocus).toEqual({
      conceptId: 'd',
      label: 'D',
      reason: 'gap-prerequisite',
    })
  })

  it('checks a self-rated prerequisite of a gap but moves on after the learner skips its real probe', () => {
    const goal = makeGoal()
    const map = makeMap(
      [{ id: 'base', label: 'Base' }, { id: 'mid', label: 'Mid' }, { id: 'other', label: 'Other' }],
      [{ from: 'base', to: 'mid' }],
    )
    const gap = makeProbe({
      conceptIds: ['mid'], answer: { text: 'No idea', via: 'chat', at: NOW },
      judgment: { verdict: 'gap', reason: 'Unknown', at: NOW },
    })
    const claimed = resequence(makeProbe({
      conceptIds: ['base'], kind: 'self-rate', answer: { text: 'I know it', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Self-reported', at: NOW },
    }), 2)
    const skipped = resequence(makeProbe({
      conceptIds: ['base'], answer: { text: 'Skip', via: 'chat', at: NOW },
      judgment: { verdict: 'skipped', reason: 'Declined', at: NOW },
    }), 3)
    for (const probes of [[gap], [gap, claimed]]) {
      expect(deriveGoalView({ goal, map, probes }).nextFocus).toMatchObject({ conceptId: 'base', reason: 'gap-prerequisite' })
      const after = deriveGoalView({ goal, map, probes: [...probes, skipped] })
      expect(after.nextFocus).toMatchObject({ conceptId: 'other', reason: 'next-unprobed' })
    }
  })

  it('adds protocol resume reminder to summary when tutorSilent is true', () => {
    const map = makeMap([{ id: 'http-headers', label: 'HTTP Headers' }])
    const view = deriveGoalView({ goal: makeGoal(), map, probes: [] })
    const silentSummary = formatContextSummary({ ...view, tutorSilent: true }, { silentTurnCount: 4 })
    expect(silentSummary).toContain(
      '4 learner turns ended without any tutor_* tool call; resume the protocol: call tutor_state, then judge or ask.',
    )

    const normalSummary = formatContextSummary(view)
    expect(normalSummary).not.toContain('without any tutor_* tool call')
  })
})

describe('deriveGoalView phases, pending/unjudged probes, and nextFocus', () => {
  const directives = { id: 'cache-control-directives', label: 'Cache-Control directives' }
  const etag = { id: 'etag-validation', label: 'ETag validation' }
  const directiveProbe = makeProbe({
    conceptIds: [directives.id],
    question: 'What does no-cache mean?',
    answer: { text: 'It prevents storage just like no-store.', via: 'chat', at: NOW },
    judgment: { verdict: 'misconception', reason: 'Equates the directives', misconception: 'no-cache equals no-store', at: NOW },
  })
  const jointProbe = makeProbe({
    conceptIds: [directives.id, etag.id], kind: 'predict',
    question: 'What happens on the next request if a response has no-cache and an ETag?',
    answer: { text: 'It has to download everything again because no-cache forbids storage.', via: 'chat', at: NOW },
    judgment: { verdict: 'misconception', reason: 'Rules out reuse', misconception: 'no-cache forbids storage', at: NOW },
  })

  it('counts the halfway learner’s Q5 on Cache-Control and ETag as the follow-up to Q4 for both concepts', () => {
    const goal = makeGoal()
    const purpose = { id: 'http-cache-purpose', label: 'HTTP cache purpose' }
    const map = makeMap([purpose, directives, etag])
    const first = makeProbe({
      conceptIds: [purpose.id],
      question: 'Why can a cached response be faster?',
      answer: { text: 'Reusing a response saves an origin request.', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Explains reuse', at: NOW },
    })
    const partial = makeProbe({
      conceptIds: [etag.id],
      question: 'What happens when an ETag check returns 304?',
      answer: { text: 'I am unsure how the browser uses the old content after a 304.', via: 'chat', at: NOW },
      judgment: { verdict: 'partial', reason: 'Unclear about reuse', at: NOW },
    })
    const earlier = [first, resequence(partial, 2), resequence(partial, 3)]
    const question4 = resequence(directiveProbe, 4)
    const question5 = resequence(jointProbe, 5)
    const after4 = deriveGoalView({ goal, map, probes: [...earlier, question4] })
    expect(after4.nextFocus).toMatchObject({ conceptId: directives.id, reason: 'follow-up-misconception' })
    const after5 = deriveGoalView({ goal, map, probes: [question5, question4, ...earlier] })
    expect(after5.concepts.map((c) => c.status)).toEqual(['shown', 'misconception', 'misconception'])
    expect(isConceptCovered(after5.concepts[2]!)).toBe(true)
    expect(after5).toMatchObject({ phase: 'ready-for-blueprint', diagnosisCompleteReason: 'all-covered', nextFocus: null })

    // ETag may also appear for the first time on the follow-up while other concepts remain untested.
    const reversed = { ...jointProbe, conceptIds: [etag.id, directives.id] }
    const ongoing = deriveGoalView({ goal, map, probes: [directiveProbe, resequence(reversed, 2)] })
    expect(ongoing.nextFocus).toMatchObject({ conceptId: purpose.id, reason: 'next-unprobed' })
  })

  it('counts one follow-up for the entire joint probe that first revealed a misconception', () => {
    const goal = makeGoal()
    const map = makeMap([directives, etag])
    const initial = deriveGoalView({ goal, map, probes: [jointProbe] })
    expect(initial.concepts.map(isConceptCovered)).toEqual([false, false])
    expect(initial.nextFocus).toMatchObject({ conceptId: directives.id, reason: 'follow-up-misconception' })

    const followUp = resequence(directiveProbe, 2)
    const after = deriveGoalView({ goal, map, probes: [jointProbe, followUp] })
    expect(after.concepts.map(isConceptCovered)).toEqual([true, true])
    expect(after.concepts.map((c) => c.status)).toEqual(['misconception', 'misconception'])
    expect(after.nextFocus).toBeNull()
  })

  it('ignores self-ratings and resolves only the concept demonstrated on a joint misconception follow-up', () => {
    const goal = makeGoal()
    const other = { id: 'freshness', label: 'Freshness' }
    const map = makeMap([directives, etag, other])
    const separate = resequence(makeProbe({
      conceptIds: [other.id], answer: { text: 'Milliseconds', via: 'chat', at: NOW },
      judgment: { verdict: 'misconception', reason: 'Wrong max-age unit', at: NOW },
    }), 2)
    const self = resequence(makeProbe({
      conceptIds: [etag.id], kind: 'self-rate', answer: { text: 'I know it', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Self-reported', at: NOW },
    }), 3)
    const solid = resequence(makeProbe({
      conceptIds: [etag.id], question: 'How does the browser validate the saved response?',
      answer: { text: 'It sends the ETag in If-None-Match.', via: 'chat', at: NOW },
      judgment: { verdict: 'solid', reason: 'Explains validation', at: NOW },
    }), 4)
    const probes = [jointProbe, separate, self]
    expect(deriveGoalView({ goal, map, probes }).concepts.map(isConceptCovered)).toEqual([false, false, false])
    const after = deriveGoalView({ goal, map, probes: [...probes, solid] })
    expect(after.concepts.map(isConceptCovered)).toEqual([true, true, false])
    expect(after.concepts.map((c) => c.status)).toEqual(['misconception', 'shown', 'misconception'])
    expect(after.nextFocus).toMatchObject({ conceptId: other.id, reason: 'follow-up-misconception' })
  })

  it('preserves the Cache-Control misconception from trial question 4 after the partial verdict on question 5', () => {
    const goal = makeGoal()
    const map = makeMap([
      { id: 'shared-vs-private', label: 'Shared vs private caches' },
      { id: 'cache-control-directives', label: 'Cache-Control directives' },
    ])
    const question4 = makeProbe({
      id: 'p-4', seq: 4, conceptIds: ['cache-control-directives'], kind: 'compare',
      question: 'What do no-cache and no-store each allow?',
      answer: { text: 'Both prevent caching', via: 'chat', at: NOW },
      judgment: { verdict: 'misconception', reason: 'Treats both directives as equivalent', at: NOW },
    })
    const question5 = makeProbe({
      id: 'p-5', seq: 5, conceptIds: ['cache-control-directives', 'shared-vs-private'],
      question: 'What does private mean for caches?',
      answer: { text: 'The browser can still cache it', via: 'chat', at: NOW },
      judgment: { verdict: 'partial', reason: 'Only addresses the browser', at: NOW },
    })
    const earlier = [1, 2, 3].map((seq) => resequence({ ...question5, conceptIds: ['cache-control-directives'] }, seq))
    const after4 = deriveGoalView({ goal, map, probes: [...earlier, question4] })
    expect(after4.nextFocus).toMatchObject({ conceptId: 'cache-control-directives', reason: 'follow-up-misconception' })
    const after5 = deriveGoalView({ goal, map, probes: [question5, question4, ...earlier] })
    expect(after5.concepts.map(({ id, status }) => [id, status])).toEqual([
      ['shared-vs-private', 'partial'],
      ['cache-control-directives', 'misconception'],
    ])
    expect(after5.diagnosisCompleteReason).toBe('all-covered')
    expect(formatContextSummary(after5)).toContain('cache-control-directives=misconception(5)')
  })

  it('follows up a new misconception after earlier probes even if that concept is the last to cover', () => {
    const goal = makeGoal()
    const map = makeMap([{ id: 'cache-control', label: 'Cache-Control' }])
    const partial = makeProbe({
      answer: { text: 'I know it affects caching', via: 'chat', at: NOW },
      judgment: { verdict: 'partial', reason: 'Vague', at: NOW },
    })
    const misconception = makeProbe({
      id: 'p-2', seq: 2,
      answer: { text: 'max-age is milliseconds', via: 'chat', at: NOW },
      judgment: { verdict: 'misconception', reason: 'Learner says milliseconds', at: NOW },
    })
    const probes = [partial, misconception]
    const view = deriveGoalView({ goal, map, probes })
    expect(view.phase).toBe('diagnosing')
    expect(view.nextFocus?.reason).toBe('follow-up-misconception')
    expect(deriveGoalView({ goal, map, probes, maxProbes: 2 }).diagnosisCompleteReason).toBe('max-probes')

    const repeat = { ...misconception, id: 'p-3', seq: 3 }
    const afterFollowUp = deriveGoalView({ goal, map, probes: [...probes, repeat] })
    expect(afterFollowUp.diagnosisComplete).toBe(false)
    expect(afterFollowUp.nextFocus).toBeNull()
    expect(formatContextSummary(afterFollowUp)).toContain('Call tutor_ask to check a new aspect')
    const fiveProbes = [...probes, repeat, resequence(partial, 4), resequence(partial, 5)]
    expect(deriveGoalView({ goal, map, probes: fiveProbes }).diagnosisCompleteReason).toBe('all-covered')
  })

  it('transitions from intake -> diagnosing -> ready-for-blueprint -> confirmed', () => {
    const intakeView = deriveGoalView({ goal: makeGoal(), map: undefined, probes: [] })
    expect(intakeView.phase).toBe('intake')
    expect(intakeView.nextFocus).toBeNull()

    const map = makeMap(
      [
        { id: 'http-headers', label: 'HTTP Headers' },
        { id: 'cache-control', label: 'Cache-Control' },
      ],
      [{ from: 'http-headers', to: 'cache-control' }],
    )
    const diagView = deriveGoalView({ goal: makeGoal(), map, probes: [] })
    expect(diagView.phase).toBe('diagnosing')
    expect(diagView.nextFocus?.conceptId).toBe('http-headers')

    const coveredProbes = [
      makeProbe({
        id: 'p-1',
        seq: 1,
        conceptIds: ['http-headers'],
        answer: { text: 'headers carry metadata', via: 'chat', at: NOW },
        judgment: { verdict: 'solid', reason: 'clear', at: NOW },
      }),
      makeProbe({
        id: 'p-2',
        seq: 2,
        conceptIds: ['cache-control'],
        answer: { text: 'controls freshness', via: 'card', option: 0, at: NOW },
        judgment: { verdict: 'solid', reason: 'correct', at: NOW },
      }),
      ...[3, 4, 5].map((seq) => resequence(makeProbe({
        answer: { text: 'It sets the freshness lifetime', via: 'chat', at: NOW },
        judgment: { verdict: 'solid', reason: 'Correct explanation', at: NOW },
      }), seq)),
    ]
    const readyView = deriveGoalView({ goal: makeGoal(), map, probes: coveredProbes })
    expect(readyView.phase).toBe('ready-for-blueprint')
    expect(readyView.diagnosisComplete).toBe(true)
    expect(readyView.diagnosisCompleteReason).toBe('all-covered')
    const maxedView = deriveGoalView({ goal: makeGoal(), map, probes: coveredProbes, maxProbes: 5 })
    expect(maxedView.diagnosisCompleteReason).toBe('max-probes')
    for (const view of [readyView, maxedView]) {
      expect(nextHint(view)).toMatch(/Summarize.*tutor_blueprint.*expectedRev: 0.*same turn/)
    }

    const endedByLearner = deriveGoalView({
      goal: makeGoal({ diagnosisEndedByLearner: true }),
      map,
      probes: [],
    })
    expect(endedByLearner.phase).toBe('ready-for-blueprint')
    expect(endedByLearner.diagnosisCompleteReason).toBe('learner-ended')

    const confirmed = deriveGoalView({
      goal: makeGoal({ confirmedBlueprintRev: 1 }),
      map,
      probes: coveredProbes,
    })
    expect(confirmed.phase).toBe('confirmed')
  })

  it('tracks pendingProbe (unanswered) vs unjudgedProbe (answered) and prioritizes misconception/gap prereqs', () => {
    const map = makeMap(
      [
        { id: 'base', label: 'Base' },
        { id: 'mid', label: 'Mid' },
      ],
      [{ from: 'base', to: 'mid' }],
    )
    const pending = makeProbe({ id: 'p-open', seq: 1, conceptIds: ['mid'] })
    const viewPending = deriveGoalView({ goal: makeGoal(), map, probes: [pending] })
    expect(viewPending.pendingProbe?.id).toBe('p-open')
    expect(viewPending.unjudgedProbe).toBeNull()
    expect(deriveGoalView({ goal: makeGoal(), map, probes: [pending], maxProbes: 1 }).diagnosisComplete).toBe(false)

    const answered = makeProbe({
      id: 'p-open',
      seq: 1,
      conceptIds: ['mid'],
      answer: { text: 'not sure', via: 'chat', at: NOW },
    })
    const viewUnjudged = deriveGoalView({ goal: makeGoal(), map, probes: [answered] })
    expect(viewUnjudged.pendingProbe).toBeNull()
    expect(viewUnjudged.unjudgedProbe?.id).toBe('p-open')

    const judgedGap = makeProbe({
      ...answered,
      judgment: { verdict: 'gap', reason: 'no idea', at: NOW },
    })
    const viewGap = deriveGoalView({ goal: makeGoal(), map, probes: [judgedGap] })
    expect(viewGap.nextFocus).toEqual({
      conceptId: 'base',
      label: 'Base',
      reason: 'gap-prerequisite',
    })

    const summary = formatContextSummary(viewGap)
    expect(summary).toContain('[Diagnostic Tutor State]')
    expect(summary).toContain('mid=gap(1)')
    expect(summary).toContain('Recommended nextFocus: base')
    expect(summary).not.toMatch(/\d+%/)
  })
})

describe('hasCycle', () => {
  it('detects direct cycles, 3-node cycles, and accepts valid DAGs', () => {
    const concepts = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'c', label: 'C' },
    ]
    expect(hasCycle(concepts, [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }])).toBe(false)
    expect(hasCycle(concepts, [{ from: 'a', to: 'a' }])).toBe(true)
    expect(hasCycle(concepts, [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }])).toBe(true)
  })
})
