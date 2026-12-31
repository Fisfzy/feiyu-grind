/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {interferenceAt,pairSlit,polar} from '../../../../src/core/model/lecture/labs/optical.js'
import {boost,photon} from '../../../../src/core/model/lecture/labs/optical-frames.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import {setup,topics} from './lab-examples.js'
it('光栅与光栅化、同时性与事务分开',()=>topics({
  twoslit:['双缝干涉','double slit interference'],grating:['单缝衍射','光栅','diffraction grating'],malus:['偏振片','Malus law'],
  lightclock:['光钟','time dilation'],simultaneity:['同时性','时空图','Lorentz transformation'],
},['图像光栅扫描','电子双缝']))
it('跨学科提问不抢课题',()=>{
  expect(matches('数据库事务的同时性')).toContain('snapshot')
  expect(matches('数据库事务的同时性')).not.toContain('simultaneity')
  expect(matches('引力时间膨胀')).not.toContain('lightclock')
  expect(matches('光栅化')).not.toContain('grating')
})
it('相长、相消和遮挡，左右两边强度相等',()=>{
  const p=setup('twoslit')
  expect(pairSlit(p,0).I).toBe(4)
  expect(pairSlit(p,.0025).I).toBe(0)
  expect(pairSlit({...p,block:1},.0025).I).toBe(1)
  expect(pairSlit(p,.0012).I).toBeCloseTo(pairSlit(p,-.0012).I,12)
  expect(pairSlit(p,1).offset).toBeNull()
})
it('暗纹变宽，阵列主峰也会缺级，中心连续',()=>{
  const p=setup('grating',{count:4})
  expect(interferenceAt(p,.05)).toMatchObject({gain:1,I:0})
  expect(interferenceAt(p,.025).I).toBeCloseTo(4/Math.PI**2,12)
  expect(interferenceAt({...p,width:5},0).first).toBe(.1)
  expect(interferenceAt({...p,width:.4},0).dark).toBeNull()
  for(const count of [1,7,1000000]){
    expect(interferenceAt({...p,count},0).I).toBe(1)
    expect(interferenceAt({...p,count},.012).I).toBeCloseTo(interferenceAt({...p,count},-.012).I,11)
  }
})
it('额外一片可以提亮，透过各级不会凭空放大',()=>{
  const p=setup('malus')
  expect(polar(p,2).out).toBeCloseTo(.25)
  expect(polar({...p,insert:0},2).out).toBe(0)
  for(const middle of [0,32,45,90,150]){
    const a=polar({...p,middle},2)
    expect(a.out).toBeLessThanOrEqual(a.i)
    expect(a.out).toBeCloseTo(polar({...p,middle:middle-180},2).out,12)
  }
})
it('光钟两段都满足勾股关系，换方向或静止',()=>{
  const p=setup('lightclock')
  expect(photon(p,4).travel).toBeCloseTo(7.5)
  expect(photon({...p,beta:0},4).travel).toBeCloseTo(6)
  for(const beta of [-.99,.6,.9]){
    const b=photon({...p,beta},2)
    expect(b.travel**2).toBeCloseTo(b.x*b.x+b.y*b.y,10)
    expect(b.time).toBe(photon({...p,beta:-beta},2).time)
  }
})
it('类空事件可换序，类时与类光保持先后和间隔',()=>{
  const p=setup('simultaneity')
  expect(boost(p,4).next).toBeCloseTo(-3)
  expect(boost({...p,beta:-.6},4).next).toBeCloseTo(3)
  for(const dt of [4,5])for(const beta of [-.88,0,.99]){
    const a=boost({...p,dt,beta},4)
    expect(a.next).toBeGreaterThan(0)
    expect(a.next**2-a.space**2).toBeCloseTo(a.interval,9)
  }
})
