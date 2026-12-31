/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import { subjects } from '../../../src/core/model/lecture/labs/catalog.js'
import { checkModel, experimentFacts, modelOf, MODELS, reading, settings, stopTime, tuned } from '../../../src/core/model/lecture/physics/registry.js'
import { TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import { trialFacts } from '../../../src/core/model/lecture/trial.js'
import type { LectureView, PhysicsAction, TuneAction } from '../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../src/core/protocols/demos.js'
import { measurements, modelLine } from '../../../src/core/protocols/physics.js'

// U08 · 03-R11 的六条原话与动作。每个时间都是原脚本中的播放位置。
function replay(topic: string, model: string, values: Record<string, number>, at: (number | string)[]) {
  const start: PhysicsAction = { type: 'physics', id: 'demo', model, params: Object.entries(values).map(([key, value]) => ({ key, value })), at: at[0] }
  const moves: TuneAction[] = at.slice(1).map(time => ({ type: 'tune', target: 'demo', at: time }))
  const input = { kind: 'lesson', title: '读图', steps: [start, ...moves].map(action => ({ say: '检查当前的量。', do: action })) }
  const { steps } = TeachArgsSchema.parse(input)
  expect(checkSteps({ kind: 'lesson', steps, onBoard: new Map(), checkTex })).toEqual([])
  const view: LectureView = { lecture: { v: 1, sessionId: 's', topic, locale: 'zh', createdAt: '' },
    segments: [{ v: 1, sessionId: 's', id: 's1', seq: 1, kind: 'lesson', title: '读图', steps, createdAt: '' }] }
  expect(demosFor({ ...view, segments: [] }, undefined, undefined).split('\n')).toContain(modelLine(model))
  const spec = modelOf(model)!
  const report = measurements(steps)
  expect(report).toHaveLength(at.length)
  let current = start
  return steps.map(({ do: action }, i) => {
    if (action?.type === 'tune') current = tuned(current, action)
    expect(checkModel(current)).toEqual([])
    const p = settings(spec, current)
    const time = stopTime(current, p, spec)
    const facts = experimentFacts(current)
    expect(report[i]).toBe(`step ${i + 1}, demo: ${facts}`)
    const trial = trialFacts(view, { at: `s1:${i}`, setups: [{ time, values: spec.controls.map(c => p[c.key]!) }] })
    expect(trial).toContain(facts)
    const zh = spec.sample(p, time, true).metrics
    const en = spec.sample(p, time, false).metrics
    expect(zh.map(reading)).toEqual(en.map(reading))
    for (const m of en) expect(facts).toContain(m.en + '=' + reading(m))
    return zh.map(m => m.value)
  })
}

describe('U08 · 注册、原话、动作、回传', () => {
  it('物理与学科库使用同一份注册表，未知实验仍拒收', () => {
    const ids = [...Object.keys(MODELS), ...Object.keys(subjects)]
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBeGreaterThanOrEqual(356)
    for (const key of ['tcpwindow', 'pulsewidth']) expect(modelOf(key)).toBe(subjects[key]?.spec)
    expect(TeachArgsSchema.safeParse({ kind: 'lesson', title: '检查', steps: [{ say: '检查。', do: { type: 'physics', model: 'notAnExperiment', id: 'demo' } }] }).success).toBe(false)
  })

  it.each([
    ['NET-2-A', 4, 0, ['burst', 5, 9, 'end']],
    ['NET-2-B', 2, 0, ['burst', 3, 5, 'end']],
    ['NET-2-C', 4, 2, ['burst', 8, 9, 'retry', 'end']],
  ] as [string, number, number, (number | string)[]][])('%s · 反馈、补缺和恢复', (_, window, loss, at) => {
    const question = 'TCP 滑动窗口课堂题，数据从字节 1 开始，共 8 段，每段 100 B。发送端先发满固定窗口，再逐段处理反馈，缓存乱序，逐段累计确认，不考虑其他限制。'
      + (loss ? '窗口 4 段。第 2 段第一次丢失，1、3、4 都到了。处理完这三次确认尚未再发时，累计 ACK 和剩余发送名额是多少？能发第 6 段吗？'
        : `窗口 ${window} 段、不丢包。第一次收到确认前能发到哪一段，为什么要等？收到 ACK=101 以后又允许多发哪一段？`)
    const frames = replay(question, 'tcpwindow', { window, loss, bytes: 100 }, at)
    expect(frames[0]).toEqual([1, window, 0, '—'])
    expect(frames[1]).toEqual([101, window, loss ? 2 : 0, '—'])
    expect(frames[2]!.slice(0, 2)).toEqual([loss ? 101 : 1 + window * 100, window + 1])
    if (loss) expect(frames[3]).toEqual([101, 5, 3, 2])
    expect(frames.at(-1)).toEqual([801, 8, 0, loss || '—'])
  })

  it.each([['SIG-1-A', 2, 3], ['SIG-1-B', 1, 3], ['SIG-1-C', 2, -3]] as const)('%s · 有符号零频值、首零与主瓣全宽', (_, ms, height) => {
    const question = `以 t=0 为中心，矩形脉冲宽 ${ms} ms，高 ${height} V，区间外为零。连续傅里叶变换用 exp(−j2πft)，f 以 Hz 计。零频处的实部、首个正零点、两侧首零点之间的主瓣全宽分别多少？`
    const frames = replay(question, 'pulsewidth', { width: ms / 1000, height }, ['dc', 'half', 'first', 'second'])
    const area = height * ms / 1000, first = 1000 / ms
    expect(frames[0]).toEqual([area, 0, first, area])
    expect(frames[1]![0]).toBeCloseTo(area * 2 / Math.PI, 12)
    expect(frames[2]).toEqual([0, first, first, area])
    expect(frames[3]).toEqual([0, 2 * first, first, area])
    expect(2 * Number(frames[2]![2])).toBe(2000 / ms)
  })
})
