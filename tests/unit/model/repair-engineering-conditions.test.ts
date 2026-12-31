import { describe, expect, it } from 'vitest'

import type { PlanLesson } from '../../../src/core/model/course/types.js'
import { selectModels } from '../../../src/core/model/lecture/physics/choose.js'
import { offersFor } from '../../../src/core/model/lecture/shelf.js'
import type { LectureView } from '../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../src/core/protocols/demos.js'
import { experimentsFor } from '../../../src/core/protocols/physics.js'
import { contrasts,groups, wording } from './repair-engineering-questions.js'

const suggested = (s: string) => [...s.matchAll(/^(?:- )?(\w+) \(/gm)].map(m => m[1]!)
const view = (topic: string, question?: string, named: readonly string[] = []): LectureView => ({
  lecture: { v: 1, sessionId: 's', topic, locale: 'zh', createdAt: '', raised: !!question, question },
  segments: !named.length ? [] : [{ v: 1, sessionId: 's', id: 's1', seq: 1, kind: 'lesson', title: '举例', createdAt: '', steps: [{ say: '看看。' }],
    card: { want: '观察', stuck: '怎样读数', because: '对照', try: '换条件', words: [], see: named.map(model => ({ with: model, what: '看变化' })) } }],
})
const lesson = (title: string, points: string[], ask?: string, unit?: string): PlanLesson =>
  ({ id: 'l1', kind: 'lesson', day: 1, minutes: 15, title, points, ask, unit, goal: '' })
const hint = (text: string) => demosFor(view(text), undefined, undefined)

describe('U17 · 03-R12，同一句里的相邻字或普通动词不能跨科建议实验', () => {
  it.each([
    ...groups['OPT-2'].questions.map(q => [q.id, q.ask, 'bubble'] as const),
    ['EE-3-B', wording['EE-3-B'], 'linked'],
    ['PS-3-A', wording['PS-3-A'], 'equilibrium'],
    ...groups['EMB-3'].questions.map(q => [q.id, q.ask, 'roundtrip'] as const),
    ['SIG-2-A', wording['SIG-2-A'], 'interference'],
    ['SIG-2-B', wording['SIG-2-B'], 'interference'],
    ['CAD-1-C', wording['CAD-1-C'], 'secant'],
    ['NET-3-C', groups['NET-3'].questions[2].ask, 'roundtrip'],
  ] as const)('%s · 排除 %s 误配的 %s', (_, ask, reject) => {
    expect(suggested(hint(ask))).not.toContain(reject)
    expect(offersFor({ title: '判断', now: ask }).map(o => o.model)).not.toContain(reject)
  })
  it('保留词语相似且有跨知识点证据的候选', () => {
    expect(offersFor({ title: '标准误', points: ['重复抽样里的样本均值', '每组多抽几个数，各组的均值就挤得更近'] }))
      .toContainEqual(expect.objectContaining({ model: 'sampling', sure: false }))
  })
})

describe('不满足条件时，直推、插话、课程和点名一致退回普通板书', () => {
  const limits = [
    ['PS-2', ['gaussball', 'field', 'rlcprobe'], /sin.*(?:base|pu)/i],
    ['MEC-1', ['lever'], /moment.*(?:span|support)/i],
    ['EMB-3', ['realtime', 'roundtrip'], /boundary.*(?:tick|cycle)/i],
    ['NET-3', ['tcpwindow', 'congestion', 'roundtrip'], /min\(rwnd,\s*cwnd\).*flight/i],
  ] as const
  for (const [group, rejected, alternative] of limits) {
    const { title, point, topic, unit, questions } = groups[group]
    it.each([...questions])('$id · 题意原样保留', ({ ask, follow }) => {
      const plan = lesson(title, [point], ask, unit)
      const entry = view(title, ask, rejected)
      const direct = selectModels([ask, title, point], [topic], unit)
      const all = [hint(ask), demosFor(entry, plan, topic), demosFor(view(ask, follow, rejected), undefined, undefined),
        demosFor(undefined, lesson('这一节', [title + ' ' + point], ask, unit), topic)]
      for (const name of rejected) {
        expect(direct).not.toContain(name)
        expect(suggested(experimentsFor(entry, plan, topic))).not.toContain(name)
        for (const text of all) expect(suggested(text)).not.toContain(name)
      }
      for (const text of all) {
        expect(text).toMatch(alternative)
        expect(text).not.toContain(ask)
      }
    })
  }
  it.each(['PQ1', 'PQ2', 'PQ3', 'PQ7'] as const)('U30 · %s，内电势与内电动势一致', key => {
    for (const question of [contrasts[key], contrasts[key].replaceAll('内电势', '内电动势')]) {
      expect(suggested(hint(question))).not.toContain('gaussball')
      expect(selectModels([question])).not.toContain('gaussball')
    }
  })
  it.each(['PQ4', 'PQ5', 'PQ6'] as const)('U30 · %s，静电学正例保留', key => {
    expect(selectModels([contrasts[key]], ['电力系统'])).toContain('gaussball')
    expect(suggested(hint(contrasts[key]))).toContain('gaussball')
  })
  it('U17 · 一个支点与两个支座的力臂不混用', () => {
    expect(selectModels([contrasts.LQ1])).toEqual(['lever'])
    expect(selectModels([contrasts.LQ2])).not.toContain('lever')
    expect(suggested(hint('支座反力，simply supported beam with balanced torques'))).not.toContain('lever')
    expect(hint('两端支承的梁，怎样求支反力？')).toMatch(/moment/i)
  })
  it('U31 · 毫秒排程保留，拍末、挂起和解除屏蔽要看指令边界', () => {
    for (const ask of ['中断与实时调度，任务截止时间 6 ms', 'Hardware interrupt latency with a 3 ms ISR'])
      expect(selectModels([ask])).toContain('realtime')
    const ask = 'Hardware interrupt latency at an instruction boundary. Which clock cycle starts the ISR?'
    expect(suggested(hint(ask))).not.toContain('realtime')
    expect(hint(ask)).toMatch(/boundary.*(?:tick|cycle)/i)
  })
  it('U33 · 滑动窗口与 Reno 正例，通告零窗、双窗联算另用表', () => {
    expect(selectModels(['TCP 滑动窗口'])).toContain('tcpwindow')
    expect(selectModels(['TCP Reno 拥塞控制'])).toContain('congestion')
    for (const q of ['TCP 滑动窗口为零时还能发送新数据吗？', 'TCP congestion window and receiver window with data in flight',
      'TCP sliding window when rwnd = 0', 'TCP 拥塞窗口和接收窗口谁决定还能发多少段？']) {
      expect(selectModels([q])).not.toEqual(expect.arrayContaining(['tcpwindow']))
      expect(selectModels([q])).not.toContain('congestion')
      expect(hint(q)).toMatch(/min\(rwnd,\s*cwnd\).*probe/i)
    }
  })
})

describe('U17 · 原题中相同的提示分散在多个字段时，仍需同一实验的对象与变量', () => {
  const cases = [
    ['PS-3-A', '负荷突变和电网频率', '从功率差和惯量判定初始频率斜率，说明哪些后续量尚不可求。', '电力系统及其自动化', '电力系统动态 · 扰动初期频率', ['equilibrium', 'damping', 'temperament']],
    ['EE-3-B', '相序和旋转磁场方向', '固定绕组轴与观察方向，按相序判断合成基波磁场方向。', '电气工程及其自动化', '电机学 · 旋转磁场', ['linked', 'transport', 'simultaneity', 'rotations']],
    ['CAD-1-C', '草图约束自由度', '区分尺寸固定和位置固定，指出整框仍可沿哪些方向平移。', 'CAD 与工程设计', '草图约束 · 剩余自由度', ['noether', 'secant', 'uniform', 'knot']],
    ['SIG-2-A', '采样混叠', '逐点对照两条连续信号的样值，并解释为何改变采样率会改变可辨性。', '信号与系统', '采样 · 混叠', ['interference', 'runge']],
  ] as const
  it.each(cases)('%s · 同一原话，加入标题、知识点和举手语境', (id, title, goal, topic, unit, rejected) => {
    const ask = wording[id], points = [title + ' ' + goal]
    const plan = lesson(title, points, ask, unit)
    const paths = [hint(ask), demosFor(view(title, ask), plan, topic), demosFor(undefined, plan, topic)]
    for (const model of rejected) {
      expect(offersFor({ title, points, now: ask, topic, unit }).map(o => o.model)).not.toContain(model)
      for (const s of paths) expect(suggested(s)).not.toContain(model)
    }
  })
  it('电网频率初始斜率与最低、稳态值分开，保留明确的化学和振子实验', () => {
    const see = ['equilibrium', 'damping', 'temperament']
    for (const s of [hint(wording['PS-3-A']), demosFor(view(wording['PS-3-A'], undefined, see), undefined, undefined),
      hint('Power grid frequency after a load step, fixed mechanical input, inertia constant H. Ignore load damping.')]) {
      for (const name of see) expect(suggested(s)).not.toContain(name)
      expect(s).toMatch(/frequency.*2\s*\*?\s*H.*nadir.*steady/i)
    }
    expect(suggested(hint('阻尼振子与临界阻尼比'))).toContain('damping')
    expect(suggested(hint('平衡时增加反应物，化学平衡怎样移动？'))).toContain('equilibrium')
    expect(suggested(hint('十二平均律和半音的频率比'))).toContain('temperament')
  })
  it('中断时序不顺带引入流水线与网络拥塞，专讲流水线和拥塞控制仍可找回', () => {
    const { title, point, topic, unit, questions } = groups['EMB-3']
    for (const { ask } of questions) {
      const plan = lesson(title, [title + ' ' + point], ask, unit)
      for (const name of ['reorder', 'pipeline', 'congestion']) expect(suggested(demosFor(view(title, ask), plan, topic))).not.toContain(name)
    }
    expect(suggested(hint('指令流水线与数据冒险'))).toContain('pipeline')
    expect(suggested(hint('TCP 拥塞控制'))).toContain('congestion')
  })
})
