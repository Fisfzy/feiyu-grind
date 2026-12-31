/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {chambers,engine} from '../../../../src/core/model/lecture/labs/thermo.js'
import {meniscus,spectral,spectrum,transferHeat,wien} from '../../../../src/core/model/lecture/labs/thermo-transfer.js'
import {checkModel} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'
it('传热、辐射、熵和毛细作用',()=>topics({
  carnot:['卡诺循环','heat engine efficiency'],entropy:['玻尔兹曼熵','热力学熵','entropy and microstates'],
  contactheat:['导热','热对流','热传导','thermal effusivity'],planck:['黑体辐射','Planck spectrum'],capillary:['毛细现象','表面张力','capillary rise'],
},['毛细血管','肺泡表面张力','肥皂泡的表面张力']))
it('卡诺循环积分、等温极限和绝热约束',()=>{
  const p=setup('carnot'),a=engine(p,4)
  expect(a.eta).toBe(.5)
  expect(a.qh).toBeCloseTo(3457.88779,4)
  expect(a.work).toBeCloseTo(a.qc,9)
  expect(engine({...p,cold:600},4).work).toBe(0)
  expect(checkModel({type:'physics',id:'p',model:'carnot',params:[{key:'cold',value:700}]}).join()).toContain('Heat engine')
  let sum=0
  for(let i=1;i<=4000;i++){
    const b=engine(p,i/1000),c=engine(p,(i-1)/1000)
    sum+=(b.P+c.P)*(b.V-c.V)/2
    if(c.i%2===1)expect(b.P*b.V**p.adiabatic!).toBeCloseTo(c.P*c.V**p.adiabatic!,6)
  }
  expect(sum).toBeCloseTo(a.work,2)
})
it('微观状态数、单粒子极限、公平分配和固定回放',()=>{
  const p=setup('entropy'),a=chambers(p,6)
  expect(Math.exp(a.S(4))).toBeCloseTo(70)
  expect(a.first).toBe(5)
  expect(Math.exp(a.history[5]!)).toBeCloseTo(8)
  expect(chambers({...p,number:1},4).entropy).toBe(0)
  expect(chambers(p,6).cells).toEqual(a.cells)
  expect(a.cells.filter(Boolean)).toHaveLength(a.k)
  let count=0
  for(let i=0;i<=8;i++){expect(a.S(i)).toBe(a.S(8-i));count+=Math.exp(a.S(i))}
  expect(count).toBeCloseTo(256)
})
it('理想接触平方根时间律，环境换热另算',()=>{
  const p=setup('contactheat'),a=transferHeat(p,4),b=transferHeat(p,1)
  expect(a.wood.contact).toBe(28.25)
  expect(a.metal.contact).toBeCloseTo(21.09091,4)
  expect(a.metal.Q).toBeCloseTo(2*b.metal.Q,8)
  expect(a.conv).toBe(4*b.conv)
  expect(a.rad).toBe(4*b.rad)
  expect(transferHeat({...p,object:32},4).metal.Q).toBe(0)
  expect(transferHeat({...p,object:32,surface:20},4).rad).toBeCloseTo(-a.rad)
})
it('按波长的峰值与积分出射功率有不同的温标指数',()=>{
  const a=spectrum({temp:3000},2),b=spectrum({temp:6000},2)
  expect(a.peak).toBeCloseTo(965.924,3)
  expect(a.top).toBeGreaterThan(spectral(3000,a.peak*.999).value)
  expect(a.top).toBeGreaterThan(spectral(3000,a.peak*1.001).value)
  expect(b.top/a.top).toBeCloseTo(32,9)
  expect(b.total/a.total).toBeCloseTo(16,10)
  expect(spectrum({temp:.001},2).peak*.001).toBeCloseTo(wien)
})
it('毛细平衡用 SI 量纲，翻转接触角和上下液面',()=>{
  const p=setup('capillary',{gravity:10})
  expect(meniscus(p,4).h).toBeCloseTo(.0288)
  expect(meniscus({...p,angle:90},4).h).toBe(0)
  for(const angle of [0,45,90,120,180]){
    const a=meniscus({...p,angle},3)
    expect(a.force).toBeCloseTo(a.weight,14)
    expect(a.h).toBeCloseTo(-meniscus({...p,angle:180-angle},3).h,12)
  }
})
