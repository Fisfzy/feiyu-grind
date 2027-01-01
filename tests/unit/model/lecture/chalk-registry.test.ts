import { describe, expect, it } from 'vitest'

import { domains } from '@/core/model/lecture/chalk/names'
import { planQuestion, whatIf } from '@/core/model/lecture/chalk/prepare'
import { engineOf, engines } from '@/core/model/lecture/chalk/registry'
import { inspect, revise } from '@/core/model/lecture/chalk/state'
import type { Chalk, ChalkDomain } from '@/core/model/lecture/chalk/types'
import { ChalkSchema, ReviseSchema } from '@/core/model/lecture/chalk-schema'
import { StepSchema } from '@/core/model/lecture/schema'

// The kit engine takes a new set of conditions for an existing drawing.
const questions = {
  graph: '有向图 V={北,东,西,南,中}，E={(北,西),(北,东),(西,南),(东,南)}，从北做 BFS。',
  math: '函数 y=kx+1，k=3 和 y=-2x+4 的交点',
  circuit: '12 V 电源，8 Ω 和 4 Ω 先串联，再改成并联，干路电流怎样变化？',
  motion: '物体受力，向东 4 N，向北 3 N，求合力。',
  signal: 'D触发器 D=0111 CLK=0011，n=3 时的输出',
  matter: '氢气和氧气生成水怎么配平？',
  solid: '立体几何的截面怎么理解',
  flow: '生产线 A→B→C，工时 2、5、1 秒，4 件同时到，瓶颈在哪里？',
  quantum: 'E0=0 eV, E1=30 meV, E2=0.05 eV，温度为400K',
  linkage: 'A轮18齿，B轮42齿，A顺时针120转/分钟，B转得多快？',
  algebra: '线性方程组 0x+2y=4，3x+y=5',
  phasor: '交流电源 100 V，ω=100 rad/s，L=400 mH，C=250 μF 串联',
  exchange: '一共 100 人，初始甲有 60 人，每期甲到乙 10%，乙到甲 20%。2 期后？',
  chance: '掷两颗公平骰子，已知和为8，至少有一颗是5的概率是多少？',
  wave: '两支音叉一个是440Hz，另一个是442Hz，为什么出现拍频？',
  rig: '简支梁长 6 m，距左端 2 m 处有向下的 90 N 集中力，两端反力各是多少？',
  incline: '质量200克的滑块以8m/s沿倾角37°的斜面向上滑，sin37°=3/5，cos37°=4/5，静、动摩擦因数分别为0.5和0.25，g取10N/kg。',
  catalyst: '同温下 M ⇌ N，kf=0.23 s⁻¹，kr=0.11 s⁻¹，初始 N 占 32%，催化剂把两个方向同时加快 5 倍。7 秒后 N 占多少？',
  sightline: '从正上方看 3 米深的池底，水的折射率为 4/3，视深是多少？',
  linear: '把 7,8,7 依次入队，再出队两次',
  linked: '6 V 电源接 12 Ω 电阻，通电 8 秒，产生多少热量？',
  kit: '把 b 改成 6，c 改成 5',
} satisfies Record<ChalkDomain, string>

describe('chalk registry and replay', () => {
  it('registers every declared domain exactly once', () => {
    expect(engines.map(engine => engine.domain).sort()).toEqual([...domains].sort())
    expect(Object.keys(questions).sort()).toEqual([...domains].sort())
    for (const engine of engines) expect(engineOf(engine.domain)).toBe(engine)
  })

  it('routes a kit question to the board the learner is editing', () => {
    const board: Chalk = { type: 'chalk', domain: 'kit', id: 'demo', parts: [{ id: 'm', kind: 'use', of: 'parabola', a: 1, b: 2, c: -8 }] }
    const edited = whatIf(board, questions.kit, true)
    expect(edited).toMatchObject({ ok: true, state: { scene: { id: 'demo', domain: 'kit', parts: [{ b: 6, c: 5 }] } } })
    expect(board.parts[0]).toMatchObject({ b: 2, c: -8 })
  })

  it.each(domains.filter(domain => domain !== 'kit'))('routes, validates and replays %s', domain => {
    const plan = planQuestion({ text: questions[domain], id: 'demo', context: '', zh: true })
    expect(plan.why).toBeUndefined()
    expect(plan.steps[0]?.do).toMatchObject({ type: 'chalk', domain, id: 'demo' })
    let current: Chalk | undefined
    for (const step of plan.steps) {
      const action = StepSchema.parse(JSON.parse(JSON.stringify(step))).do
      if (action?.type !== 'chalk' && action?.type !== 'revise') throw Error('Expected chalk or revise')
      if (action.type === 'revise') expect(action.target).toBe(current?.id)
      const snapshot = action.type === 'chalk' ? inspect(action) : current && revise(current, action)
      if (!snapshot?.ok) throw Error(snapshot?.issues.join(', ') ?? 'Missing initial diagram')
      expect(snapshot.resolved.domain).toBe(domain)
      current = snapshot.scene
    }
  })
})

const initial: Chalk = {
  type: 'chalk', id: 'line', domain: 'linear', parts: [
    { id: 'lane', kind: 'lane', mode: 'both' },
    { id: 'a', kind: 'put', value: 2 },
    { id: 'b', kind: 'put', value: 5 },
    { id: 'out', kind: 'take' },
  ],
}

describe('chalk and revise wire format', () => {
  it.each(['prototype', 'constructor', 'innerHTML', 'dangerouslySetInnerHTML', 'onClick', 'style', 'a.b'])('rejects the field %s in both actions', field => {
    const part = { id: 'a', kind: 'put', [field]: 'invalid' }
    expect(ChalkSchema.safeParse({ ...initial, parts: [part] }).success).toBe(false)
    expect(ReviseSchema.safeParse({ type: 'revise', target: 'line', set: [{ id: 'a', [field]: 3 }] }).success).toBe(false)
  })

  it('rejects unknown domains, nested payloads, mixed arrays and oversized edits', () => {
    expect(ChalkSchema.safeParse({ ...initial, domain: 'unknown' }).success).toBe(false)
    for (const value of [{ nested: true }, [1, '2'], Array(129).fill(0), Infinity]) {
      expect(ChalkSchema.safeParse({ ...initial, parts: [{ id: 'a', kind: 'put', value }] }).success).toBe(false)
    }
    expect(ReviseSchema.safeParse({ type: 'revise', target: 'line', drop: Array(81).fill('a') }).success).toBe(false)
  })

  it('applies an edit atomically and leaves the original drawing reusable', () => {
    const before = ChalkSchema.parse(initial)
    const edit = ReviseSchema.parse({ type: 'revise', target: 'line', set: [{ id: 'a', value: 8 }] })
    const result = revise(before, edit)
    if (!result.ok) throw Error(result.issues.join(', '))
    expect(result.scene.parts[1]?.value).toBe(8)
    expect(revise(before, { ...edit, drop: ['missing'] }).ok).toBe(false)
    expect(before).toEqual(initial)
  })
})
