/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {action,hamilton} from '../../../../src/core/model/lecture/labs/mechanics.js'
import {doublePendulum,pairSystem} from '../../../../src/core/model/lecture/labs/mechanics-double.js'
import {modes} from '../../../../src/core/model/lecture/labs/mechanics-pendula.js'
import {symmetric} from '../../../../src/core/model/lecture/labs/mechanics-symmetry.js'
import {setup,topics} from './lab-examples.js'
it('分析力学与简正模和旧单摆各自独立',()=>{
  topics({actionpath:['最小作用量','驻定作用量','least action'],phasespace:['相空间','刘维尔定理','phase space','Liouville theorem'],
    noether:['诺特定理','Noether theorem'],doublebob:['双摆','double pendulum'],pendulum:['单摆'],
    normalmodes:['耦合振子','简正模','coupled oscillators','normal modes']},['量子哈密顿量','倒立摆','正常工作模式','normal model'])
})
it('P26 固定端点的符号、临界时间、反射对称和独立中点求积',()=>{
  const p=setup('actionpath'),T=p.span!,z=action(p,T)
  expect(z.eta).toBe(0);expect(z.delta).toBeCloseTo(-5*Math.PI/24,12)
  expect(action({...p,mode:2},T).delta).toBeCloseTo(7*Math.PI/24,12)
  expect(action({...p,span:Math.PI},Math.PI).delta).toBeCloseTo(0,13)
  expect(action({...p,bend:-1},T).delta).toBe(z.delta)
  const h=2.01/4096
  let s=0
  for(let i=0;i<4096;i++){
    const t=h*(i+.5),x=Math.sin(t)+Math.sin(2*t/3),v=Math.cos(t)+2*Math.cos(2*t/3)/3
    s+=h*(v*v-x*x)/2
  }
  expect(action(p,2.01).trial).toBeCloseTo(s,6)
})
it('P27 同位不同动量，相空间面积、能量和时间可逆',()=>{
  const p=setup('phasespace'),a=hamilton(p,Math.PI/2)
  expect(a.now.x).toBeCloseTo(a.twin.x,13);expect(a.now.p).toBeCloseTo(-a.twin.p,13)
  for(const k of [0,4,20])for(const t of [0,.36,1.13,3]){
    const b=hamilton({...p,k},t)
    expect(b.H).toBeCloseTo((1+k)/2,12);expect(b.area).toBeCloseTo(.48,13)
    const start=b.shift(b.now,-t)
    expect(start.x).toBeCloseTo(1,13);expect(start.p).toBeCloseTo(1,13)
    const area=b.vertices.reduce((s,v,i,vs)=>s+v.x*vs[(i+1)%4]!.p-v.p*vs[(i+1)%4]!.x,0)/2
    expect(area).toBeCloseTo(b.area,12)
  }
})
it('P28 切换做功、对称方向的动量和破坏旋转对称后的角动量变化',()=>{
  const p=setup('noether'),t=Math.PI/4
  expect(symmetric({...p,kind:3},t).work).toBeCloseTo(1.25,13)
  expect(symmetric({...p,kind:2},t).L).toBeCloseTo(5*Math.SQRT2/4,13)
  for(const kind of [0,1,2,3])for(const dt of [0,t-1e-8,t,t+1e-8,4]){
    const a=symmetric({...p,kind},dt)
    if(kind===0)expect(a.px).toBe(1)
    if(kind===1||kind===3)expect(a.L).toBeCloseTo(1,12)
    expect(a.energy-a.work).toBeCloseTo(symmetric({...p,kind},0).energy,12)
  }
})
it('P29 竖直静止、起角差、杆长、同初值重放、步长交叉验证及停止条件',()=>{
  const p=setup('doublebob'),a=doublePendulum(p),z=a.at(0)
  expect(z.dx).toBeCloseTo(2*Math.sin(Math.PI/3600),13)
  expect(pairSystem(p).derivative([0,0,0,0]).every(x=>x===0)).toBe(true)
  expect(doublePendulum({...p,gap:0}).at(8).dx).toBe(0)
  expect(doublePendulum({...p,mass1:.001,mass2:1e4}).limit).toBe('size')
  for(const t of [.23,1,6.217,8]){
    const v=a.at(t)
    expect(Math.hypot(v.a.X-v.a.x,v.a.Y-v.a.y)).toBeCloseTo(1,13)
    expect(Math.abs(v.drift)).toBeLessThan(1e-5);expect(v.check).toBeLessThan(.00005)
  }
  expect(a.at(8).dx).toBeCloseTo(1.1448,3)
  expect(doublePendulum({...p}).at(6.217)).toEqual(a.at(6.217))
})
it('P30 两种模态、撤掉中间弹簧、能量分摊和交换对称',()=>{
  const p=setup('normalmodes'),a=modes(p,Math.PI)
  expect(a.y).toBe(-1);expect(a.B).toBe(.5);expect(a.C).toBe(.75)
  for(const t of [0,Math.PI/2,Math.PI,2.13]){
    const v=modes(p,t)
    expect(v.A+v.B+v.C).toBeCloseTo(1.25,13)
    expect(modes({...p,right:1},t).C).toBe(0)
    expect(modes({...p,link:0},t).y).toBe(0)
    expect(modes({...p,left:0,right:1},t).x).toBe(v.y)
  }
})
