/** 学生举手说的是整句话，不是课本里的词。照真人的问法，看交到导师手里的是不是对的那个实验；不相干的一个都不给。 */
import { expect, it } from 'vitest'

import type { PlanLesson } from '../../../../src/core/model/course/types.js'
import type { LectureView } from '../../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../../src/core/protocols/demos.js'

const given = (course: string, title: string, question?: string, points: string[] = []): string[] => {
  const view: LectureView = { lecture: { v: 1, topic: title, locale: 'zh', sessionId: 'x', createdAt: '', ...(question ? { raised: true, question } : {}) } as LectureView['lecture'], segments: [] }
  const lesson: PlanLesson = { id: 'l1', kind: 'lesson', title, goal: title, points, minutes: 20, day: 1 }
  const text = demosFor(view, lesson, course)
  return [...text.matchAll(/^([a-z][A-Za-z0-9]+) \(/gm)].map(([, name]) => name!).concat(text.includes('schematic {id') ? ['schematic'] : [])
}

it.each([
  ['电机', '电机基础', '为什么电机空载能启动，带载却启动不了', 'inductionrun'],
  ['电机', '三相异步电机', '空载的时候能启动，一带上负载就启动不了', 'inductionrun'],
  ['电机', '异步电机', '负载一加上去电机就转不动了是为什么', 'inductionrun'],
  ['电机', '电机基础', '电机带负载启动不起来怎么回事', 'inductionrun'],
  ['电机', '异步电机', '电机堵转了会怎样', 'inductionrun'],
  ['电机', '电机基础', '三相电机为什么会转', 'rotatingfield'],
  ['电机', '电机基础', '三个线圈不动，磁场怎么会转起来', 'rotatingfield'],
  ['电机', '三相异步电机', '换两根线为什么就反转了', 'rotatingfield'],
  ['电机', '异步电机', '转子为什么追不上磁场', 'slipmotor'],
  ['半导体器件', 'MOSFET 的工作区', 'MOS 管饱和为什么还有电流', 'mostube'],
  ['半导体器件', 'MOSFET 的工作区', '沟道都夹断了，电流怎么过去的？', 'mostube'],
  ['半导体器件', 'MOSFET', '饱和以后电流为什么就不再变大了', 'mostube'],
  ['集成电路', '互连', '线变长一倍，延迟为什么不止一倍', 'wirelag'],
  ['电路原理', '一阶电路', '换路以后电容电压为什么不能突变', 'rcswitch'],
])('%s · %s：%s', (course, title, question, model) => { expect(given(course, title, question)[0]).toBe(model) })

it.each([['电路', '串并联', '如果把开关断开，R3 的电流会变大还是变小'], ['电路', '欧姆定律', '电压表为什么不能串联'], ['电路', '并联电路', '并联一个电阻总电流为什么反而变大']])('%s · %s：%s，给画电路图的说明', (course, title, question) => {
  expect(given(course, title, question)).toContain('schematic')
})

it.each([['企业管理', '组织能力', '人手一加上负载就转不动了'], ['语文', '修辞', '这一句为什么用反转'], ['心理学', '情绪', '压力太大为什么人就启动不了'], ['经济学', '市场饱和', '市场饱和了为什么还有现金流'], ['高中化学', '氧化还原', '为什么铜不和稀盐酸反应']])('%s · %s：%s，一个都不给', (course, title, question) => {
  expect(given(course, title, question)).toEqual([])
})
it('不是异步机的电机，不拿异步机的启动去讲', () => {
  for (const [title, question] of [['直流电机', '带负载以后转速为什么下降'], ['步进电机', '带负载就转不动了'], ['单相电机', '单相电机为什么启动不了']] as const) expect(given('电机', title, question)).not.toContain('inductionrun')
})
it('一节课先讲旋转磁场、再讲转差：两个都给；课本里的「换路定则」也认得', () => {
  expect(given('电机学', '三相异步电动机的转动原理', undefined, ['旋转磁场怎么产生', '转子为什么跟着转', '转差率'])).toEqual(expect.arrayContaining(['rotatingfield', 'slipmotor']))
  expect(given('电路原理', '一阶电路的暂态', undefined, ['RC 充电', '时间常数', '换路定则'])).toContain('rcswitch')
})
