/** 导师看得到有哪些现成的实验、各能让人看见什么；用不用由它看教学需要，没有合适的一个字也不提。 */
import { describe, expect, it } from 'vitest'

import type { PlanLesson } from '../../../../src/core/model/course/types.js'
import { stateSummary } from '../../../../src/core/model/lecture/guide.js'
import { modelOf } from '../../../../src/core/model/lecture/physics/registry.js'
import { unshown } from '../../../../src/core/model/lecture/seen.js'
import type { LectureView, LessonCard, Segment, Step } from '../../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../../src/core/protocols/demos.js'
import { PREPARED } from './lesson.js'
import { lessons } from './shelf-lessons.js'

const planned = (title: string): [PlanLesson, string] => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- migrated reference test binding
  const { topic, want: _, ...one } = lessons.find((each) => each.title === title)!
  return [{ id: 'l1', kind: 'lesson', goal: '', minutes: 20, day: 1, ...one, points: [...one.points ?? []] } as PlanLesson, topic!]
}
const part = (seq: number, steps: Step[], more: Partial<Segment> = {}): Segment => ({ v: 1, id: `s${seq}`, sessionId: 'x', seq, kind: 'lesson', title: '一段', steps, createdAt: '', ...more })
const view = (segments: Segment[], more: Partial<LectureView['lecture']> = {}): LectureView => ({ lecture: { v: 1, sessionId: 'x', topic: '标准误', locale: 'zh', createdAt: '', ...more }, segments })
const card = (see?: LessonCard['see']): LessonCard => ({ ...PREPARED.card, ...(see ? { see } : {}) })
const isModel = (name: string): boolean => modelOf(name) !== undefined

describe('给导师看的现成实验', () => {
  it('课名没点出来的，也报上名字、对应第几个知识点、能让人看见什么；参数先不给', () => {
    const text = demosFor(undefined, ...planned('标准误'))
    expect(text).toMatch(/- sampling \(Sampling distribution of the mean\), near point 2: When the averages cluster/)
    expect(text).not.toContain('at: ')
    expect(text).toContain('Leave out what does not fit')
  })
  it('知识点说的就是这件事，直接给参数', () => expect(demosFor(undefined, ...planned('指示剂的选择'))).toMatch(/titration \(.*at: start\/before\/eq/))
  it('写进备课卡以后，下一步起参数就在', () => {
    const segments = [part(1, [{ say: '先看一个。' }], { card: card([{ what: '平均数越来越挤', with: 'sampling' }]) })]
    expect(demosFor(view(segments), ...planned('标准误'))).toMatch(/\nsampling \(.*at: /)
  })
  it('没有合适的，一个字也不提；测验也不提', () => {
    for (const { title } of lessons.filter(({ want }) => want.length === 0)) expect(demosFor(undefined, ...planned(title))).toBe('')
    const [lesson, topic] = planned('标准误')
    expect(demosFor(undefined, { ...lesson, kind: 'test' }, topic)).toBe('')
  })
  it('每一节给的都有上限，实验再多也不会变长', () => {
    for (const { title } of lessons) expect(demosFor(undefined, ...planned(title)).length).toBeLessThan(3600)
  })
  it('举手问的那句也拿去找', () => {
    const [lesson, topic] = planned('意象')
    expect(demosFor(view([], { raised: true, question: '单摆的周期跟摆角有关吗？' }), lesson, topic)).toContain('pendulum')
  })
})

describe('备课时说好要让他亲眼看见的', () => {
  const see = [{ what: '平均数越来越挤', with: 'sampling' }, { what: '两条曲线一宽一窄', with: 'plot' }]
  const plot: Step = { say: '看这条线。', do: { type: 'plot', id: 'p', fns: [], x: [0, 1] } as never }
  it('还没摆出来的说得出是哪几样；摆了就不提', () => {
    expect(unshown(card(see), [part(1, [{ say: '说一句。' }])], isModel)).toEqual(see)
    expect(unshown(card(see), [part(1, [plot])], isModel)).toEqual([see[0]])
    expect(unshown(card(see), [part(1, [plot, { say: '抽几次。', do: { type: 'physics', id: 'd', model: 'sampling' } }])], isModel)).toEqual([])
  })
  it('没写、写了认不出的，都不替他操心', () => {
    expect(unshown(card(), [], isModel)).toEqual([])
    expect(unshown(undefined, [], isModel)).toEqual([])
    expect(unshown(card([{ what: '一张照片', with: '实物' }]), [], isModel)).toEqual([])
  })
  it('状态里写着哪样还没给他看', () => {
    const text = stateSummary(view([part(1, [plot], { card: card(see) })]), undefined, false)
    expect(text).toContain('they have to see: 平均数越来越挤 (sampling, not shown yet); 两条曲线一宽一窄 (plot)')
  })
})
