/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {fronts,stringWave} from '../../../../src/core/model/lecture/labs/waveflow.js'
import {molecules,passage} from '../../../../src/core/model/lecture/labs/waveflow-fluid.js'
import {checkModel} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'
it('驻波、激波、动理论与管道的入口',()=>topics({
  standing:['驻波','standing wave'],doppler:['多普勒效应','激波','Doppler effect'],bernoulli:['伯努利方程','文丘里','Bernoulli equation'],
  kineticbox:['分子动理论','分子速率分布','kinetic theory of gases'],
},['伯努利微分方程','医学多普勒','天线驻波比']))
it('波节净功率为 0，能量密度可非零，积分后总能量不变',()=>{
  const p=setup('standing')
  expect(stringWave(p,0).nu).toBe(20)
  expect(stringWave(p,0).elastic).toBeCloseTo(.00015791367,10)
  expect(stringWave(p,1).right).toBeCloseTo(.001,10)
  for(const t of [0,.3,1,1.5]){
    const a=stringWave(p,t)
    expect(Math.abs(a.power)).toBe(0)
    let E=0
    for(let i=0;i<100;i++){
      const b=stringWave(p,t,(i+.5)/100)
      E+=(b.kinetic+b.elastic)/100
      expect(b.left+b.right).toBeCloseTo(b.y,12)
    }
    expect(E).toBeCloseTo(a.total,12)
  }
})
it('波面来自各自的发射点，亚声速前后间距、声速极限与马赫角',()=>{
  const p=setup('doppler')
  expect(fronts(p,0).measured).toBe(400)
  expect(fronts(p,1).measured).toBe(400)
  expect(fronts(p,2).measured).toBeNull()
  expect(fronts(p,4).measured).toBe(240)
  const q=fronts({...p,velocity:340},1)
  for(const b of q.waves)expect(b.x+b.r).toBeCloseTo(q.x,10)
  const a=fronts({...p,velocity:680},1)
  expect(a.angle).toBeCloseTo(Math.PI/6)
  for(const b of a.waves)expect((a.x-b.x)*Math.sin(a.angle!)).toBeCloseTo(b.r,10)
})
it('体积积分能反求路程，流量和总压不变，绝对压强为负时停止',()=>{
  const p=setup('bernoulli')
  expect(passage(p).at(1)).toMatchObject({pressure:114,u:4})
  for(const outlet of [5,10,15]){
    const a=passage({...p,outlet})
    for(const f of [0,.25,.32,.63,.75,1]){
      expect(a.x(a.time(f))).toBeCloseTo(f,11)
      const b=a.at(f)
      expect(b.u*b.A).toBeCloseTo(a.Q,10)
      expect(b.pressure+.5*b.u**2).toBeCloseTo(122,10)
    }
  }
  expect(checkModel({type:'physics',id:'p',model:'bernoulli',params:[{key:'outlet',value:.5}]}).join()).toContain('absolute pressure')
})
it('三维弹性反射，回放和速率保持，六面冲量估计趋于样本压力',()=>{
  const p=setup('kineticbox'),a=molecules(p,0),b=molecules(p,a.end)
  expect(a.rms).toBeCloseTo(516.962846,5)
  expect(a.pressure).toBeCloseTo(103.930783,5)
  expect(a.wallP).toBeNull()
  expect(a.dots.map(x=>x.v)).toEqual(b.dots.map(x=>x.v))
  expect(b.dots).toEqual(molecules(p,a.end).dots)
  for(const d of b.dots)for(const x of [d.x,d.y,d.z])expect(x>=0&&x<=1).toBe(true)
  expect(molecules(p,a.end*1e6).wallP).toBeCloseTo(b.estimated,4)
  expect(molecules({...p,temp:600},0).rms).toBeCloseTo(Math.SQRT2*a.rms,8)
})
