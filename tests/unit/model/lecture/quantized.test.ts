/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {orbitalShape,samples,stationaryMix} from '../../../../src/core/model/lecture/labs/quantized.js'
import {hardSphere,variational} from '../../../../src/core/model/lecture/labs/quantized-bound.js'
import {chsh,spinVector} from '../../../../src/core/model/lecture/labs/quantized-qubit.js'
import {seriesLine,zeemanLine} from '../../../../src/core/model/lecture/labs/quantized-spectral.js'
import {modelOf,settings} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'
it('量子叠加、轨道、测量和谱线分开',()=>{
  topics({oscillator:['量子谐振子','quantum harmonic oscillator'],hydrogen:['氢原子','氢原子轨道','hydrogen orbitals'],
    variation:['量子变分法','微扰理论','散射截面','hard sphere scattering'],bloch:['量子比特','Bloch 球','qubit'],
    bellpair:['量子纠缠','贝尔不等式','CHSH'],zeeman:['氢原子光谱','塞曼效应','Zeeman effect']},['诺贝尔奖金','球类运动'])
})
it('P47 密度积分、定态边界、半周期镜像与混态',()=>{
  const p=setup('oscillator')
  for(const q of [0,25,50,100])for(const t of [0,1.1,3]){
    const a=stationaryMix({...p,excited:q},t),other=stationaryMix({...p,excited:q},t+4)
    let right=0,total=0
    for(let j=0;j<4000;j++){
      const x=(j+.5)*.002
      total+=(a.density(x)+a.density(-x))*.002;right+=a.density(x)*.002
    }
    expect(total).toBeCloseTo(1,10);expect(right).toBeCloseTo(a.right,5)
    expect(a.density(.4)).toBeCloseTo(other.density(-.4),12)
    if(q===0||q===100)expect(a.right).toBe(.5)
  }
  expect(stationaryMix(p,4).right).toBeCloseTo(.10105772,7)
  expect(stationaryMix({...p,mixture:1},0).right).toBe(.5)
})
it('P48 壳层积分、节点、投影半径与抽样重放',()=>{
  expect(orbitalShape(0,1).inside).toBeCloseTo(1-5/Math.E**2,14)
  expect(orbitalShape(1,2).radial).toBe(0);expect(orbitalShape(2,3).density(0)).toBe(0)
  for(const state of [0,1,2]){
    expect(orbitalShape(state,0).inside).toBe(0)
    expect(orbitalShape(state,1e-8).inside).toBeGreaterThan(0)
    for(const r of [.09,1,3,5]){
      const f=(v:number)=>orbitalShape(state,v)
      expect((f(r+.00001).inside-f(r-.00001).inside)/.00002).toBeCloseTo(f(r).radial,8)
    }
    const a=samples(setup('hydrogen',{state}))
    expect(a).toEqual(samples(setup('hydrogen',{state})))
    if(!state)expect(a.filter(d=>d.r<=1)).toHaveLength(203)
    for(const d of a.slice(0,50))expect(Math.hypot(d.x,d.y,d.z)).toBeCloseTo(d.r,11)
  }
})
it('P49 变分上界与截断值、正碰与镜像、微分截面积分',()=>{
  const p=setup('variation'),a=variational(p,6)
  expect(a.exact).toBe(.6);expect(a.trial).toBeCloseTo(.68,13);expect(a.second).toBeLessThan(a.exact)
  expect(variational({...p,precision:1.2},6).gap).toBeCloseTo(0,14)
  for(const β of [.2,1,2,4]){
    const b=variational({...p,precision:β},6)
    expect(b.trial-b.exact).toBeCloseTo(b.gap,11)
  }
  expect(hardSphere({...p,offset:0},6).theta).toBe(Math.PI)
  expect(hardSphere({...p,offset:1},6).theta).toBe(0)
  expect(hardSphere({...p,offset:2},6).hit).toBe(false)
  const r=hardSphere(p,6)
  expect(r.Y).toBeCloseTo(-hardSphere({...p,offset:-.5},6).Y,12)
  expect(Math.hypot(r.dx,r.dy)).toBeCloseTo(1,13)
  const v=modelOf('variation')!.sample({...p,kind:1},6,true).metrics
  expect(4*Math.PI*Number(v[6]!.value)).toBeCloseTo(Number(v[5]!.value),13)
})
it('P50 纯退相位单调缩短横向，自旋极点、投影与同种子单次结果',()=>{
  const p=setup('bloch')
  expect(spinVector(p,8).length).toBeCloseTo(Math.exp(-2),13)
  expect(spinVector({...p,tilt:0},8).chance).toBe(1)
  expect(spinVector({...p,tilt:180},8).chance).toBe(0)
  expect(spinVector({...p},0).result).toBe(1)
  for(const t of [1.7,3,8]){
    const a=spinVector({...p,ideal:1},t)
    expect(a.purity).toBeCloseTo(1,12)
    expect(spinVector({...p,axis:1},t).chance).toBeCloseTo((1+spinVector(p,t).x)/2,12)
  }
})
it('P51 单态给 2√2，换测量方向仍无信号',()=>{
  const p=setup('bellpair')
  expect(chsh(p,8).S).toBeCloseTo(-2*Math.SQRT2,13)
  expect(chsh({...p,visibility:0},8).S).toBe(0)
  for(const t of [0,1.4,4,8])for(const a of chsh(p,t).pairs){
    expect(a.pp+a.pn).toBeCloseTo(.5,14);expect(a.pn+a.nn).toBeCloseTo(.5,14)
    expect(a.pp+a.pn+a.np+a.nn).toBeCloseTo(1,14)
  }
})
it('P52 氢系限，特斯拉单位，横纵两向观察的频率、权重和轴向暗线',()=>{
  const s=modelOf('zeeman')!,p=settings(s,{type:'physics',id:'x',model:'zeeman',params:[{key:'fieldT',value:1}]})
  expect(p.field).toBe(1000);expect(zeemanLine(p,6).split).toBeCloseTo(13.9962449171,10)
  expect(zeemanLine(p,0).split).toBe(0)
  expect(seriesLine(p,0).lambda).toBeCloseTo(656.469507,5)
  expect(seriesLine({...p,upper:2},6).lambda).toBeNull()
  expect(seriesLine({...p,upper:10000},6).lambda).toBeCloseTo(seriesLine(p,6).limit,4)
  for(const view of [0,31,90]){
    const a=zeemanLine({...p,view},6)
    expect(a.lines.reduce((s,r)=>s+r.weight,0)).toBeCloseTo(1,14)
    expect(a.profile(11)).toBeCloseTo(a.profile(-11),14)
    if(!view)expect(a.lines[1]!.weight).toBe(0)
  }
})
