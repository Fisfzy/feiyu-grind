/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {bending,deformation} from '../../../../src/core/model/lecture/labs/continuum-elastic.js'
import {channels,viscous} from '../../../../src/core/model/lecture/labs/continuum-flow.js'
import {cartEnergy,models} from '../../../../src/core/model/lecture/labs/rigid.js'
import {fluids,passage} from '../../../../src/core/model/lecture/labs/waveflow-fluid.js'
import {setup} from './lab-examples.js'

it('P16 · friction absorbs exactly 18 J at first contact, with no compression interval',()=>{
  const p=setup('energytrack',{height:.9,mu:.3,length:3,mass:2,gravity:10})
  const end=models.energytrack!.spec.duration(p),a=cartEnergy(p,end)
  expect(a.stopHere).toBe(true)
  expect(a.end).toBe(a.t2)
  expect(end).toBeCloseTo(2.2627417,6)
  expect([a.flat,a.x,a.v,a.heat]).toEqual([3,0,0,18])
  expect(models.energytrack!.moments(p,end).map(m=>m.key)).toEqual(['top','bottom','end'])
  expect(cartEnergy({...p,height:.8},end).flat).toBeLessThan(3)
  expect(cartEnergy({...p,height:1},0).max).toBeGreaterThan(0)
})

it('P22 · nonpositive outlet pressure invalidates the entire steady solution',()=>{
  const base=setup('bernoulli',{inlet:11,outlet:1.5,speed:2,density:900})
  for(const pressure of [95,90,100]){
    const p={...base,pressure},a=passage(p)
    expect(a.at(1).pressure).toBeCloseTo(pressure-95,10)
    if(pressure===95)expect(a.at(1).pressure).toBe(0)
    expect(a.ok).toBe(pressure>95)
    for(const zh of [true,false]){
      const s=fluids.bernoulli!.spec.sample(p,a.T,zh)
      expect(!!s.issue).toBe(!a.ok)
      if(!a.ok)expect(s.metrics.every(m=>m.value==='—')).toBe(true)
    }
  }
})

it('P32 · depth/span equal to 0.1 is inside the teaching range in both orientations',()=>{
  const p=setup('beam',{flip:1,length:.35,width:35})
  expect([34,35,36].map(width=>bending({...p,width},6).issue)).toEqual(['','','deep'])
  expect(bending({...p,width:70,length:.7},6).issue).toBe('')
  expect(bending({...p,flip:0,height:35},6).issue).toBe('')
  expect(deformation.beam!.spec.sample(p,6,true).metrics[0]!.value).toBeCloseTo(.02,8)
})

it('P33 · Re = 2300 is a trial only, including reverse flow',()=>{
  const p=setup('poiseuille',{radius:1,length:.9,rho:920,viscosity:.1})
  for(const drop of [90,-90,85,95]){
    const q={...p,drop},a=viscous(q,6)
    expect(a.laminar).toBe(Math.abs(drop)<90)
    if(Math.abs(drop)===90)expect(a.Re).toBe(2300)
    for(const zh of [true,false]){
      const s=channels.poiseuille!.spec.sample(q,6,zh)
      expect(s.metrics[4]!.value).toBe(a.laminar?a.Q*6:'—')
      expect(s.note.includes('2300')).toBe(!a.laminar)
    }
  }
})
