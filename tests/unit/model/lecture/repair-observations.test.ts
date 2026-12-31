/** 同一个实验的几个瞬间是几件事。课能往后备，学生只能看见游标之前的内容。 */
import { expect, it } from 'vitest'

import { stateSummary } from '../../../../src/core/model/lecture/guide.js'
import { experimentFacts, modelOf } from '../../../../src/core/model/lecture/physics/registry.js'
import { CardSchema } from '../../../../src/core/model/lecture/schema.js'
import { unshown } from '../../../../src/core/model/lecture/seen.js'
import type { Action, LectureView, LessonCard, PhysicsAction, Segment } from '../../../../src/core/model/lecture/types.js'
import { PREPARED } from './lesson.js'

const part = (seq: number, actions: Action[], more: Partial<Segment> = {}): Segment =>
  ({ id: 's' + seq, sessionId: 'a', v: 1, kind: 'lesson', createdAt: '', seq, title: '本段', steps: actions.map(doIt => ({ say: '看这里。', do: doIt })), ...more })
const view = (segments: Segment[], seq: number, step: number): LectureView => ({
  segments, lecture: { v: 1, locale: 'zh', topic: '哪一步', sessionId: 'a', createdAt: '', cursor: { segmentId: 's' + seq, step } },
})
const sent: PhysicsAction = { type: 'physics', model: 'roundtrip', id: 'packet', at: 'sent', params: [
  { key: 'request', value: 1500 }, { key: 'rate', value: 10 }, { key: 'distance', value: 2000 },
] }
const time = (at: string | number): Action => ({ type: 'tune', target: 'packet', at })
const topic = { ...PREPARED.card, see: [{ what: '包尾离开发送端', with: 'roundtrip' }, { what: '请求全部抵达接收端', with: 'roundtrip' }] }
const pending = (card: LessonCard, segments: Segment[]) => unshown(card, segments, name => !!modelOf(name)).map(one => one.what)
const board = (v: LectureView) => stateSummary(v).split('\n').find(line => line.startsWith('On the board:'))!

it('K01–K06　1.2 ms 只发完，首比特到了也不等于整包到。11.2 ms 才开始回复', () => {
  const one = part(1, [{ type: 'write', id: 'example', text: '带宽 10 Mb/s' }], { card: topic })
  const two = part(2, [sent, time('bit'), time('reply')])
  expect(experimentFacts(sent)).toContain('1.2')
  expect(experimentFacts({ ...sent, at: 'reply' })).toContain('11.2')
  expect(pending(topic, [one, part(2, [sent])])).toEqual(['请求全部抵达接收端'])
  expect(pending(topic, [one, part(2, [sent, time('bit')])])).toEqual(['请求全部抵达接收端'])
  expect(pending(topic, [one, two])).toEqual([])
  const summary = (seq: number, step: number) => stateSummary(view([one, two], seq, step))
  expect(summary(1, 0)).toContain('prepared, not shown yet: 1, 2')
  expect(summary(2, 0)).toContain('prepared, not shown yet: 2')
  expect(summary(2, 2)).not.toContain('prepared, not shown yet')
  expect(board(view([one, two], 1, 0))).not.toContain('request=')
  const combined = { ...topic, see: [{ what: '分清包尾离开、包头到达与整包单程到达。', with: 'roundtrip' }] }
  expect(pending(combined, [part(1, [sent])])).toHaveLength(1)
  expect(pending(combined, [two])).toHaveLength(0)
})
it('K07–K10　发送表、传播表分别核；无关表、作废稿、答疑中另外画的图不会冒充讲稿', () => {
  const first = part(1, [{ type: 'table', id: 'units', rows: [['单位', '量'], ['ms', '时长']] }])
  const tables = { ...topic, see: ['发送时间', '传播时间'].map(what => ({ what, with: 'table' })) }
  expect(pending(tables, [first])).toHaveLength(2)
  const second = part(2, [{ type: 'table', id: 't', rows: [['列', '数值'], ['发送时间', '1.2 ms']] }])
  expect(pending(tables, [first, second])).toEqual(['传播时间'])
  const one = { ...first, card: topic }
  expect(pending(topic, [one, part(2, [sent], { dropped: true })])).toHaveLength(2)
  const reply = part(2, [sent], { kind: 'answer', anchor: 's1:0' })
  const text = stateSummary(view([one, reply], 2, 0))
  expect(text).toContain('包尾离开发送端 (roundtrip, not shown yet)')
  expect(text).toContain('answer only: 1')
})
it('K11–K13　只认已注册的画法和指定的动作，显式时刻与目标优先于模糊措辞', () => {
  const card = CardSchema.parse({ ...topic, see: [
    { what: '另一处', with: 'roundtrip', id: 'packet', at: 'reply' },
    { what: '同一刻，另一组', with: 'roundtrip', id: 'other', at: 'reply' },
    { what: '原来没有的工具', with: 'missing' },
  ] })
  expect(pending(card, [part(1, [sent, time('reply')])])).toEqual(['同一刻，另一组'])
  expect(pending(card, [part(1, [sent, time('bit')])])).toEqual(['另一处', '同一刻，另一组'])
})
const arrow = (id: string, x: number, y: number): Action => ({ type: 'plane', id, vectors: [{ name: 'sum', x, y }] })
it.each([1, -1, -1])('EE-3　相序 %i，3 帧各自只报当前与以前的合量', sign => {
  const first = part(1, [arrow('field0', 1.5, 0), arrow('field1', 1.06, sign * 1.06), arrow('field2', 0, sign * 1.5)])
  for (const step of [0, 1, 2]) {
    const state = view([first], 1, step)
    expect(board(state).match(/\bsum \(/g)).toHaveLength(step + 1)
    expect(stateSummary(state)).toContain('field2')
    expect(board(state).includes(`sum (0, ${sign * 1.5})`)).toBe(step === 2)
  }
})
it('EE-2-C　基波并不含后面的 9 A；多层答疑可改本次图，不影响回到主课后的图', () => {
  const one = part(1, [arrow('fundamental', 0, 0), arrow('harmonic', 9, 0)])
  const two = part(2, [{ type: 'vector', target: 'fundamental', name: 'now', x: 1, y: 2 }], { kind: 'answer', anchor: 's1:0' })
  const three = part(3, [arrow('other', 3, 4)], { kind: 'answer', anchor: 's2:0' })
  const all = [one, two, three]
  expect(board(view(all, 1, 0))).not.toContain('sum (9, 0)')
  expect(board(view(all, 3, 0))).toContain('now (1, 2)')
  expect(board(view(all, 3, 0))).not.toContain('sum (9, 0)')
  expect(board(view(all, 1, 1))).not.toContain('now (1, 2)')
  expect(board(view(all, 1, 1))).toContain('sum (9, 0)')
})

it('上一句的勘误保留，答疑里暂加的向量和后一句的勘误不越界', () => {
  const one = part(1, [arrow('original', 1, 0), arrow('next', 0, 1), arrow('last', 2, 2)])
  const two = part(2, [{ type: 'cross', target: 'original' }, arrow('fixed', -1, 0), { type: 'vector', target: 'original', name: 'temporary', x: 4, y: 5 }], { kind: 'answer', correction: true, anchor: 's1:0' })
  const three = part(3, [arrow('later', 3, 4)], { kind: 'answer', correction: true, anchor: 's1:1' })
  const all = [one, two, three]
  expect(board(view(all, 2, 2))).toContain('temporary (4, 5)')
  expect(board(view(all, 1, 1))).not.toContain('temporary (4, 5)')
  expect(board(view(all, 1, 1))).toContain('fixed (plane')
  expect(board(view(all, 1, 1))).not.toContain('later (plane')
  expect(board(view(all, 1, 2))).toContain('later (plane')
})
