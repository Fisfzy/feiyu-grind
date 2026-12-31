/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {diphoton,oscillation,spectrum,trajectory} from '../../../../src/core/model/lecture/labs/detectors.js'
import {cooling,domainState} from '../../../../src/core/model/lecture/labs/detectors-materials.js'
import {setup,topics} from './lab-examples.js'
it('径迹、振荡、磁滞、超导中英文题目，不混同显微镜与量子计算',()=>{
  topics({chamber:['不变质量','粒子探测器','双光子','invariant mass'],
    neutrino:['中微子振荡','neutrino oscillation'],domains:['磁滞回线','磁畴','magnetic domains'],
    meissner:['迈斯纳效应','超导','Meissner effect']},['游戏加速器','双光子显微镜','磁滞比较器'])
})
it('P67 半径、反号电荷和直线极限。逐条对照 CERN 5209 的原始 M 列，注入不改变背景',()=>{
  const p=setup('chamber'),a=trajectory(p,6)
  expect(a.radius).toBeCloseTo(2.00138,5)
  expect(Math.hypot(a.here.x,a.here.y)).toBeCloseTo(2)
  expect(a.xy(a.length,-1).y).toBe(-a.here.y)
  expect(trajectory({...p,magnet:0},6).here).toEqual({x:2,y:0})
  expect(trajectory({...p,pt:.2},6).hit).toBe(false)
  const M=[122.797901339,124.586979007,126.462830238,123.62254226,123.203886955,124.444405016,124.77691549,125.704970867,125.691479329,123.273270612]
  M.forEach((m,i)=>expect(diphoton(i).mass).toBeCloseTo(m,7))
  const r=spectrum({...p,view:2},6),q=spectrum({...p,view:2,signal:0},6)
  expect(r.base).toEqual(q.counts)
  expect(r.window-q.window).toBe(171)
  expect(r.counts.reduce((s,v)=>s+v)).toBe(1680)
  expect(spectrum({...p,view:2},6)).toEqual(r)
})
it('P68 500 km 的低谷、无混合极限、共轭概率和 L/E 不变性',()=>{
  const p=setup('neutrino'),a=oscillation(p,6)
  expect(a.same).toBeCloseTo(.000167788,8)
  expect(oscillation({...p,angle:0},6).same).toBe(1)
  expect(oscillation({...p,splitting:0},6).first).toBeNull()
  expect(a.probability(a.first!)).toBeCloseTo(1)
  for(const t of [0,.52,1,4,6]){
    const q=oscillation({...p,distance:1000,energy:2},t)
    expect(q.other+q.same).toBeCloseTo(1)
    expect(q.other).toBeCloseTo(oscillation(p,t).other)
  }
})
it('P69 撤场记忆、未达门槛不翻转，双支对称并核对每步的开关总和',()=>{
  const p=setup('domains')
  expect(domainState(p,0).M).toBe(0)
  expect(domainState(p,2)).toMatchObject({M:2/3,H:0,positive:20})
  expect(domainState(p,4)).toMatchObject({M:-2/3,H:0,positive:4})
  expect(domainState({...p,peak:.124},2).M).toBe(0)
  for(const t of [1,1.5,2,2.625,3]){
    const a=domainState(p,t),b=domainState(p,t+2)
    expect(a.M+b.M).toBeCloseTo(0)
    expect(a.M).toBeCloseTo((2*a.positive-24)/24)
    expect(a.history.at(-1)?.H).toBe(a.H)
  }
})
it('P70 理想导体冻结与超导平板，临界边界、两面边值、中心对称和厚板稳定性',()=>{
  const p=setup('meissner'),a=cooling(p,6)
  expect(a.center).toBeCloseTo(.000024947,8)
  expect(cooling({...p,ideal:1},6).center).toBe(.2)
  expect(cooling({...p,applied:.75},6).superconducting).toBe(false)
  expect(cooling({...p,temp:p.tc!},6).superconducting).toBe(false)
  for(const half of [1,10,10000]){
    const q=cooling({...p,half},6)
    expect(q.profile(-half)).toBeCloseTo(.2)
    expect(q.profile(half/3)).toBe(q.profile(-half/3))
    expect(q.center).toBeCloseTo(.2/Math.cosh(half/q.lambda!),10)
  }
})
