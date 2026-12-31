/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {response,solution} from '../../../../src/core/model/lecture/labs/differential.js'
import {arc,flow,sliceRegion,slopeMap,tangency} from '../../../../src/core/model/lecture/labs/differential-fields.js'
import {setup,topics} from './lab-examples.js'
it('从不同初值出发解同一方程，曲线导数与方向场一致',()=>{
  const p=setup('slopes')
  expect(solution(p,Math.log(2)).slope).toBeCloseTo(0,12)
  expect(solution({...p,y:-1},4).y).toBe(3)
  for(const k of [.001,.5,1,100])for(const y of [-2,0,1]){
    const a={...p,k,y},f=(t:number)=>solution(a,t)
    expect(f(0).y).toBe(y)
    expect((f(1.00001).y-f(.99999).y)/.00002).toBeCloseTo(f(1).slope,7)
  }
})
it('临界两侧连续，无阻尼振子的相能守恒，正阻尼总能不增',()=>{
  const p=setup('damping')
  expect(response(p,2).x).toBeCloseTo(5*Math.exp(-4),12)
  expect(response({...p,zeta:2},2).x).toBeGreaterThan(.36)
  for(const zeta of [1+1e-13,1-1e-13])expect(response({...p,zeta},2).x).toBeCloseTo(response(p,2).x,10)
  for(const zeta of [0,.2,1,2,100]){
    let prev=4
    for(let i=0;i<=80;i++){
      const {x,v}=response({...p,zeta},i/16),e=4*x*x+v*v
      if(e>prev+1e-11||!Number.isFinite(e))throw Error('energy')
      if(!zeta)expect(e).toBeCloseTo(4,10)
      prev=e
    }
  }
})
it('梯度给方向导数上界。正圆时朝最高点等于沿梯度',()=>{
  const p=setup('gradient')
  expect(slopeMap(p)).toMatchObject({gx:-2,gy:-8,length:Math.hypot(2,8)})
  expect(slopeMap({...p,x:0,y:0}).length).toBe(0)
  for(let angle=0;angle<=360;angle+=10){
    const a=slopeMap({...p,angle})
    expect(Math.abs(a.rate)).toBeLessThanOrEqual(a.length+1e-10)
  }
  const c=slopeMap({...p,b:1})
  expect(c.rate).toBeCloseTo(c.length,12)
})
it('约束极值与切向分量，常数目标和任意方向',()=>{
  const p=setup('multiplier'),peak=tangency(p,0).peak
  expect(tangency(p,peak).level).toBeCloseTo(10,10)
  expect(tangency(p,peak).derivative).toBeCloseTo(0,10)
  expect(tangency({...p,a:0,b:0},2).high).toBe(0)
  for(const a of [-10,0,3])for(const b of [-7,0,4])for(const t of [0,1,2.5,5]){
    const q=tangency({...p,a,b},t)
    expect(q.level**2+q.derivative**2).toBeCloseTo(q.high**2,9)
  }
})
it('换序后的两套原函数同值，前缀对外层变量求导回到切片',()=>{
  const p=setup('orderarea')
  expect(sliceRegion(p,2).upper).toBe(.25)
  expect(sliceRegion(p,4).total).toBeCloseTo(2/3)
  expect(sliceRegion({...p,horizontal:1},1).lower).toBe(1)
  for(const power of [.25,1,2,4])for(const weight of [0,1]){
    const q={...p,power,weight}
    const expected=sliceRegion(q,4).total
    for(const horizontal of [0,1]){
      const f=(t:number)=>sliceRegion({...q,horizontal},t)
      expect(f(0).swept).toBe(0)
      expect(f(4).swept).toBeCloseTo(expected,10)
      expect((f(2.00001).swept-f(1.99999).swept)/.00002*4/(horizontal?p.b!:p.a!)).toBeCloseTo(f(2).line,7)
    }
  }
})
it('点涡的原点与环量，通量和线积分用独立数值求和核对',()=>{
  const p=setup('circulation')
  expect(arc(p,6).circulation).toBeCloseTo(2*Math.PI,10)
  expect(flow(p,0,0)).toBeNull()
  expect(arc({...p,center:1},3).circulation).toBeNull()
  expect(arc({...p,center:2},6).circulation).toBeCloseTo(0,10)
  for(const center of [0,.5,2])for(const vortex of [0,1])for(const t of [2.5,4.3,6]){
    const q={...p,vortex,center,a:.3},r=arc(q,t)
    let c=0,f=0
    const da=r.theta/3000
    for(let i=0;i<3000;i++){
      const v=(i+.5)*da,x=Math.cos(v),y=Math.sin(v),u=flow(q,x+center,y)!
      c+=da*(u.v*x-u.u*y);f+=da*(u.u*x+u.v*y)
    }
    expect(r.circulation).toBeCloseTo(c,5)
    expect(r.flux).toBeCloseTo(f,5)
  }
})
it('微积分短题名与同名概念',()=>topics({
  slopes:['方向场','初值问题','slope field'],damping:['临界阻尼','欠阻尼','damped oscillator'],
  gradient:['偏导数','梯度','方向导数','partial derivative'],multiplier:['拉格朗日乘数','条件极值','Lagrange multipliers'],
  orderarea:['积分换序','二重积分','double integral'],circulation:['线积分','旋度','散度','格林公式','line integral'],
},['KL 散度','格林童话','混合偏导数','三重积分','矢量场的三维旋度']))
