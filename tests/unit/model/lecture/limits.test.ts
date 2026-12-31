/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {accumulation,punctured,seriesAt,sumsAt} from '../../../../src/core/model/lecture/labs/limits.js'
import {binomial,regression,tailTest} from '../../../../src/core/model/lecture/labs/limits-stat.js'
import {setup,topics} from './lab-examples.js'
it('开区间恰好触到边界也通过。失败时给区间内的反例，中心左右镜像',()=>{
  const p=setup('epsilon'),a=punctured(p,3)
  expect(a.x).toBeCloseTo(1.25)
  expect(a.error).toBeCloseTo(.5625)
  expect(punctured({...p,delta:.2},3).works).toBe(true)
  for(const at of [0,-1,1,400])for(const epsilon of [.00001,.44,100]){
    const q={...p,at,epsilon},lim=punctured(q,3).best
    const b=punctured({...q,delta:lim*1.01},3)
    expect(b.error).toBeGreaterThan(epsilon)
    expect(Math.abs(b.h)).toBeLessThan(lim*1.01)
    expect(punctured({...q,at:-at,delta:lim*1.01},3).error).toBeCloseTo(b.error,11)
    expect(punctured({...q,delta:lim*.99},3).works).toBe(true)
  }
})
it('倍增块有不同界，跨过直接求和边界后逐项增量仍对',()=>{
  expect(sumsAt(2)).toEqual({h:1.5,s:1.25})
  for(const n of [1,4,32,63,64,65,1000,1e9]){
    const q=seriesAt({count:n},6)
    expect(q.bh).toBeGreaterThanOrEqual(.5)
    expect(q.bs).toBeGreaterThan(0)
    expect(q.bs).toBeLessThan(1/n)
    expect(q.h-sumsAt(n-1).h).toBeCloseTo(1/n,13)
    expect(q.s-sumsAt(n-1).s).toBeCloseTo(1/(n*n),13)
  }
})
it('带符号积分可反向，面积函数差商核对链式法则',()=>{
  const p=setup('movinglimit')
  expect(accumulation(p,1.5)).toMatchObject({area:1.5,rate:-4})
  expect(accumulation(p,3).rate).toBe(0)
  for(const square of [0,1])for(const t of [.5,1.5,3,4,5]){
    const f=(v:number)=>accumulation({...p,square},v)
    expect((f(t+.00001).area-f(t-.00001).area)*1.5/.00002).toBeCloseTo(f(t).rate,7)
    if(square)expect(f(6-t).area).toBeCloseTo(f(t).area)
  }
})
it('一个点改变 R²，带截距残差和与横坐标加权残差都为零',()=>{
  const p=setup('leverage')
  expect(regression(p,0)).toMatchObject({slope:0,b:2,r2:0,sse:14})
  expect(regression(p,3).r2).toBeCloseTo(.9597082062,9)
  for(const q of [p,{...p,x:0,y:0},{...p,include:0}]){
    const a=regression(q,3)
    expect(a.errors.reduce((s,e)=>s+e,0)).toBeCloseTo(0,10)
    expect(a.errors.reduce((s,e,i)=>s+e*a.rows[i]!.x,0)).toBeCloseTo(0,10)
  }
})
it('单侧 p 值、拒绝域、边界和模拟可复现，质量守恒',()=>{
  const p=setup('testtail'),a=tailTest(p,5)
  expect(a.counts).toEqual({exact:10,more:1,denominator:1024})
  expect(a.exact+a.more).toBe(a.value)
  expect(a.value).toBeCloseTo(11/1024,14)
  expect(a.cutoff).toBe(9)
  expect(a.type2).toBeCloseTo(1-.8**10-10*.2*.8**9,13)
  expect(tailTest({...p,alpha:56/1024},5).cutoff).toBe(8)
  expect(tailTest({...p,hits:0,misses:0},5)).toMatchObject({value:1,type1:0,cutoff:1})
  expect(tailTest({...p,nullRate:1},5)).toMatchObject({value:1,reject:false})
  expect(tailTest(p,5)).toEqual(a)
  for(const q of [0,.1,.5,.99999,1]){
    const b=binomial(4000,q)
    expect(b.mass.reduce((s,v)=>s+v,0)).toBeCloseTo(1,12)
    expect(b.mass.reduce((s,v,i)=>s+v*i,0)).toBeCloseTo(4000*q,8)
  }
})
it('短标题与易误配的词',()=>topics({
  epsilon:['函数极限','ε-δ','epsilon delta'],series:['调和级数','harmonic series'],
  movinglimit:['链式法则','微积分基本定理','chain rule'],leverage:['线性回归','linear regression','高杠杆点'],
  testtail:['p 值','p-value','假设检验'],
},['极限运动','多元线性回归','非线性回归','极限环','双侧二项检验']))
