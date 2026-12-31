/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it, vi } from 'vitest'

import { applyLearnerOps, blueprintView, checkBlueprint, fallbackBlueprint } from '../../../src/core/model/blueprint.js'
import { deriveGoalView, formatContextSummary, nextHint } from '../../../src/core/model/derive.js'
import * as graph from '../../../src/core/model/graph.js'
import type { Blueprint, Concept, ConceptStatus, Edge, Goal, LearnerOp, Probe } from '../../../src/core/model/schema.js'

const now = '2026-12-16T00:00:00Z'
const goal: Goal = {
  v: 1, id: 'g1', text: 'Learn HTTP caching', locale: 'en', createdAt: now,
  intake: {}, diagnosisEndedByLearner: true,
}
const lesson = (id: string, ...conceptIds: string[]) => ({ id, title: id, minutes: 30, conceptIds, goal: 'Explain it' })
const unit = (id: string, ...lessons: ReturnType<typeof lesson>[]) => ({ id, title: id, lessons })
const first = lesson('l-a', 'a')
const second = lesson('l-b', 'b')
const modules = [unit('m-1', first), unit('m-2', second)]
const edge = { from: 'a', to: 'b' }
const concept = (id: string, status: ConceptStatus) => ({ id, label: id, status })
const view = { goal, concepts: [concept('b', 'partial'), concept('a', 'gap')], edges: [edge] }
const version: Blueprint = { v: 1, goalId: goal.id, rev: 1, author: 'tutor', changeNote: 'Initial', modules, createdAt: now }

function diagnosis(concepts: Concept[], edges: Edge[], verdicts: Record<string, 'gap' | 'misconception' | 'partial' | 'solid' | 'claimed'>) {
  const probes: Probe[] = Object.entries(verdicts).map(([id, verdict], i) => ({
    v: 1, id: 'p-' + id, goalId: goal.id, seq: i + 1, sessionId: 's', conceptIds: [id],
    kind: verdict === 'claimed' ? 'self-rate' : 'explain', question: 'Explain ' + id, intent: 'Check', askedAt: now,
    answer: { text: 'Answer', via: 'chat', at: now }, judgment: { verdict, reason: 'Evidence', at: now },
  }))
  return deriveGoalView({ goal, map: { v: 1, goalId: goal.id, rev: 1, concepts, edges, updatedAt: now }, probes })
}

describe('blueprint structural validation', () => {
  it('accepts schema boundaries, one through eight modules and exactly 40 lessons', () => {
    const eight = Array.from({ length: 8 }, (_, i) => unit('m-' + i,
      ...Array.from({ length: 5 }, (_, j) => ({ ...lesson(`l-${i}-${j}`, i ? 'b' : 'a'), minutes: j ? 5 : 120 }))))
    expect(checkBlueprint(eight, view).errors).toEqual([])
    expect(checkBlueprint([unit('m', first, second)], view).errors).toEqual([])
    expect(checkBlueprint([...eight, unit('extra', first)], view).errors[0]?.path).toBe('modules')
    eight[7]!.lessons.push(lesson('extra', 'b'))
    expect(checkBlueprint(eight, view).errors).toMatchObject([{ code: 'too-many-lessons', path: 'modules[7].lessons[5]' }])
  })

  it.each([
    [[], 'modules'],
    [[unit('m')], 'modules[0].lessons'],
    [[unit('Bad', first)], 'modules[0].id'],
    [[{ ...modules[0], title: '' }], 'modules[0].title'],
    [[unit('m', { ...first, title: 'a'.repeat(121) })], 'modules[0].lessons[0].title'],
    [[unit('m', { ...first, goal: 'a'.repeat(301) })], 'modules[0].lessons[0].goal'],
    [[unit('m', { ...first, minutes: 4 })], 'modules[0].lessons[0].minutes'],
    [[unit('m', { ...first, minutes: 121 })], 'modules[0].lessons[0].minutes'],
    [[unit('m', { ...first, minutes: 5.5 })], 'modules[0].lessons[0].minutes'],
  ] as const)('rejects malformed modules for every author at %s', (invalid, path) => {
    for (const author of ['tutor', 'learner', 'fallback'] as const) {
      expect(checkBlueprint(invalid, view, author).errors[0]?.path).toBe(path)
    }
  })

  it('checks module, lesson and cross-kind duplicates across the entire draft', () => {
    expect(checkBlueprint(modules, view).errors).toEqual([])
    for (const invalid of [
      [unit('m', first), unit('m', second)],
      [unit('m', first), unit('n', first)],
      [unit('m', first), unit('l-a', second)],
    ]) {
      expect(checkBlueprint(invalid, view, 'learner').errors).toContainEqual(expect.objectContaining({ code: 'duplicate-id' }))
    }
  })

  it('rejects duplicate references within a lesson without rewriting the draft or forbidding later review', () => {
    const repeated = [unit('m', first, second, lesson('review', 'a', 'a'))]
    const before = structuredClone(repeated)
    for (const author of ['tutor', 'learner', 'fallback'] as const) {
      expect(checkBlueprint(repeated, view, author).errors).toMatchObject([{
        code: 'duplicate-concept', path: 'modules[0].lessons[2].conceptIds[1]', conceptId: 'a', lessonId: 'review',
      }])
      expect(repeated).toEqual(before)
      expect(checkBlueprint([unit('m', first, lesson('next', 'b', 'a'))], view, author).errors).toEqual([])
    }
  })

  it('pinpoints missing and archived IDs and never asks to cover archived gaps', () => {
    const map = { ...view, concepts: [...view.concepts, { ...concept('old', 'gap'), archived: true }] }
    expect(checkBlueprint(modules, map)).toEqual({ errors: [], warnings: [] })
    const broken = [unit('m', first), unit('n', lesson('l', 'b', 'old', 'absent'))]
    expect(checkBlueprint(broken, map, 'fallback').errors).toMatchObject([
      { code: 'unknown-concept', path: 'modules[1].lessons[0].conceptIds[1]' },
      { code: 'unknown-concept', path: 'modules[1].lessons[0].conceptIds[2]' },
    ])
  })
})

describe('transitive prerequisite order', () => {
  const third = lesson('l-c', 'c')
  const reversed = [unit('m', third, first)]
  const issue = {
    code: 'prerequisite-order', prerequisiteId: 'a', conceptId: 'c',
    lessonId: 'l-c', path: 'modules[0].lessons[0].conceptIds[0]',
  }
  const chain = (status: ConceptStatus) => ({
    concepts: [concept('a', 'gap'), concept('b', status), concept('c', 'partial')],
    edges: [edge, { from: 'b', to: 'c' }],
  })

  it.each(['shown', 'claimed', 'unprobed'] as const)('crosses an unscheduled %s concept', status => {
    const map = chain(status)
    expect(checkBlueprint([unit('m', first, third)], map).errors).toEqual([])
    expect(checkBlueprint(reversed, map).errors).toMatchObject([issue])
    expect(checkBlueprint(reversed, map, 'fallback').warnings).toContainEqual(expect.objectContaining(issue))
  })

  it('warns the learner after deleting the middle lesson and moving the last one first', () => {
    const draft = applyLearnerOps([unit('m', first, second, third)], [
      { op: 'delete-lesson', lessonId: 'l-b' },
      { op: 'move-lesson', lessonId: 'l-c', toModuleId: 'm', index: 0 },
    ])
    expect(checkBlueprint(draft, chain('gap'), 'learner')).toMatchObject({
      errors: [], warnings: [issue, { code: 'uncovered', conceptId: 'b' }],
    })
  })

  it('does not follow edges through archived or missing concepts', () => {
    const { edges } = chain('shown')
    const endpoints = [concept('a', 'gap'), concept('c', 'partial')]
    for (const concepts of [endpoints, [...endpoints, { ...concept('b', 'gap'), archived: true }]]) {
      expect(checkBlueprint(reversed, { concepts, edges })).toEqual({ errors: [], warnings: [] })
    }
  })

  it('reports a scheduled prerequisite once across multiple paths and stops there', () => {
    const map = {
      concepts: [...chain('shown').concepts, concept('d', 'shown'), concept('e', 'gap')],
      edges: [...chain('shown').edges, { from: 'a', to: 'd' }, { from: 'd', to: 'c' },
        { from: 'a', to: 'c' }, { from: 'e', to: 'a' }],
    }
    const draft = [unit('m', lesson('l-c', 'c', 'e'), first)]
    expect(checkBlueprint(draft, map).errors).toMatchObject([issue])
  })

  it('warns only about the second lesson when the first of ten chained lessons moves to the end', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `c${i + 1}`)
    const map = {
      concepts: ids.map(id => concept(id, 'gap')),
      edges: ids.slice(1).map((to, i) => ({ from: ids[i]!, to })),
    }
    const draft = [unit('m', ...ids.map(id => lesson('l-' + id, id)))]
    const moved = applyLearnerOps(draft, [{ op: 'move-lesson', lessonId: 'l-c1', toModuleId: 'm', index: 9 }])
    expect(checkBlueprint(moved, map, 'learner')).toMatchObject({
      errors: [], warnings: [{ code: 'prerequisite-order', prerequisiteId: 'c1', conceptId: 'c2', lessonId: 'l-c2' }],
    })
  })

  it('agrees with transitive closure on every four-node forward graph and nonempty first-lesson schedule', () => {
    const ids = ['a', 'b', 'c', 'd']
    const possible = ids.flatMap((from, i) => ids.slice(i + 1).map(to => ({ from, to })))
    // 漏排 unprobed 只产生提醒，导师稿是否被拒只取决于先修顺序。
    const concepts = ids.map(id => concept(id, 'unprobed'))
    // 0 表示漏排，正数表示首次排课的课号。允许同课，去掉有空课的重复排法。
    const slots = [0, 1, 2, 3, 4]
    const orders = ids.reduce<number[][]>((rows) => rows.flatMap(row => slots.map(n => [...row, n])), [[]])
    const schedules = orders.filter(row => row.includes(1) && row.every(n => n < 2 || row.includes(n - 1)))
      .map(row => {
        const position = (id: string) => row[ids.indexOf(id)]!
        const lessons = slots.slice(1, Math.max(...row) + 1).map(n =>
          lesson(`l-${n}`, ...ids.filter(id => position(id) === n)))
        return { row, position, draft: [unit('m', ...lessons)] }
      })
    expect(schedules).toHaveLength(149)

    for (let mask = 0; mask < 2 ** possible.length; mask++) {
      const edges = possible.filter((_, i) => mask & (1 << i))
      function reaches(from: string, to: string): boolean {
        return edges.some(edge => edge.from === from && (edge.to === to || reaches(edge.to, to)))
      }
      const closure = possible.filter(({ from, to }) => reaches(from, to))
      for (const { row, position, draft } of schedules) {
        const invalid = closure.some(({ from, to }) =>
          position(from) > 0 && position(to) > 0 && position(from) >= position(to))
        const { errors } = checkBlueprint(draft, { concepts, edges })
        expect(errors.length > 0, `edge mask ${mask}, first lessons ${row}`).toBe(invalid)
      }
    }
  })
})

describe('teaching rules', () => {
  it('orders the first occurrences strictly, across modules or within one lesson', () => {
    const repeated = [unit('m', first), unit('n', second, lesson('again', 'a'))]
    expect(checkBlueprint(repeated, view).errors).toEqual([])
    // 提示带上知识点、它的前置和它第一次出现的课，界面据此写本地化提示
    const cases: [unknown, string][] = [[[...modules].reverse(), 'l-b'], [[unit('m', lesson('joint', 'a', 'b'))], 'joint']]
    for (const [invalid, lessonId] of cases) {
      const issue = { code: 'prerequisite-order', conceptId: 'b', prerequisiteId: 'a', lessonId }
      expect(checkBlueprint(invalid, view).errors).toMatchObject([issue])
      for (const author of ['learner', 'fallback'] as const) {
        expect(checkBlueprint(invalid, view, author)).toMatchObject({ errors: [], warnings: [issue] })
      }
    }
  })

  it.each(['gap', 'partial', 'misconception'] as const)('requires lesson coverage for %s only from tutors', status => {
    const map = { ...view, concepts: [concept('a', status), concept('b', 'partial')] }
    expect(checkBlueprint(modules, map).errors).toEqual([])
    expect(checkBlueprint([modules[1]], map).errors)
      .toMatchObject([{ code: 'uncovered', conceptId: 'a', message: expect.stringContaining(status) }])
    for (const author of ['learner', 'fallback'] as const) {
      expect(checkBlueprint([modules[1]], map, author))
        .toMatchObject({ errors: [], warnings: [{ code: 'uncovered', conceptId: 'a' }] })
    }
  })

  it('rejects an empty concept list only for tutors', () => {
    const extra = [...modules, unit('m-3', lesson('none'))]
    expect(checkBlueprint(extra, view).errors)
      .toMatchObject([{ code: 'empty-lesson', path: 'modules[2].lessons[0].conceptIds', lessonId: 'none' }])
    expect(checkBlueprint(extra, view, 'learner'))
      .toMatchObject({ errors: [], warnings: [{ code: 'empty-lesson', lessonId: 'none' }] })
    expect(checkBlueprint(modules, view)).toEqual({ errors: [], warnings: [] })
  })

  it('warns about uncovered claimed and unprobed concepts even when blocked, and only wholly shown lessons', () => {
    const map = diagnosis(['a', 'b', 'c', 'd'].map(id => ({ id, label: id })), [edge, { from: 'a', to: 'c' }],
      { a: 'gap', b: 'claimed', d: 'solid' })
    expect(map.concepts.slice(1, 3).map(c => c.blockedBy)).toEqual([['a'], ['a']])
    for (const author of ['tutor', 'learner', 'fallback'] as const) {
      const result = checkBlueprint([unit('m', first, lesson('review', 'd'))], map, author)
      expect(result).toMatchObject({
        errors: [], warnings: [{ code: 'shown-only', lessonId: 'review' }, { code: 'uncovered' }, { code: 'uncovered' }],
      })
      expect(result.warnings.slice(1).map(w => w.conceptId).sort()).toEqual(['b', 'c'])
      expect(checkBlueprint([unit('m', lesson('intro', 'a', 'd'), lesson('rest', 'b', 'c'))], map, author))
        .toEqual({ errors: [], warnings: [] })
    }
  })
})

describe('fallbackBlueprint', () => {
  it.each([
    ['beginner with blocked concepts', { a: 'gap' }, ['a', 'b', 'c']],
    ['misconception', { a: 'solid', b: 'misconception' }, ['b', 'c']],
    ['only one claim left', { a: 'solid', b: 'solid', c: 'claimed' }, ['c']],
  ] as const)('produces valid stable lesson IDs for %s', (_, verdicts, ids) => {
    const map = diagnosis([{ id: 'c', label: 'C' }, { id: 'b', label: 'B' }, { id: 'a', label: 'A' },
      { id: 'old', label: 'Old', archived: true }], [edge, { from: 'b', to: 'c' }], verdicts)
    const draft = fallbackBlueprint(map)
    expect(draft).toEqual(fallbackBlueprint(map))
    expect(draft.map(m => m.id)).toEqual(ids.map((_, i) => `m-${i + 1}`))
    expect(draft.flatMap(m => m.lessons)).toMatchObject(ids.map(id => ({
      id: 'l-' + id, conceptIds: [id], minutes: 30, title: id.toUpperCase(), goal: expect.stringContaining('Explain'),
    })))
    expect(checkBlueprint(draft, map).errors).toEqual([])
  })

  it('groups a multi-parent graph by longest prerequisite chain, preserving same-level topological order', () => {
    const map = {
      goal, concepts: ['a', 'b', 'c', 'd', 'e'].map(id => concept(id, 'gap')),
      edges: [{ from: 'a', to: 'c' }, { from: 'b', to: 'd' }, { from: 'd', to: 'c' }, { from: 'a', to: 'e' }],
    }
    function expectLayers(expected: string[][]) {
      const draft = fallbackBlueprint(map)
      expect(draft.map(m => m.lessons.flatMap(l => l.conceptIds))).toEqual(expected)
      expect(checkBlueprint(draft, map).errors).toEqual([])
    }
    expectLayers([['a', 'b'], ['e', 'd'], ['c']])

    // 当前 FIFO 队列按层出队。再用同一张图的另一种合法拓扑序验证 0、1、0、2、1 层交错的情况。
    const alternate = ['b', 'd', 'a', 'c', 'e'].map(id => map.concepts.find(c => c.id === id)!)
    const order = vi.spyOn(graph, 'topologicalOrder').mockReturnValueOnce(alternate)
    try {
      expectLayers([['b', 'a'], ['d', 'e'], ['c']])
    } finally {
      order.mockRestore()
    }
  })

  it('groups peers and merges deep levels without truncating 40-character IDs or exceeding title limits', () => {
    const ids = Array.from({ length: 40 }, (_, i) => 'c'.repeat(38) + String(i).padStart(2, '0'))
    const concepts = ids.map(id => ({ ...concept(id, 'gap'), label: id.repeat(2) }))
    const edges = ids.slice(2).map((to, i) => ({ from: ids[i]!, to }))
    const map = { goal: { ...goal, locale: 'zh' as const }, concepts, edges }
    const draft = fallbackBlueprint(map)
    expect(draft).toHaveLength(8)
    expect(draft.map(m => m.lessons.length)).toEqual([2, 2, 2, 2, 2, 2, 2, 26])
    expect(draft[0]?.lessons[0]?.goal).toContain('解释')
    expect(draft.flatMap(m => m.lessons).map(l => l.id)).toEqual(ids.map(id => 'l-' + id))
    expect(checkBlueprint(draft, map)).toEqual({ errors: [], warnings: [] })
  })

  it('keeps a valid draft without inventing a concept if nothing needs coverage', () => {
    for (const concepts of [[], [concept('a', 'shown')]]) {
      const map = { goal, concepts, edges: [] }
      const draft = fallbackBlueprint(map)
      expect(checkBlueprint(draft, map, 'fallback').errors).toEqual([])
      expect(draft[0]?.lessons[0]?.conceptIds).toEqual(concepts.map(c => c.id))
    }
  })
})

describe('applyLearnerOps', () => {
  it('renames and changes durations without changing IDs, references or the input', () => {
    const changed = applyLearnerOps(modules, [
      { op: 'rename-module', moduleId: 'm-1', title: 'Intro' },
      { op: 'rename-lesson', lessonId: 'l-a', title: 'Start here' },
      { op: 'set-minutes', lessonId: 'l-a', minutes: 120 },
    ])
    expect(changed[0]).toEqual({ ...modules[0], title: 'Intro', lessons: [{ ...first, title: 'Start here', minutes: 120 }] })
    expect(modules[0]).toEqual(unit('m-1', lesson('l-a', 'a')))
  })

  it('uses final zero-based indices for module, cross-module and within-module moves', () => {
    const reversed = applyLearnerOps(modules, [{ op: 'move-module', moduleId: 'm-1', index: 1 }])
    expect(reversed).toEqual([...modules].reverse())
    const moved = applyLearnerOps(reversed, [{ op: 'move-lesson', lessonId: 'l-b', toModuleId: 'm-1', index: 0 }])
    expect(moved).toEqual([unit('m-1', second, first)])
    expect(applyLearnerOps(moved, [{ op: 'move-lesson', lessonId: 'l-b', toModuleId: 'm-1', index: 1 }]))
      .toEqual([unit('m-1', first, second)])
  })

  it('removes entire modules and drops empty ones after deleting their last lesson', () => {
    expect(applyLearnerOps(modules, [{ op: 'delete-lesson', lessonId: 'l-a' }])).toEqual([modules[1]])
    expect(applyLearnerOps(modules, [{ op: 'delete-module', moduleId: 'm-2' }])).toEqual([modules[0]])
    expect(() => applyLearnerOps([modules[0]!], [{ op: 'delete-module', moduleId: 'm-1' }])).toThrow(/modules/)
  })

  it.each([
    { op: 'add-lesson', lessonId: 'new' }, { op: 'add-module', moduleId: 'new' },
    { op: 'rename-lesson', lessonId: 'l-a', title: 'Title', conceptIds: ['new'] },
    { op: 'rename-module', moduleId: 'm-1', title: 'Title', id: 'new' },
    { op: 'set-minutes', lessonId: 'l-a', minutes: 121 },
    { op: 'delete-lesson', lessonId: 'missing' },
    { op: 'move-lesson', lessonId: 'l-b', toModuleId: 'missing', index: 0 },
    { op: 'move-lesson', lessonId: 'l-b', toModuleId: 'm-1', index: 2 },
    { op: 'move-module', moduleId: 'm-1', index: 2 },
    { op: 'move-module', moduleId: 'm-1', index: -1 },
  ])('rejects invalid operations with their path ($op)', op => {
    expect(() => applyLearnerOps(modules, [op as LearnerOp])).toThrow(/ops\[0\]/)
  })
})

describe('blueprint projection and state summary', () => {
  it('selects the newest revision and counts all versions without exposing old modules', () => {
    const latest: Blueprint = { ...version, rev: 2, parentRev: 1, author: 'learner', changeNote: 'Shorter', modules: [modules[1]!] }
    expect(blueprintView([], goal, view)).toBeNull()
    const projected = blueprintView([latest, version], { ...goal, confirmedBlueprintRev: 2 }, view)
    expect(projected).toMatchObject({
      latest, latestRev: 2, confirmedRev: 2, warnings: [{ code: 'uncovered' }], totalMinutes: 30,
      versions: [
        { rev: 1, author: 'tutor', lessonCount: 2, totalMinutes: 60, createdAt: now, changeNote: 'Initial' },
        { rev: 2, parentRev: 1, author: 'learner', lessonCount: 1, totalMinutes: 30, changeNote: 'Shorter' },
      ],
    })
    expect(projected!.versions[0]).not.toHaveProperty('modules')
  })

  it('includes required statuses in topological order and the full budget, then asks for a same-turn draft', () => {
    const map = diagnosis(['c', 'd', 'b', 'a'].map(id => ({ id, label: id })), [edge, { from: 'b', to: 'c' }],
      { a: 'gap', b: 'partial', c: 'misconception', d: 'solid' })
    const budget = 'weekends only  '.repeat(18) + 'up to 90 minutes'
    const summary = formatContextSummary({ ...map, goal: { ...goal, intake: {
      timeBudget: { text: budget, at: now, source: 'self-report', by: 'learner' },
    } } })
    expect(summary).toContain('Required lesson coverage (prerequisites first): a=gap, b=partial, c=misconception\n')
    expect(summary).toContain(JSON.stringify(budget))
    expect(nextHint(map)).toMatch(/Summarize.*tutor_blueprint.*expectedRev: 0.*same turn/)
  })

  it('asks to judge an outstanding answer before giving the usual draft instructions', () => {
    const map = { v: 1 as const, goalId: goal.id, rev: 1, concepts: view.concepts, edges: [edge], updatedAt: now }
    const probe: Probe = {
      v: 1, id: 'p-last', goalId: goal.id, seq: 1, sessionId: 's', conceptIds: ['a'],
      kind: 'explain', question: 'Explain a', intent: 'Check', askedAt: now,
      answer: { text: 'Answer', via: 'chat', at: now },
    }
    const draft = deriveGoalView({ goal, map, probes: [probe], blueprints: [version] })
    const usual = nextHint(deriveGoalView({ goal, map, probes: [], blueprints: [version] }))
    expect(nextHint(draft)).toBe(`Call tutor_judge for p-last first. ${usual}`)
  })

  it('tells the tutor that lesson-by-lesson teaching is not available once the route is confirmed', () => {
    const map = { v: 1 as const, goalId: goal.id, rev: 1, concepts: view.concepts, edges: [edge], updatedAt: now }
    const confirmed = deriveGoalView({ goal: { ...goal, confirmedBlueprintRev: 1 }, map, probes: [], blueprints: [version] })
    expect(confirmed.phase).toBe('confirmed')
    expect(nextHint(confirmed)).toMatch(/confirmed by the learner.*lesson-by-lesson teaching is not available yet.*ordinary chat/)
  })

  it.each(['tutor', 'learner', 'fallback'] as const)('describes the latest %s draft and waits for a request', author => {
    const map = { v: 1 as const, goalId: goal.id, rev: 1, concepts: view.concepts, edges: [edge], updatedAt: now }
    const latest = { ...version, parentRev: 1, rev: 2, author, changeNote: 'Only one', modules: [modules[1]!] }
    const draft = deriveGoalView({ goal, map, probes: [], blueprints: [latest, version] })
    const summary = formatContextSummary(draft)
    expect(summary).toContain(`Latest blueprint rev: 2 | author: ${author}`)
    expect(summary).toContain('warnings: 1 | changeNote: "Only one"')
    if (author === 'learner') expect(summary).toContain('learner edits')
    if (author === 'fallback') expect(summary).toContain('program-generated skeleton')
    expect(nextHint(draft)).toMatch(/Only if the learner requests changes.*tutor_blueprint.*expectedRev: 2, basedOnRev: 2.*wait/)
  })
})
