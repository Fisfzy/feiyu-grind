/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {gap,gapValid,insertSlab} from '../../../../src/core/model/lecture/labs/photonics.js'
import {laser,solveLight} from '../../../../src/core/model/lecture/labs/photonics-laser.js'
import {objective,surfaceRay} from '../../../../src/core/model/lecture/labs/photonics-lens.js'
import {aperture,exposure,plate} from '../../../../src/core/model/lecture/labs/photonics-plate.js'
import {setup,topics} from './lab-examples.js'
it('光学、电磁场和光纤的自然课题',()=>{
  topics({maxwellgap:['位移电流','偶极天线','displacement current'],dielectric:['电介质','平行板电容器','dielectric slab'],
    aberration:['色差','透镜组','凸透镜的球差','chromatic aberration'],inversionlight:['激光','粒子数反转','laser','laser threshold'],
    hologram:['全息图','光纤','holography','optical fiber']},['色差仪操作','激光打印机','光纤套餐','打印机的色差'])
})
it('P36 半径减半，电流只算四分之一。板边连续，半周后换号。',()=>{
  const p=setup('maxwellgap'),a=gap(p,0),b=gap({...p,distance:5},0)
  expect(a.included).toBe(.25);expect(a.B*1e6).toBeCloseTo(2,8)
  expect(gap({...p,distance:0},0).B).toBe(0)
  expect(gap({...p,distance:10},0).B*2).toBeCloseTo(b.B,14)
  expect(gap(p,4).B).toBe(-a.B)
  expect(gap(p,2).B).toBe(0)
  expect(gap(p,0).power).toBe(0);expect(gap(p,2).power).toBe(1)
  expect(gap(p,1.1).power).toBeCloseTo(gap(p,5.1).power,13)
  expect(gapValid({...p,frequency:1e10})).toBe(false)
})
it('P37 断开时电荷固定，接通后电源做功分成场能和机械功。',()=>{
  const p=setup('dielectric'),q0=insertSlab(p,0).Q
  expect(insertSlab(p,6).V).toBe(2.5);expect(insertSlab(p,3).V).toBe(4)
  for(const t of [0,.12,4,6])for(const fixed of [0,1]){
    const a=insertSlab({...p,fixed},t)
    expect(a.loaded+a.vacuum).toBeCloseTo(a.Q,19)
    if(fixed)expect(a.Q).toBeCloseTo(q0,20)
    else expect(a.W-a.initial).toBeCloseTo(a.work*.5,20)
    expect(insertSlab({...p,kappa:1},t).Q).toBe(q0)
  }
})
it('P38 单球面由折射定律独立验交点，薄透镜分开检查接触和无焦条件。',()=>{
  const p=setup('aberration'),r=surfaceRay(10,1.5,.8)
  expect(r.paraxial).toBe(30);expect(r.hit).toBeCloseTo(4,12)
  for(const h of [-1,-.8,0,.8,1]){
    const a=surfaceRay(10,1.5,h)
    const θ=Math.asin(h)-Math.atan2(a.tip,a.focus-a.hit)
    expect(Math.sin(θ)*1.5).toBeCloseTo(h,13)
    expect(a.focus).toBe(surfaceRay(10,1.5,-h).focus)
  }
  expect(objective(p,0).effective).toBe(5)
  expect(objective(p,6).effective).toBeNull()
  expect(objective({...p,first:0},6).invalid).toBe(true)
  const pair=objective(p,2)
  expect(pair.A+pair.back!*pair.C).toBeCloseTo(0,14)
})
it('P39 解析暗解与非零稳态、网格加密和阈值插值',()=>{
  const p=setup('inversionlight'),a=laser(p),b=solveLight(p,2)
  expect(a.at(a.reach!).d).toBeCloseTo(1,13)
  expect(b.reach).toBeCloseTo(a.reach!,5);expect(a.at(2).s).toBeCloseTo(b.at(2).s,9)
  expect(a.at(a.peak).d).toBe(1);expect(a.at(a.peak).s).toBeCloseTo(1.72668,4)
  const dark=laser({...p,seed:0})
  expect(dark.at(1).s).toBe(0);expect(dark.at(1).d).toBeCloseTo(2*(1-Math.exp(-1)),8)
  const steady=laser({...p,seed:1,inversion:1})
  expect(steady.at(10)).toEqual({d:1,s:1})
  expect(laser({...p,lifetime:1000,pump:300}).trip).toBe(true)
})
it('P40 原始强度逐点 DFT 复核，半片中峰、接收边界和折射定律',()=>{
  for(const n of [1,8,63,64,128])for(const q of [18,24,25,31.75,32,40,42.5]){
    let re=0,im=0
    for(let j=0;j<n;j++){
      re+=exposure(j)*Math.cos(2*Math.PI*j*q/128);im-=exposure(j)*Math.sin(2*Math.PI*j*q/128)
    }
    expect(aperture(n,q)).toBeCloseTo(9*(re*re+im*im)/128**2,11)
  }
  expect(aperture(64,32)).toBeCloseTo(.25,12)
  const p=setup('hologram'),a=plate(p,6)
  expect(a.guided).toBe(true);expect(plate({...p,launch:a.angle},6).grazing).toBe(true)
  expect(plate({...p,launch:25},6).guided).toBe(false)
  expect(Math.sin(a.beta)*p.core!).toBeCloseTo(Math.sin(a.theta),13)
  expect(plate({...p,clad:p.core!},6).guided).toBe(false)
})
