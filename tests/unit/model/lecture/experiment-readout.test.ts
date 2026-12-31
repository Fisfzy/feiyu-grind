/* eslint-disable vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect, it } from 'vitest'

import { subjects } from '../../../../src/core/model/lecture/labs/catalog.js'
import { comparePosition, positionText } from '../../../../src/core/model/lecture/physics/prediction.js'
import { experimentFacts, modelOf, reading, settings, stopTime, studies } from '../../../../src/core/model/lecture/physics/registry.js'
import type { PhysicsAction } from '../../../../src/core/model/lecture/types.js'

const wave = (phase: number): PhysicsAction => ({
  type: 'physics', id: 'waves', model: 'interference', guess: '标出合波的振幅。',
  params: [{ key: 'a', value: 2.5 }, { key: 'b', value: 2.5 }, { key: 'phase', value: phase }],
})

it('振幅按面板的精度比较。显示成相同的数时，不能再说还差 0.004 cm', () => {
  const a = wave(90)
  expect(experimentFacts(a)).toContain('Amplitude=3.54cm')
  expect(positionText(a.model, Math.sqrt(12.5), true)).toBe('3.54 cm')
  expect(comparePosition(a, [3.54], 'zh')).toMatchObject({ close: true, text: '合波振幅是 3.54 cm，与你的标记重合。' })
  expect(comparePosition(a, [3.5], 'en').text).toContain('0.04 cm above your mark')
})

it('相差不到 0.001 cm，也按图示有效数字区分零和接近零', () => {
  const atZero = comparePosition(wave(180), [0], 'zh').text
  expect(atZero).toContain('合波振幅是 0 cm，与你的标记重合')
  const near = comparePosition(wave(179.99), [0], 'zh').text
  expect(near).toContain('0.00044 cm')
  expect(near).not.toContain('重合')
})

it('在揭晓帧，预测、板上读数和导师看到的数字相同', () => {
  const quantity: Record<string, number> = { pressure: 1, force: 2, latchclock: 3, chipvia: 3, clockslack: 2 }
  for (const model of ['heat', 'pressure', 'phase', 'motion', 'force', 'collision', 'interference', ...Object.keys(subjects)]) {
    const forecast = studies[model]?.forecast
    if (!forecast) continue
    const spec = modelOf(model)!
    const action: PhysicsAction = { type: 'physics', id: 'cue', model, guess: '请标一下。' }
    const p = settings(spec, action)
    const t = stopTime(action, p, spec)
    const answer = forecast.read(p, t)
    const primary = spec.sample(p, t, true).metrics[quantity[model] ?? 0]!
    // 热平衡是极限，有限时间的两杯水只要求在显示精度上相同。
    if (model !== 'heat') expect(primary.value, model).toBeCloseTo(answer, 8)
    expect(positionText(model, answer, true).split(/[% ]/)[0], model).toBe(reading(primary))
    expect(experimentFacts(action), model).toContain(primary.en + '=' + reading(primary) + primary.unit)
    expect(comparePosition(action, [answer], 'zh').text, model).toContain('重合')
  }
})

it('学生在图上看见的中心、阻力、速度和能量也须报给导师', () => {
  const a = { type: 'physics', id: 'cue', model: 'buoyancy' } as const
  expect(experimentFacts(a)).toContain('Centre above surface=-1cm')
  expect(experimentFacts(a, 0.25)).toContain('Drag (up positive)=-2.91N')
  expect(experimentFacts({ ...a, model: 'projectile', params: [
    { key: 'speed', value: 10 }, { key: 'angle', value: 60 },
  ] })).toContain('Horizontal v=5m/s')
  const atCentre = experimentFacts({ ...a, model: 'spring', at: 'equilibrium' })
  expect(atCentre).toContain('Velocity=-2.8m/s')
  expect(atCentre).toContain('Kinetic energy=3.92J')
  expect(atCentre).toContain('Spring energy=0J')
})

it('栈的预测对准输入编号，即使值都一样。滚动的预测对准赛道，提前看不到名次。',()=>{
  const a:PhysicsAction={type:'physics',id:'a',model:'lifo',guess:'标出编号',params:[
    {key:'after',value:2},{key:'v1',value:31},{key:'v2',value:31}]}
  expect(experimentFacts(a)).toContain('First popped ID=2')
  expect(experimentFacts(a)).toContain('Stack output=31')
  const race:PhysicsAction={type:'physics',id:'r',model:'rollrace'}
  expect(experimentFacts({...race,at:0})).toContain('First lane to finish=—')
  expect(experimentFacts({...race,at:'finish2'})).toContain('First lane to finish=1')
})

it('100 次全正面的尾概率有多小就写多小，等幅反相的波和正交混合的转化率才是 0', () => {
  const toss: PhysicsAction = {type:'physics',id:'a',model:'testtail',
    params:[{key:'hits',value:100},{key:'misses',value:0},{key:'nullRate',value:.5}]}
  const spec=modelOf('testtail')!
  const item=spec.sample(settings(spec,toss),5,true).metrics[0]!
  expect(Number(reading(item))*2**100).toBeCloseTo(1,4)
  expect(experimentFacts(toss)).toContain('Upper-tail p='+reading(item))
  expect(positionText('interference',studies.interference!.forecast!.read(settings(modelOf('interference')!,wave(180)),0),true)).toBe('0 cm')
  expect(experimentFacts(wave(180),.12345)).toContain('Net shift=0cm')
  const many:PhysicsAction={...toss,params:[{key:'hits',value:2000},{key:'alternate',value:.999}]}
  expect(experimentFacts(many)).toContain('Type II risk=< 1e−300')
  expect(experimentFacts({...many,params:[...many.params!.slice(0,1),{key:'alternate',value:1}]})).toContain('Type II risk=0')
  const nu:PhysicsAction = {type:'physics',id:'b',model:'neutrino',params:[{key:'angle',value:90}]}
  const osc=modelOf(nu.model)!
  expect(osc.sample(settings(osc,nu),1.2,true).metrics[1]!.value).toBe(0)
})

it('条件单独有效、组合越界时，备课和自己试都说明原因。改回原值后恢复读数', () => {
  const cases: [string, Record<string, number>][] = [
    ['hashring',{slot:4}], ['kvreuse',{length:7,window:4}], ['huffman',{a:0,b:0,c:0,d:0}],
    ['groupmeans',{binary:1,size:8}], ['newtonroot',{bisect:1,lo:1,hi:0}],
    ['bernoulli',{outlet:.5}], ['carnot',{cold:700}], ['doublebob',{upper:.001,span:120}],
    ['aberration',{kind:1,first:0,second:0}], ['zeeman',{kind:1,upper:2,lower:3}],
    ['zeeman',{field:1e7,wavelength:1e8}], ['strain',{frequency:1000}],
    ['plasma',{density:1e25,temperature:.001}], ['uncertainty',{width:1}],
  ]
  for (const [name,inputs] of cases) {
    const {spec,constraints}=subjects[name]!
    const init=Object.fromEntries(spec.controls.map(c=>[c.key,c.initial]))
    const p={...init,...inputs}
    const before=spec.sample(init,0,true)
    const reading=spec.sample(p,spec.duration(p),true)
    expect(reading.issue,name).toMatch(/[\u4e00-\u9fff]/)
    expect(reading.metrics.every(item=>item.value==='—'),name).toBe(true)
    expect(reading.formula).toBe('')
    expect(spec.sample(p,0,false).issue,name).toBe(constraints!(p).join(' '))
    expect(spec.sample(init,0,true)).toEqual(before)
    expect(before.issue,name).toBeUndefined()
  }
})
