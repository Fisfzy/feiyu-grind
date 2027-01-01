import { describe, expect, it } from 'vitest'

import { CircuitSchema } from '@/core/model/circuit/schema'
import { FigureSchema } from '@/core/model/course/schema'
import { checkNumbers } from '@/core/model/lecture/check-numbers'
import { checkTex } from '@/core/model/lecture/check-tex'
import { salvage } from '@/core/model/lecture/salvage'
import type { ScenePart } from '@/core/model/lecture/scene'
import { linesOf, nameOf, placesOf, through } from '@/core/model/lecture/scene'
import { dotsClear, fitted, gathered } from '@/core/model/lecture/scene-view'
import { ActionSchema, SegmentSchema, StepSchema } from '@/core/model/lecture/schema'
import type { PlotAction, Step } from '@/core/model/lecture/types'
import { stepActions } from '@/core/model/lecture/types'

describe('lecture and quiz action schemas', () => {
  const analog = {
    parts: [{ id: 'Q1', kind: 'npn', a: 'F2', b: 'H1', c: 'H5', note: 'β=100' }],
    ends: [{ at: 'H5', is: 'ground' }],
  }

  it.each([{ type: 'schematic', id: 'amp' }, { type: 'rewire', target: 'amp' }])('accepts three-terminal board drawings in $type', action => {
    expect(ActionSchema.parse({ ...action, circuit: analog })).toEqual({ ...action, circuit: analog })
    expect(ActionSchema.safeParse({ ...action, circuit: { ...analog, ends: [{ at: 'I7', is: 'ground' }] } }).success).toBe(false)
    expect(CircuitSchema.safeParse(analog).success).toBe(false)
  })

  it('keeps computed DC diagrams and incremental changes valid', () => {
    const circuit = { parts: [
      { id: 'V', kind: 'source', a: 'A1', b: 'A3', value: 9 },
      { id: 'R', kind: 'resistor', a: 'C1', b: 'C3', value: 3 },
    ], wires: ['A1-C1', 'A3-C3'] }
    expect(ActionSchema.safeParse({ type: 'schematic', id: 'dc', circuit }).success).toBe(true)
    expect(ActionSchema.safeParse({ type: 'rewire', target: 'dc', change: { id: 'R', value: 6 } }).success).toBe(true)
  })

  it('accepts full chalk domains in quiz figures while rejecting malformed chalk parts', () => {
    const incline = { type: 'chalk', id: 'q', domain: 'incline', parts: [
      { kind: 'plane', id: 'p', angle: 30 }, { kind: 'block', id: 'b', on: 'p', m: 3, state: 'rest' },
    ] }
    expect(FigureSchema.parse(incline)).toEqual(incline)
    const graph = { type: 'chalk', id: 'q', domain: 'graph', parts: [{ kind: 'vertex', id: 'v' }] }
    expect(ActionSchema.safeParse(graph).success).toBe(true)
    expect(FigureSchema.safeParse(graph).success).toBe(true)
    expect(FigureSchema.safeParse({ type: 'chalk', id: 'q', domain: 'unknown', parts: [] }).success).toBe(false)
  })
})

const plot: PlotAction = { type: 'plot', id: 'p', fn: 'x^2', xMin: -3, xMax: 3 }
const step: Step = {
  say: '画出来。', beside: plot, do: { type: 'write', id: 'w', text: '抛物线' },
  accent: { type: 'area', target: 'p', from: 0, to: 2, label: '面积 = 8/3' },
}

describe('companion drawings and computed areas', () => {
  it('round-trips an ordered companion, main action and accent only in stored steps', () => {
    const segment = { v: 1, id: 's1', sessionId: 'lecture', seq: 1, kind: 'lesson', title: 'Area', steps: [step], createdAt: '' }
    expect(StepSchema.safeParse(step).success).toBe(false)
    const stored = SegmentSchema.parse(segment).steps[0]!
    expect(stepActions(stored)).toEqual([plot, step.do, step.accent])
    const unrelated = { ...step, accent: { ...step.accent, target: 'w' } }
    expect(SegmentSchema.safeParse({ ...segment, steps: [unrelated] }).success).toBe(false)
  })

  it('checks equations against plotted data and distinguishes signed areas and unit changes', () => {
    const area = (label: string, under?: string): Step => ({
      ...step, accent: { type: 'area', target: 'p', from: 0, to: 2, label, under },
    })
    for (const label of ['面积 = 8/3', 'S ≈ 2.67', '面积 = 800/3']) expect(checkNumbers([], [area(label)])).toEqual([])
    expect(checkNumbers([], [area('面积 = 5')])).toEqual([{ step: 1, message: expect.stringContaining('shaded part') }])
    expect(checkNumbers([], [area('面积 = 2/3', 'x')])).toEqual([])
    expect(checkNumbers([], [area('面积 = 8/3', 'x')])).toHaveLength(1)
    expect(checkNumbers([], [{ ...step, beside: { ...plot, label: 'y = x³' } }])).toEqual([{ step: 1, message: expect.stringContaining('label says') }])
    const crossing: Step = { ...step, beside: { ...plot, fn: 'x' }, accent: { type: 'area', target: 'p', from: -1, to: 1, label: '面积 = 1' } }
    expect(checkNumbers([], [crossing])).toEqual([])
  })

  it('salvages a valid companion and drops its accent if the drawing failed', () => {
    const recover = (line: Step) => salvage({ kind: 'lesson', onBoard: new Map(), checkTex, steps: [line] })
    expect(recover(step)).toEqual({ steps: [step], dropped: [], lost: [] })
    const broken: Step = { ...step, beside: { ...plot, fn: '2x' } }
    expect(recover(broken)).toEqual({ steps: [{ say: step.say, do: step.do }], dropped: [1], lost: [] })
  })
})

describe('scene camera and labels', () => {
  it('clears a diagonal through a label without changing the point or a pinned direction', () => {
    const dot: ScenePart = { is: 'dot', id: 'A', x: 50, y: 35, text: 'A' }
    const parts: ScenePart[] = [dot, { is: 'line', id: 'l', x: 50, y: 35, x2: 65, y2: 20 }]
    const before = placesOf(parts)
    const line = linesOf(parts, before, 5)[0]!
    const after = dotsClear(parts, before, 5)
    expect(through(line, nameOf(dot, before.get('A')!, 5))).toBeGreaterThan(0)
    expect(through(line, nameOf(dot, after.get('A')!, 5))).toBe(0)
    expect(after.get('A')).toMatchObject({ x: 50, y: 35 })
    expect(dotsClear([{ ...dot, turn: -45 }, parts[1]!], before, 5)).toEqual(before)
  })

  it('pulls a distant caption closer and holds the camera until a new part needs more room', () => {
    const parts: ScenePart[] = [
      { is: 'shape', id: 'c', x: 50, y: 35, r: 5 },
      { is: 'text', id: 'title', x: 50, y: 2, text: 'Circle' },
    ]
    const before = placesOf(parts)
    const places = gathered(parts, before, 5)
    expect(places.get('title')!.y).toBeGreaterThan(2)
    expect(before.get('title')!.y).toBe(2)
    const held = fitted(parts, places, new Map(), 5)
    expect(fitted(parts, places, new Map(), 5, held)).toBe(held)
    const expanded = fitted(parts, places, new Map(), 5, held, [{ x: 0, y: 10, w: 100, h: 1 }])
    expect(expanded.w).toBeGreaterThan(held.w)
  })
})
