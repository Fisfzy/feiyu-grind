/** 用旧课和带 replyTo 的答疑记录交叉验证。 */
import { describe, expect, it } from 'vitest'

import { pointTries } from '../../../src/core/model/course/slips.js'
import type { PlanLesson, Quiz } from '../../../src/core/model/course/types.js'
import type { LectureView, Segment } from '../../../src/core/model/lecture/types.js'

const createdAt = '2026-12-24T01:00:00.000Z'
const sessionId = 'a--l1'
const lesson: PlanLesson = { id: 'l1', kind: 'lesson', title: '乘法', goal: '列式', points: ['分组'], minutes: 10, day: 1 }
const quiz: Quiz = {
  v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt, answers: [0, 0],
  questions: ['2 × 3', '3 × 4'].map(question => ({ question, options: ['少了', '合适'], right: 1, point: 1, why: '每组同样多。' })),
}
type Linked = Segment & { replyTo?: string[] }
function segment(seq: number, extra: Partial<Linked> = {}): Linked {
  return { v: 1, id: 's' + seq, sessionId, seq, title: '数量', kind: 'lesson', createdAt: '2026-12-24T01:01:0' + seq + '.000Z', ...extra, steps: extra.steps ?? [{ say: '算一下。', do: { type: 'ask', point: 1, question: seq + ' × 8' } }] }
}
const response = (seq: number, say: string, extra?: Partial<Linked>) => segment(seq, { kind: 'answer', steps: [{ say }], ...extra })
function tries(...segments: Linked[]) {
  const board: LectureView = { lecture: { v: 1, sessionId, topic: '分组', locale: 'zh', createdAt }, segments }
  return pointTries([lesson], [quiz], new Map([['l1', [board]]])).get('l1:1')!
}
const one = segment(1, { reply: '一排八个', owed: true })
const two = segment(2, { reply: '两排十六个', owed: true })
const yes = '对，算出来是十六。'

describe('01-016 明确肯定只归给相应的独立作答', () => {
  it.each(['对了一半。', '对，但结果不对。', '对。不过再看看。', '不对。', '这里有十六。', 'Correct, but one step is missing.'])('部分、否定、无判词及保留意见 %s', say => {
    expect(tries(one, response(2, say)).since).toBe(0)
  })
  it('旧课无法区分两笔、明确答别的问题、合答或尚未答完都不给正证据', () => {
    for (const extra of [{}, { replyTo: [] }, { replyTo: ['s1', 's2'] }, { replyTo: ['q1'] }, { instant: true }, { correction: true }, { more: true }, { dropped: true }]) {
      expect(tries(one, two, response(3, yes, extra)).since).toBe(0)
    }
    expect(tries(one, response(2, yes, { question: '能先说这一步？' })).since).toBe(0)
    expect(tries(one, response(2, yes, { more: true })).since).toBe(0)
    expect(tries(one, response(2, yes, { correction: true })).since).toBe(0)
    expect(tries(one, response(2, yes, { instant: true })).since).toBe(0)
  })
  it('两人次序互换且收到明确关联的分别批改。已报错点优先于肯定', () => {
    const second = response(3, yes, { replyTo: ['s2'] })
    const first = response(4, 'Correct, one row of eight.', { replyTo: ['s1'] })
    expect(tries(one, two, second).since).toBe(1)
    expect(tries(one, two, second, first)).toMatchObject({ recent: 0, since: 2 })
    expect(tries({ ...one, missed: [1] }, two, second, first)).toMatchObject({ recent: 3, since: 1 })
  })
  it('重复原题不等于新题。无对错问法、跳过、先前已备好的肯定也不算', () => {
    for (const part of [
      segment(1, { ...one, steps: [{ say: '再算。', do: { type: 'ask', question: '2 × 3', point: 1 } }] }),
      segment(1, { ...one, steps: [{ say: '想先看哪个？', do: { type: 'ask', question: '先讲哪一块？', point: 1, answer: 'none' } }] }),
      { ...one, reply: null }, { ...one, repliedAfter: 2 },
    ]) expect(tries(part, response(2, yes)).since).toBe(0)
  })
  it('分上下半段的补讲，缺一段、被替换或听了别的问题仍保留入口', () => {
    const part = response(1, '先看每排。', { heard: true, mends: 'l1:1', more: true })
    const end = response(2, '再乘排数。', { replyTo: ['s1'], heard: true })
    expect(tries(part).mended).toBe(false)
    expect(tries(part, { ...end, dropped: true }).mended).toBe(false)
    expect(tries(part, { ...end, replyTo: ['q2'] }).mended).toBe(false)
    expect(tries(part, { ...end, heard: false }).mended).toBe(false)
    expect(tries(part, end)).toMatchObject({ mended: true, since: 0, mend: { part: 's1' } })
  })
})
