import {expect,it} from 'vitest'

import {abrupt,pnfield} from '../../../../src/core/model/lecture/labs/silicon-pnfield.js'
import {checkModel,settings} from '../../../../src/core/model/lecture/physics/registry.js'

const p={na:4,nd:1,bias:.4}
it('硅突变结在正偏、零偏、反偏下的宽度、势垒和场强同时满足泊松方程',()=>{
  const expecteds=[
    [-.8,.5005757,61.9349147],[-.6,.4671690,57.8015932],[0,.3482233,43.0847503],
    [.2,.2982118,36.8969676],[.4,.2379100,29.4359768],
  ] as const
  const marks=pnfield.moments(p,6)
  expect(marks.map(m=>m.key)).toEqual(['start','reverse','zero','forward','end'])
  for(const [i,[bias,w,peak]] of expecteds.entries()){
    const a=abrupt(p,marks[i]!.t)
    expect(a.bias).toBeCloseTo(bias,13)
    expect(a.flow).toBe(Math.sign(bias))
    expect(a.builtIn).toBeCloseTo(.7501556,6)
    expect(a.width).toBeCloseTo(w,6)
    expect(a.xn).toBeCloseTo(4*a.xp,12)
    expect(a.peak).toBeCloseTo(-peak,6)
    expect(a.field(0)).toBeCloseTo(-1.602176634e-19*4e16*a.xp*1e-4/(11.7*8.8541878128e-14)/1e3,10)
  }
  const zero=marks[2]!.t
  expect(abrupt(p,zero).ratio).toBe(1)
  expect(abrupt(p,zero-1e-8).flow).toBe(-1)
  expect(abrupt(p,zero+1e-8).flow).toBe(1)
})
it('左右换掺杂后电场仍朝左，等量固定电荷及三角形面积不变，拖动边缘可反求偏压',()=>{
  for(const [na,nd] of [[1,1],[6,1],[1,6],[6,6],[4,1]] as const){
    for(let i=0;i<=30;i++){
      const a=abrupt({...p,na,nd},i/5),b=abrupt({...p,na:nd,nd:na},i/5)
      expect(a.xn).toBeCloseTo(b.xp,12)
      expect(a.xn*nd).toBeCloseTo(a.xp*na,12)
      expect(a.peak).toBeLessThan(0)
      expect(a.xn).toBeLessThan(.5)
      expect(a.field(-a.xp)).toBe(0)
      expect(a.field(a.xn)).toBe(0)
      expect(a.field(a.xn/2)).toBeCloseTo(a.peak/2,11)
      expect(-a.width*a.field(0)/20).toBeCloseTo(a.barrier,11)
      expect(a.biasAtN(a.xn)).toBeCloseTo(a.bias,11)
    }
  }
})
it('两侧浓度是连续量，给定小数不取整，常用的 10¹⁵–10¹⁷ cm⁻³ 能进入课堂',()=>{
  const input=(na:number,nd:number)=>({type:'physics' as const,id:'pn',model:'pnfield',params:[{key:'na',value:na},{key:'nd',value:nd}]})
  const {spec}=pnfield
  expect(checkModel(input(1.5,2.25))).toEqual([])
  const values=settings(spec,input(1.5,2.25))
  expect(values).toEqual({na:1.5,nd:2.25,bias:.4})
  expect(abrupt(values,6).xn).toBeCloseTo(.0891569793,9)
  expect(settings(spec,{type:'physics',id:'pn',model:'pnfield'})).toEqual(p)
  for(const na of [.1,1,1.5,4,10])for(const nd of [.1,.25,2.25,10]){
    const a=input(na,nd),b=settings(spec,a)
    expect(checkModel(a)).toEqual([])
    const {max}=pnfield.study.forecast!.scale(b)
    for(const t of [0,4,6]){
      const s=abrupt(b,t)
      expect(s.xp*na).toBeCloseTo(s.xn*nd,12)
      expect(s.biasAtN(s.xn)).toBeCloseTo(s.bias,11)
      expect(Math.max(s.xp,s.xn)).toBeLessThan(max)
      expect(s.barrier).toBeGreaterThan(.19)
    }
  }
  expect(checkModel(input(0,10))).not.toHaveLength(0)
})
