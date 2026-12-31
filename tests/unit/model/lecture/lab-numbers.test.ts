/* eslint-disable vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import { keyOf, playbackRate, rulerFor, valueOf } from '../../../../src/core/model/lecture/physics/controls.js'
import { gasAt, heatAt } from '../../../../src/core/model/lecture/physics/fluids.js'
import { motionAt } from '../../../../src/core/model/lecture/physics/mechanics.js'
import { moments } from '../../../../src/core/model/lecture/physics/moments.js'
import { checkModel, experimentFacts, modelOf, settings, stopTime, studies } from '../../../../src/core/model/lecture/physics/registry.js'
import { induction, transverse } from '../../../../src/core/model/lecture/physics/waves.js'
import type { PhysicsAction } from '../../../../src/core/model/lecture/types.js'
import { exercises } from './lab-inputs.js'

function example(model: string, values: Record<string,number>): PhysicsAction {
  return { type:'physics', model, id:'sample', params:Object.entries(values).map(([key,value]) => ({key,value})) }
}

describe('题面条件、尺子和回执', () => {
  it('题目的数能直接用。缩放不能改动计算、预测或关键时刻', () => {
    for (const [name, values] of exercises) {
      const spec = modelOf(name)!, action = example(name, values)
      expect(checkModel(action), name).toEqual([])
      const p = settings(spec, action), end = spec.duration(p)
      for (const entry of action.params!) expect(p[keyOf(entry.key)], name).toBe(valueOf(entry))
      for (const c of spec.controls) {
        const val = p[c.key]!, rail = rulerFor(c, val, p)
        expect(rail.min >= c.min && rail.min <= val && rail.max >= val && rail.max <= c.max, name + '.' + c.key).toBe(true)
        expect(rail.step).toBeGreaterThan(0)
      }
      const forecast = studies[name]?.forecast
      if (forecast) {
        const answer = forecast.read(p,stopTime({ ...action, at:spec.predictAt }, p, spec))
        const { min, max } = forecast.scale(p)
        expect(answer >= min - 1e-9 && answer <= max + 1e-9, name).toBe(true)
      }
      expect(experimentFacts(action)).not.toMatch(/NaN|Infinity|undefined/)
      for (const at of moments(name,p,end)) expect(at.t >= 0 && at.t <= end+1e-8,name+' '+at.key).toBe(true)
    }
  })

  it('改时间倍率只改回放速度。4 s 刹停，波长 68 m，0.5 T 与 500 mT 是同一条件', () => {
    const p = { speed:20, acceleration:-5 }
    const time = stopTime({...example('motion',p),at:'turn'},p,modelOf('motion')!)
    expect(time).toBe(4)
    const later={speed:20,acceleration:-2},spec=modelOf('motion')!
    expect(stopTime({...example('motion',later),at:'turn'},later,spec)).toBe(10)
    expect(motionAt(later,10)).toMatchObject({x:100,v:0})
    expect(spec.duration({speed:4,acceleration:-.25})).toBe(6)
    expect(motionAt(p,time)).toMatchObject({x:40,v:0,distance:40})
    expect(transverse({frequency:5,speed:340},0).wavelength).toBe(68)
    const coil = modelOf('induction')!, a = example('induction',{fieldT:.5,frequency:50})
    expect(checkModel(a)).toEqual([])
    const raw = settings(coil,a)
    expect(raw).toEqual({field:500,frequency:50})
    expect(induction(raw,.005).emf).toBeCloseTo(500*Math.PI)
    expect(coil.duration(raw)).toBe(.02)
    expect(.02/playbackRate(.02,coil.speed)).toBeGreaterThanOrEqual(2.5)
    expect(checkModel(example('induction',{fieldT:.5,field:500}))).not.toEqual([])
    expect(gasAt({volume:22.4,temperature:273.15,moles:1}).absolute).toBeCloseTo(101.39,1)
    expect(heatAt({hot:50,cold:50},10).heat).toBeCloseTo(0)
  })

  it('滴定只在题目没定上限时重选横轴。改变条件后重算当量点，明写的上限优先', () => {
    const spec=modelOf('titration')!
    const p=settings(spec,example('titration',{acid:1}))
    expect(p).toMatchObject({initial:25,acid:1,base:.1,maxVolume:500})
    expect(moments('titration',p,6).find(m=>m.key==='eq')?.t).toBe(3)
    const limited=settings(spec,example('titration',{acid:1,maxVolume:50}))
    expect(limited.maxVolume).toBe(50)
    expect(moments('titration',limited,6).some(m=>m.key==='eq')).toBe(false)
    expect(settings(spec,example('titration',{acid:.2,base:.05})).maxVolume).toBe(50)
    const small=settings(spec,example('titration',{acid:.0001,base:1,initial:1}))
    expect(small.maxVolume).toBe(.0002)
  })

  it('从题设的负权重能拖到相反数，对比只换符号，不换权重大小', () => {
    const spec=modelOf('backprop')!
    for(const w of [-10,-3.2,3,10]){
      const p=settings(spec,example('backprop',{weight:w}))
      const rail=rulerFor(spec.controls[0]!,w)
      expect(rail.min<=-w && rail.max>=-w).toBe(true)
      expect(studies.backprop!.compare!(p)).toEqual({...p,weight:-w})
    }
  })

  it('滑块能越过改变现象的临界值，拖动时不追着本次的读数跑', () => {
    for (const [name,key,values,point] of [
      ['buoyancy','density',{density:600,fluid:1000},1000],
      ['buoyancy','density',{density:700,fluid:13600},13600],
      ['lens','distance',{distance:60,focal:8},8],
      ['population','start',{start:100,limit:1000},1000],
      ['force','force',{force:5,friction:.4,gravity:10,mass:50},200],
    ] as const) {
      const spec=modelOf(name)!, control=spec.controls.find(c=>c.key===key)!
      const p=settings(spec,example(name,values))
      const rail=rulerFor(control,p[key]!,p)
      expect(rail.min,name).toBeLessThan(point)
      expect(rail.max,name).toBeGreaterThan(point)
      expect(rulerFor(control,p[key]!,{...p,[key]:rail.max})).toEqual(rail)
    }
  })

  it('错误说明区分物理假设、有限选项和数值范围', () => {
    expect(checkModel(example('collision',{restitution:1.3})).join()).toContain('passive impact')
    expect(checkModel(example('buoyancy',{centre:-20})).join()).toContain('grate')
    expect(checkModel(example('coin',{chance:50})).join()).toContain('fraction')
    expect(checkModel(example('traversal',{method:8})).join()).toContain('0=BFS, 1=DFS')
  })

  it('不舍入离散数量，也不接受假设不成立的输入', () => {
    for (const [name, params] of [
      ['pendulum',{angle:92}], ['heat',{cold:48,hot:15}], ['magnetic',{speed:30000}],
      ['field',{radius:0}], ['lens',{focal:-8}], ['gas',{temperature:0}],
      ['recursion',{input:3.5}], ['repay',{periods:3.5}], ['coin',{trials:-2}],
    ] as const) expect(checkModel(example(name,params)), name).not.toEqual([])
  })
})

it('历史记录、语句结构和指针操作不塞算式，来源的章节号不混入标记符',()=>{
  for(const name of ['voyage','surrender','dustBowl','attachment','pastContinuous','unlockable','linked']){
    const action=example(name,{}),spec=modelOf(name)!
    expect(spec.sample(settings(spec,action),0,true).formula).toBe('')
    expect(experimentFacts(action)).not.toContain(', ,')
  }
  for(const name of ['beats','connectives','premises','inference']){
    expect(studies[name]!.source).not.toContain('`')
  }
})
