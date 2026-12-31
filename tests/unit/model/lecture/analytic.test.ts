/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {contour,deformation,harmonicPair} from '../../../../src/core/model/lecture/labs/analytic.js'
import {carry,rad,routes,type Vec} from '../../../../src/core/model/lecture/labs/analytic-surfaces.js'
import {setup,topics} from './lab-examples.js'
it('复分析、泛函分析和曲面几何各找自己的图',()=>{
  topics({conformal:['复可导','解析函数','共形映射','holomorphic functions'],contour:['围道积分','留数定理','residue theorem'],
    hilbert:['希尔伯特空间','Hilbert space'],geodesic:['测地线','大圆航线','geodesics'],transport:['平行移动','parallel transport']},['物资运输','航班转机','平行宇宙'])
})
it('M37 两方向极限、临界点和平方映射的中心对称',()=>{
  const p=setup('conformal'),a=deformation(p,0)
  expect(a.horizontal).toEqual([3,1]);expect(a.vertical).toEqual([2,2])
  expect(a.map(-1,-.5)).toEqual(a.map(1,.5))
  expect(deformation({...p,x:0,y:0},5).regular).toBe(false)
  expect(deformation({...p,stretch:1},5).difference).toBe(1)
  expect(deformation(p,2).difference).toBeCloseTo(.01*Math.SQRT2,12)
})
it('M38 改半径不跨极点、正反转、相消和留数为 0 的可去项',()=>{
  const p=setup('contour')
  expect(contour(p,3).terms[0]!.turn).toBe(.5)
  expect(contour(p,6).turns).toBe(1)
  expect(contour({...p,radius:1.5,cw:1},6).turns).toBe(-1)
  expect(contour({...p,radius:2},6).invalid).toBe(true)
  expect(contour({...p,radius:2,charge:0},6).invalid).toBe(false)
  expect(contour({...p,radius:2.5},6).turns).toBe(0)
})
it('M39 投影正交，余项与投影的能量相加，任意两个不同基向量等距',()=>{
  const p=setup('hilbert')
  expect(harmonicPair(p,0).residual).toBe(4);expect(harmonicPair(p,0).distance).toBe(0)
  for(const t of [1.2,2.4,6]){
    const a=harmonicPair(p,t)
    expect(a.distance).toBe(Math.SQRT2);expect(a.residual**2+a.coefficient**2).toBe(25)
    let sum=0
    for(let k=0;k<128;k++)sum+=a.basis(a.n,k/128)*(a.f(k/128)-a.proj(k/128))/128
    expect(Math.abs(sum)).toBeLessThan(1e-12)
  }
})
it('M40 赤道、对跖、极点和鞍面平直极限',()=>{
  const p=setup('geodesic'),a=routes(p,6)
  expect(a.angle).toBeCloseTo(Math.PI/3,12);expect(a.angle).toBeLessThan(a.parallel)
  expect(routes({...p,lat:90},6).angle).toBe(0)
  const antipodes=routes({...p,lat:0,span:180},6)
  expect(antipodes.angle).toBe(antipodes.parallel)
  for(const f of [0,.3,.5,.8,1])for(const route of [a,antipodes])expect(Math.hypot(...route.great(f))).toBeCloseTo(1,12)
  expect(routes({...p,bend:0},6).distance).toBe(2)
  expect(routes(p,3).curvature).toBe(-1)
  expect(2*routes(p,3).distance).toBeCloseTo(a.distance,13)
})
it('M41 箭头处处单位且相切，闭合角等于球面超额',()=>{
  const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  for(const angle of [0,30,90,133.2,180]){
    const a=carry(angle,6)
    expect(a.arrow[0]).toBeCloseTo(Math.cos(angle*rad),13)
    expect(a.arrow[1]).toBeCloseTo(Math.sin(angle*rad),13)
    for(const t of [0,.5,a.reach,3,a.returning,5,6]){
      const q=carry(angle,t)
      expect(dot(q.arrow,q.point)).toBeCloseTo(0,13)
      expect(dot(q.arrow,q.arrow)).toBeCloseTo(1,13)
    }
  }
})
