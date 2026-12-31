import {expect,it} from 'vitest'

import {precession} from '../../../../src/core/model/lecture/labs/continuum.js'
import {doublePendulum} from '../../../../src/core/model/lecture/labs/mechanics-double.js'
import {kepler,orbital,tau} from '../../../../src/core/model/lecture/labs/rigid-frame.js'
import {draws} from '../../../../src/core/model/lecture/labs/statistics.js'
import {modelOf} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup} from './lab-examples.js'

it.each(['rcflow','rlcprobe','equalarea','turntable','kineticbox','phasespace','noether','doublebob','normalmodes','gyro'])(
  '%s · the shorter demonstration can be sampled at the same physical time as its peer',
  name=>expect(modelOf(name)!.sharedEnd).toBe(true),
)
it('P14, P16 and P22 · finishing a race, cart run or packet transit still ends that event',()=>{
  for(const name of ['rollrace','energytrack','bernoulli'])expect(modelOf(name)!.sharedEnd).toBeFalsy()
})

it('P01 and P02 · sample the source after six time constants or two cycles',()=>{
  const rc=modelOf('rcflow')!.sample(setup('rcflow'),22.5,true)
  expect(Number(rc.metrics[1]!.value)).toBeCloseTo(10*Math.exp(-22.5),13)
  const ac=modelOf('rlcprobe')!.sample(setup('rlcprobe'),.025,true)
  expect(ac.metrics[1]!.value).toBeCloseTo(-10,10)
})

it('P18 · solve the current orbit while accumulating total angle and area',()=>{
  const fast=setup('equalarea',{eccentricity:0}),slow={...fast,eccentricity:.5}
  const time=orbital(slow).period/2,circle=kepler(fast,time)
  expect(circle.theta*360/tau).toBeCloseTo(509.11688,5)
  expect(circle.theta).toBeCloseTo(kepler(slow,time).old,10)
  for(const p of [fast,slow]){
    const {period,a,b}=orbital(p)
    for(const n of [1,2,6])for(const part of [0,1e-5,.35,.99999]){
      const s=kepler(p,period*part),v=kepler(p,period*(part+n))
      expect(v.x).toBeCloseTo(s.x,7)
      expect(v.y).toBeCloseTo(s.y,7)
      expect(v.theta).toBeCloseTo(s.theta+n*tau,10)
      expect(v.area/(Math.PI*a*b)).toBeCloseTo(part+n,10)
    }
  }
})

it('P19, P27, P28, P30 and P31 · continued translation and rotation',()=>{
  const values=(name:string,t:number,changes={})=>modelOf(name)!.sample(setup(name,changes),t,true).metrics.map(m=>Number(m.value))
  expect(values('turntable',3,{omega:Math.PI/2}).slice(0,3)).toEqual([0,3,3])
  expect(values('phasespace',.75*Math.PI,{k:0})[2]).toBeCloseTo(1+.75*Math.PI,10)
  expect(values('noether',3*Math.PI)[1]).toBeCloseTo(-1,10)
  const modes=values('normalmodes',3*Math.PI)
  expect([modes[1],modes[0],modes[5]]).toEqual([0,-1,1.25])
  const a=precession(setup('gyro',{spin:120,angle:60,gravity:9.8}))
  expect(a.radial*Math.cos(a.rate*2.7991233084)).toBeLessThan(0)
})

it('P29 · a longer recording extends the same solution and keeps the accuracy guard',()=>{
  const original=setup('doublebob',{span:8,gravity:9.8}),other={...original,span:12}
  const a=doublePendulum(original),b=doublePendulum(other)
  const first=a.at(6.217)
  for(const time of [7.99,8,8.01,9,12,8,3.28]){
    const r=a.at(time)
    expect(r.time).toBe(time)
    expect(r.dx).toBeCloseTo(b.at(time).dx,11)
  }
  expect(a.at(9).dx).toBeCloseTo(2.72168,4)
  expect(a.at(6.217)).toEqual(first)
  expect(a.end).toBe(8)
  expect(modelOf('doublebob')!.duration(original)).toBe(8)
  expect(doublePendulum({...original,gap:0}).at(9).dx).toBe(0)
  const bounded=doublePendulum({...original,theta1:0,theta2:0,gap:0})
  const stopped=bounded.at(120)
  expect(stopped.issue).toBe('size')
  expect(stopped.time).toBeLessThan(120)
  expect(bounded.at(9).issue).toBe('')
  expect(bounded.end).toBe(8)
})

it('P23 · count 862 wall impacts at the time on the shared clock',()=>{
  const p=setup('kineticbox',{temp:600,seed:41,number:96,volume:24,molar:28,moles:1})
  const time=.00251086634812273,rand=draws(41),L=Math.cbrt(.024)
  let hits=0,impulse=0
  const sample=()=>Math.sqrt(-2*Math.log(rand())*8.31446261815324*600/.028)*Math.cos(2*Math.PI*rand())
  for(let i=0;i<96;i++)for(const v of [sample(),sample(),sample()]){
    const start=rand()*L,first=v>0?L-start:start
    for(let d=first;d<=Math.abs(v)*time;d+=L){hits++;impulse+=2*.028*Math.abs(v)/96}
  }
  expect(hits).toBe(862)
  const value=modelOf('kineticbox')!.sample(p,time,true).metrics[3]!.value
  expect(parseFloat(String(value))).toBeCloseTo(impulse/(time*6*L*L*1000),3)
})
