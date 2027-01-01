import { describe, expect, it } from 'vitest'

import { Kit } from '@/core/model/lecture/chalk/kit-build'
import { shared } from '@/core/model/lecture/chalk/kit-fit'
import { place } from '@/core/model/lecture/chalk/kit-place'
import { coveredReads, partOver, toldStep } from '@/core/model/lecture/chalk/kit-said'
import { materialOf, materials, shelfIndex } from '@/core/model/lecture/chalk/kit-shelf'
import { engineOf } from '@/core/model/lecture/chalk/registry'
import { inspect, revise } from '@/core/model/lecture/chalk/state'
import type { Chalk, Field } from '@/core/model/lecture/chalk/types'
import { ChalkSchema, ReviseSchema } from '@/core/model/lecture/chalk-schema'
import { orderBeats } from '@/core/model/lecture/order'
import type { Segment, Step } from '@/core/model/lecture/types'

const use = (of: string, inputs: Record<string, Field> = {}, settings: Partial<Chalk> = {}): Chalk => ({
  type: 'chalk', domain: 'kit', id: 'demo', parts: [{ id: 'm', kind: 'use', of, ...inputs }], ...settings,
})
const part = (id: string, seq: number, steps: Step[]): Segment => ({
  v: 1, id, seq, sessionId: 'lesson', kind: 'lesson', title: 'Example', steps, createdAt: '2027-01-01T00:00:00Z',
})

describe('Chalk Kit', () => {
  it('indexes 328 distinct materials across 31 subjects and draws every default example', () => {
    const all = materials()
    expect(all).toHaveLength(328)
    expect(new Set(all.map(item => item.name)).size).toBe(328)
    expect(new Set(all.map(item => item.course)).size).toBe(31)
    expect(shelfIndex().split('\n')).toHaveLength(31)
    expect(engineOf('kit')?.guide).toContain(shelfIndex())
    for (const item of all) {
      expect(materialOf(item.name)).toBe(item)
      const scene = use(item.name, {}, { example: true })
      const board = new Kit(scene, false, false).board()
      expect(board.marks.some(mark => !mark.off), item.name).toBe(true)
      expect(board.reads.every(read => Number.isFinite(read.value)), item.name).toBe(true)
    }
  })

  it('targets a specific reading and replays a serialized revision without changing the original', () => {
    const scene = use('parabola', { a: 1, b: 2, c: -8 }, { focus: ['m.second'], guess: 'Larger root?' })
    const original = ChalkSchema.parse(JSON.parse(JSON.stringify(scene)))
    expect(inspect(original)).toMatchObject({ ok: true, study: { prediction: { value: 2 } } })
    const patch = ReviseSchema.parse({ type: 'revise', target: 'demo', set: [{ id: 'm', c: -3 }] })
    expect(revise(original, patch)).toMatchObject({ ok: true, study: { prediction: { value: 1 } } })
    expect(original).toEqual(scene)
    expect(inspect({ ...scene, focus: ['m.missing'] })).toMatchObject({ ok: false })
    expect(ChalkSchema.safeParse({ ...scene, focus: ['m.root.x'] }).success).toBe(false)
  })

  it('accepts numbers beside formulas on initial input and later edits', () => {
    const initial = use('data-dots', { data: [2, '3', 'n', 4, 8] }, {
      vars: [{ name: 'n', min: 0, max: 9, value: 3, step: 1 }],
    })
    const made = inspect(ChalkSchema.parse(initial))
    if (!made.ok) throw Error(made.issues.join())
    expect(made.scene.parts[0]?.data).toEqual(['2', '3', 'n', '4', '8'])
    const edit = ReviseSchema.parse({ type: 'revise', target: 'demo', set: [{ id: 'm', data: [1, 'n', 5] }] })
    expect(revise(made.scene, edit)).toMatchObject({ ok: true, scene: { parts: [{ data: ['1', 'n', '5'] }] } })
  })

  it('keeps left and right children on their own sides even with a missing sibling', () => {
    const scene = use('binary-tree', { level: ['A', 'B', 'C', '-', 'D', 'E'], walk: 'in' }, { at: 0 })
    const board = new Kit(scene, false, false).board()
    const x = new Map(board.marks.flatMap(mark => mark.k === 'box' && !mark.off ? [[mark.text, mark.a.x] as const] : []))
    expect([...x].sort((a, b) => a[1] - b[1]).map(([name]) => name)).toEqual(['B', 'D', 'A', 'E', 'C'])
    for (const width of [350, 640]) expect(place(board, width).clashes).toEqual([])
    const replay = revise(scene, { at: board.end })
    if (!replay.ok) throw Error(replay.issues.join())
    const labels = new Kit(replay.scene, false, false).board().marks.flatMap(mark => mark.k === 'label' && !mark.off ? [mark.text] : [])
    expect(labels).toContain('inorder: B D A E C')
  })

  it('shares comparable axes between revisions and separates very different ranges', () => {
    const axes = (end: number) => new Kit({
      type: 'chalk', domain: 'kit', id: 'axes',
      parts: [{ id: 'plot', kind: 'axes', x: [0, end], y: [0, 5] }, { id: 'pt', kind: 'dot', x: 1, y: 1 }],
    }, false, false)
    const one = axes(5), two = axes(10)
    const hold = shared(one.board().frames, two.board().frames)
    expect(one.board(hold).frames[0]?.x).toEqual([0, 10])
    expect(shared(one.board().frames, axes(100).board().frames).size).toBe(0)
  })

  it('advances when both beam reactions have been spoken and waits at steps without a reading', () => {
    const beam = use('beam-forces', { L: 10, support: 'simple', P: [18], spots: [4] }, { at: 0 })
    const beats = orderBeats([
      part('s1', 1, [{ say: 'Look at the supports.', do: beam }, { say: 'The right carries 7.2 kN.' }]),
      part('s2', 2, [{ say: 'The left carries 10.8 kN.' }, { say: 'The maximum moment is 43.2.' }]),
    ], new Map(), new Set())
    expect(beats.map((_, active) => toldStep(beats, 0, active, beam, false))).toEqual([0, 0, 1, 1])
    expect(toldStep(beats, 2, 2, beam, false)).toBe(0)
    expect(toldStep(beats, 0, 3, { ...beam, guess: 'How much?' }, false)).toBe(0)
    expect(partOver(beats, 0, 2)).toBe(true)
  })

  it('keeps a result covered until the learner answers the question', () => {
    const area = use('area-between', { f: 'x*exp(-x)', g: '0', from: 0, to: 3 })
    const lesson = part('s1', 1, [
      { say: 'Study this region.', do: area },
      { say: 'Estimate its area.', do: { type: 'ask', question: 'How large?', options: ['0.8009', '0.5'], answer: '0.8009' } },
    ])
    const cover = (s: Segment) => coveredReads(orderBeats([s], new Map(), new Set()), 0, 1, area, false)
    expect(cover(lesson).length).toBeGreaterThan(0)
    expect(cover({ ...lesson, reply: '0.8009' })).toEqual([])
  })
})
