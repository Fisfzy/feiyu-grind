/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import type { PlanLesson } from '../../../src/core/model/course/types.js'
import { subjects } from '../../../src/core/model/lecture/labs/catalog.js'
import { MODELS } from '../../../src/core/model/lecture/physics/registry.js'
import { offersFor } from '../../../src/core/model/lecture/shelf.js'
import type { LectureView, LessonCard } from '../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../src/core/protocols/demos.js'
import { experimentsFor, modelLine } from '../../../src/core/protocols/physics.js'
import { lessons } from './lecture/shelf-lessons.js'

const lesson = (title: string, points: string[], ask?: string): PlanLesson => ({
  id: 'l1', day: 1, kind: 'lesson', minutes: 15, goal: '解释', title, points, ask,
})
const card = (names: string[] = [], words: LessonCard['words'] = []): LessonCard => ({
  want: '观察', because: '约束', stuck: '变化', words, try: '演算',
  see: names.map((name, i) => ({ what: '对照' + i, with: name })),
})
const view = (topic: string, plan?: LessonCard, question?: string, point?: number): LectureView => ({
  lecture: { v: 1, sessionId: 's', topic, locale: 'zh', createdAt: '', raised: !!question, question, point },
  segments: plan ? [{ v: 1, sessionId: 's', id: 's1', seq: 1, kind: 'lesson', title: '第一步', steps: [{ say: '想一想。' }], createdAt: '', card: plan }] : [],
})
const full = (text: string) => [...text.matchAll(/^\s*(\w+) \(/gm)].map(m => m[1]!)
const brief = (text: string) => [...text.matchAll(/^- (\w+) \(/gm)].map(m => m[1]!)
function budget(text: string) {
  const rows = full(text).map(name => modelLine(name))
  expect(rows.length).toBeLessThanOrEqual(3)
  expect(rows.join('\n').length).toBeLessThanOrEqual(1800)
  for (const row of rows) expect(text.split('\n')).toContain(row)
  const all = [...full(text), ...brief(text)]
  expect(all.length).toBe(new Set(all).size)
  expect(text.length).toBeLessThan(3600)
}

describe('U24 · 01-035 / 03-R17，共享一份参数预算', () => {
  const q = '单摆、弹簧和抛体运动有什么不同？'
  it.each([
    ['课堂例题', ['descent', 'buoyancy', 'titration', 'motion'], undefined],
    ['摆动与运动', ['descent', 'buoyancy', 'titration', 'motion'], q],
    ['课堂例题', ['eulerwalk', 'uncertainty', 'groupmeans', 'plasma'], undefined],
    ['摆动与运动', ['eulerwalk', 'uncertainty', 'groupmeans', 'plasma'], q],
    ['对比不同条件', ['roundtrip', 'lens', 'lever', 'complex'], '单摆、浮力和抛体运动有什么不同？'],
    ['学习率', ['descent', 'descent'], undefined],
    ['网络传播时延', ['roundtrip', 'lens'], undefined],
  ] as [string, string[], string | undefined][])('压力组合 %s %j', (topic, named, question) => {
    const v = view(topic, card(named), question)
    const text = demosFor(v, undefined, undefined)
    const direct = experimentsFor(v)
    budget(text)
    budget(direct)
    if (question) expect(full(text).slice(0, 3)).toEqual(full(direct))
    for (const id of new Set([...full(direct), ...named])) expect([...full(text), ...brief(text)]).toContain(id)
    if (brief(text).length) expect(text).toMatch(/"see".*card/)
  })
  it('E08 · 直接命中一项、点名四项，优先卡上选择，超出的保留名字', () => {
    const listed = ['projectile', 'spring', 'collision', 'pendulum']
    const text = demosFor(view('匀加速直线运动', card(listed)), lesson('匀加速直线运动', ['加速度']), '物理')
    budget(text)
    expect(full(text)[0]).toBe('projectile')
    expect([...full(text), ...brief(text)]).toEqual(expect.arrayContaining(['motion', ...listed]))
  })
  it('插话、所选知识点、点名卡、课名同在，忽略未注册的工具和普通板书', () => {
    const v = view('单摆', card(['titration', 'titration', 'constructor', 'plot']), '个人备注，先看浮力呢？', 2)
    const text = demosFor(v, lesson('单摆', ['斜面', '传播时延']), '物理')
    budget(text)
    expect(full(text)).toEqual(['buoyancy', 'roundtrip', 'titration'])
    expect(brief(text)).toContain('pendulum')
    expect(text).not.toMatch(/个人备注|constructor|plot \(/)
  })
  it('38 条普通备课样本逐一核对完整行和上限', () => {
    for (const { title, points, en, ask, unit, topic } of lessons)
      budget(demosFor(undefined, { ...lesson(title, [...points], ask), unit, en }, topic))
  })
})

describe('U17 和 U18 · 条件、知识点与备课卡', () => {
  it('中性课题明确点名时，逐一保留全部注册实验的完整参数；软件需求不借用市场实验', () => {
    const names = [...Object.keys(MODELS), ...Object.keys(subjects)]
    for (const name of names) {
      const text = demosFor(view('预备', card([name])), undefined, undefined)
      expect(text.split('\n'), name).toContain(modelLine(name))
    }
    const text = demosFor(view('产品需求', card(['market'])), lesson('需求分析', ['用户需求']), '软件工程')
    expect([...full(text), ...brief(text)]).not.toContain('market')
  })
  it('只在术语中出现的条件也能约束点名，已明确选中另一点时不混入无关词条', () => {
    const plan = card(['titration'], [{ word: '滴定曲线', plain: '用氢氧化钠滴定醋酸' }])
    expect(full(demosFor(view('化学', plan), undefined, undefined))).not.toContain('titration')
    const another = lesson('滴定', ['强酸强碱滴定', '弱酸滴定'])
    expect(full(demosFor(view('化学', plan, undefined, 1), another, '化学'))).toContain('titration')
  })
  it('泛称的光学卡只提供足够条件支持的交接或面积方法，不从术语臆推物距和镜种', () => {
    for (const [word, plain, next] of [
      ['两片透镜组', '追踪中间像怎样成为下一片的物，处理平行出射与虚物。', /u2=d−v1/],
      ['孔径和焦距', '分别判断改变孔径或焦距对通光量和像面位置的影响。', /circular stop/i],
    ] as const) {
      const plan = card([], [{ word, plain }])
      const text = demosFor(view('入门', plan), lesson('入门', ['想一想']), '工程光学')
      expect(text).toMatch(next)
      expect(full(text)).not.toContain('aberration')
      expect(demosFor(view('入门', plan, undefined, 1), lesson('入门', ['网络传播时延']), '计算机网络')).not.toMatch(next)
    }
  })
  it.each([
    ['计算机网络', '先后顺序', '传播时延', 'roundtrip'],
    ['线性代数', '变换', '高斯消元', 'elimination'],
    ['分析化学', '终点判断', '酸碱滴定曲线', 'titration'],
    ['线性代数', '复数乘法', '复数相乘', 'complex'],
    ['光学', '成像', '凸透镜成像', 'lens'],
  ] as const)('E01 / E02 / E04 · %s %s 未点名卡也保留知识点全参', (course, title, point, name) => {
    const l = lesson(title, ['预备', point])
    for (const v of [undefined, view(title, card()), view(title, card([name])), view(title, card(), undefined, 2)]) {
      const text = demosFor(v, l, course)
      budget(text)
      expect(full(text)).toContain(name)
      expect(text).toMatch(/point 2|card/)
    }
    expect(demosFor(view(title, card([name])), { ...l, kind: 'test' }, course)).toBe('')
  })
  it('R16 · 中性要点可从双语备课卡找回实验，选中明确要点时不混入别的术语', () => {
    const v = view('入门', card([], [{ word: '传播', en: 'Propagation delay', plain: '一程的时间' }]))
    for (const l of [undefined, lesson('入门', ['想一想'])]) {
      const text = demosFor(v, l, '课堂')
      expect(full(text)).toContain('roundtrip')
      expect(text).toMatch(/card term/)
    }
    const specific = demosFor({ ...v, lecture: { ...v.lecture, point: 1 } }, lesson('入门', ['凸透镜']), '光学')
    expect(full(specific)).toEqual(['lens'])
    expect(brief(specific)).not.toContain('roundtrip')
  })
  it.each([
    ['分析化学', '终点判断', '酸碱滴定曲线', 'titration', '换成弱酸滴定会怎样？'],
    ['分析化学', '终点判断', '酸碱滴定曲线', 'titration', '改成弱酸滴定呢？'],
    ['分析化学', '弱酸滴定', '酸碱滴定曲线', 'titration', '终点在哪里？'],
    ['数据结构', '链表', '链表遍历', 'linked', '换成双向链表呢？'],
    ['心理学', '注意力', '集中注意力', 'attention', '为什么分心？'],
    ['英语', '名词复数', '复数形式', 'complex', '英语里 mouse 的复数怎么拼？'],
    ['数学', '三角函数的导数', '正弦函数求导', 'secant', '怎么求导？'],
    ['Chemistry', 'Titration', 'Titration curve', 'titration', 'Use a weak acid instead.'],
    ['Data structures', 'Linked list', 'Linked list insertion', 'linked', 'What about a doubly linked list?'],
    ['软件工程', '用户需求', '需求弹性', 'elasticity', '软件项目里说需求弹性很大，是指需求会经常变吗？'],
    ['产品设计', '产品需求', '需求弹性', 'elasticity', '讨论产品需求弹性时，怎样区分软件功能范围和交付时间？'],
  ] as const)('E01 / E02 / X02 / X09 · %s %s %s %s %s', (topic, title, point, name, now) => {
    const points = [point]
    expect(offersFor({ title, points, topic, now }).map(x => x.model)).not.toContain(name)
    for (const plan of [undefined, card(), card([name])]) {
      const v = view(title, plan, now)
      const l = lesson(title, points)
      for (const text of [demosFor(v, l, topic), demosFor(view(title, plan), lesson(title, points, now), topic)])
        expect([...full(text), ...brief(text)]).not.toContain(name)
    }
  })
  it('点名卡的观察本身给了不适用条件，不能用旧的全参替代', () => {
    const plan = { ...card(), see: [{ what: '弱酸滴定的化学计量点', with: 'titration' }] }
    const text = demosFor(view('终点判断', plan), lesson('终点判断', ['酸碱滴定曲线']), '分析化学')
    expect([...full(text), ...brief(text)]).not.toContain('titration')
  })
  it('正例仍给全参', () => {
    for (const [topic, id] of [['冒泡排序', 'bubble'], ['化学平衡', 'equilibrium'], ['经济学里价格和需求弹性的关系', 'elasticity'], ['盐酸与氢氧化钠的滴定', 'titration']] as const)
      expect(full(demosFor(view(topic), undefined, undefined)), topic).toContain(id)
  })
})
