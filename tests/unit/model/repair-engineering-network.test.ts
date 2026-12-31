/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import type { PlanLesson } from '../../../src/core/model/course/types.js'
import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import { selectModels } from '../../../src/core/model/lecture/physics/choose.js'
import { checkModel, modelOf, settings, stopTime, tuned } from '../../../src/core/model/lecture/physics/registry.js'
import { TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import { offersFor } from '../../../src/core/model/lecture/shelf.js'
import type { LectureView, PhysicsAction } from '../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../src/core/protocols/demos.js'
import { experimentsFor, measurements, modelLine } from '../../../src/core/protocols/physics.js'
import { contrasts,groups } from './repair-engineering-questions.js'

const { topic, title, questions, unit, point } = groups['NET-1']
const plan = (heading: string, ask?: string, points: string[] = ['传播时延']): PlanLesson =>
  ({ id: 'l1', day: 1, kind: 'lesson', minutes: 15, title: heading, unit, ask, points, goal: '判断' })
const view = (name: string, question?: string, card?: boolean, selected?: number): LectureView => ({
  lecture: { v: 1, sessionId: 's', topic: name, locale: 'zh', createdAt: '', raised: !!question || !!selected, question, point: selected },
  segments: card === undefined ? [] : [{ v: 1, sessionId: 's', kind: 'lesson', id: 's1', title: '判断', seq: 1, createdAt: '', steps: [{ say: '判断。' }],
    card: { want: '试试', stuck: '顺序', because: '说明', try: '换距离', words: [], see: card ? [{ what: '整包抵达', with: 'roundtrip' }] : [] } }],
})

describe('U18 · 03-R07 / R16 / 01-033 · 按时延问题找节点', () => {
  it.each([...questions])('$id · 原话、课程、跟问和点名', ({ ask, follow }) => {
    const l = plan('判断', undefined, ['前提', title + ' ' + point])
    expect(selectModels([ask])).toContain('roundtrip')
    expect(offersFor({ title: ask })).toContainEqual(expect.objectContaining({ model: 'roundtrip', sure: true }))
    for (const text of [demosFor(view(ask), undefined, undefined), demosFor(view('课堂', ask), undefined, undefined),
      demosFor(view(ask, follow), undefined, undefined), demosFor(view(title, ask, false), l, topic), demosFor(view('判断', undefined, true), l, topic),
      demosFor(view('判断', undefined, false, 2), l, topic), demosFor(undefined, plan('判断', ask, []), topic),
      demosFor(undefined, plan('判断', undefined, [ask]), topic), experimentsFor(view(ask))]) {
      expect(text.split('\n')).toContain(modelLine('roundtrip'))
      expect(text).toMatch(/reply.{0,40}request.{0,25}(?:received|arriv)/i)
      expect(text).toMatch(/2[×*]10\^?8 m\/s/)
      expect(text).toMatch(/Elapsed.*ms/)
      expect(text).not.toContain(ask)
    }
  })
  it.each([contrasts.NQ1, contrasts.NQ2,
    'A packet is serialized onto a link. When does its first bit arrive and when does the last bit leave?',
    '传播时延，信号速度为 200000 km/s，忽略处理、排队和协议开销。', '传播时延，波速为 2e8 m/s，无排队。',
    'Packet transmission delay, signal speed 2 × 10^8 m/s, ignoring queueing and processing delays.',
  ])('适用 · %s', text => {
    expect(selectModels([text])).toContain('roundtrip')
    expect(demosFor(view(text), undefined, undefined).split('\n')).toContain(modelLine('roundtrip'))
  })
  it.each([contrasts.NQ3, contrasts.NQ4, contrasts.NQ5, '两跳存储转发，中间节点要收完整包再发。求传播时延。',
    '链路传播时延，传播速率为 1.5 × 10^8 m/s', '网络传播时延，信号每秒走 3×10⁸ m。', '网络传播时延，光速取 3e8 m/s',
    '传播时延，信号速度 300000 km/s', '网络时延，处理耗时 2 毫秒', '网络时延，计入排队、处理时延。',
    'Packet transmission delay on two links with store-and-forward switching',
    'Network latency including processing and queuing delays', 'Propagation delay with v=3.0e8 m/s',
    'Round trip time on asymmetric links with different rates',
  ])('单链路公式不适用 · %s', text => {
    const lesson = plan('先后顺序', text)
    expect(selectModels([text, title])).not.toContain('roundtrip')
    expect(offersFor({ title, now: text, points: ['传播时延'] }).map(o => o.model)).not.toContain('roundtrip')
    for (const hint of [demosFor(view(text), undefined, undefined), demosFor(view(title, text, true), lesson, topic),
      demosFor(view(title, undefined, true), lesson, topic)]) {
      expect(hint).not.toMatch(/^(?:- )?roundtrip \(/m)
      expect(hint).toMatch(/(?:timeline|table).*8.*\/.*rate.*distance.*speed/i)
    }
    expect(experimentsFor(view(title, text), lesson, topic)).not.toContain('roundtrip (')
  })
  it('E01 · 两跳存储转发分散在课名与设问；NQ6 · 造句', () => {
    const q = demosFor(undefined, plan('两跳存储转发', '中间节点要收完整包再发。'), topic)
    expect(q).not.toContain('roundtrip (')
    expect(q).toContain('table')
    expect(demosFor(view(contrasts.NQ6), undefined, '写作')).toBe('')
  })
})

describe('U18 · 原单程动作和边界 R1–R6', () => {
  const spec = modelOf('roundtrip')!
  it.each([
    ['NET-1-A / R4', 1500, 10, 2000, [1.2, 10, 11.2, 21.6]],
    ['NET-1-B', 1500, 20, 2000, [0.6, 10, 10.6, 20.8]],
    ['NET-1-C', 1500, 10, 1000, [1.2, 5, 6.2, 11.6]],
    ['R1', 1250, 8, 50, [1.25, 0.25, 1.5, 2.25]],
    ['R2', 1250, 8, 250, [1.25, 1.25, 2.5, 4.25]],
    ['R3', 1234, 8, 0, [1.234, 0, 1.234, 1.734]],
    ['R6', 1, 100000, 2000, [8e-8, 10, 10.00000008, 20.00004008]],
  ] as [string, number, number, number, number[]][])('%s 发完、首比特、请求收齐、回包收齐', (_, request, rate, distance, expected) => {
    const params = Object.entries({ request, reply: 500, rate, distance }).map(([key, value]) => ({ key, value }))
    const initial: PhysicsAction = { type: 'physics', id: 'demo', model: 'roundtrip', params, at: 'sent' }
    const keys = ['sent', 'bit', 'reply', 'end']
    const actions = [initial, ...keys.slice(1).map(at => ({ type: 'tune' as const, target: 'demo', at }))]
    const { steps } = TeachArgsSchema.parse({ title: '顺序', kind: 'lesson', steps: actions.map(action => ({ do: action, say: '核对时刻。' })) })
    expect(checkSteps({ kind: 'lesson', steps, checkTex, onBoard: new Map() })).toEqual([])
    const facts = measurements(steps)
    let setup = initial
    for (const [i, action] of actions.entries()) {
      if (action.type === 'tune') setup = tuned(setup, action)
      const p = settings(spec, setup)
      const t = stopTime(setup, p, spec)
      expect(t).toBeCloseTo(expected[i]! / 2, 12)
      for (const zh of [false, true]) {
        const m = spec.sample(p, t, zh).metrics
        expect(m[0]!.value).toBeCloseTo(expected[i]!, 12)
        expect(m[0]!.unit).toBe('ms')
        if (i >= 2) expect(m[2]!.value).toBe(100)
        if (i >= 2) expect(m[3]!.value).toBe(i === 2 ? 0 : 100)
      }
      expect(facts[i]).toContain(`${keys[i]}=${expected[i]}ms`)
    }
  })
  it('R5 · 另一波速仍拒绝，不能把 6.667 ms 变成 10 ms', () => {
    const errors = checkModel({ type: 'physics', id: 'demo', model: 'roundtrip', params: [{ key: 'speed', value: 3e8 }] })
    expect(errors.join(' ')).toMatch(/no speed/)
    expect(2000 * 1e6 / 3e8).toBeCloseTo(6.6666666667, 8)
  })
})
