/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {mostube,probeMos} from '../../../../src/core/model/lecture/labs/silicon-mostube.js'

const p={gate:3,threshold:1,drain:3,probe:75,ratio:10}
it('升栅再升漏，栅压刚到阈值和漏端刚夹断是两个不同的边界',()=>{
  const marks=mostube.moments(p,6)
  expect(marks.map(m=>m.key)).toEqual(['start','threshold','gate','linear','pinch','end'])
  const values=marks.map(m=>probeMos(p,m.t))
  expect(values.map(a=>a.state)).toEqual(['off','off','linear','linear','knee','saturation'])
  values.forEach((a,i)=>{
    expect(a.current).toBeCloseTo([0,0,0,1.5,2,2][i]!,12)
    expect(a.right).toBeCloseTo([0,0,.4,.2,0,0][i]!,12)
  })
  expect(probeMos(p,marks[1]!.t+1e-7).over).toBeGreaterThan(0)
  const t=marks[4]!.t
  expect(probeMos(p,t-1e-7).state).toBe('linear')
  expect(probeMos(p,t+1e-7).state).toBe('saturation')
  expect(probeMos({...p,gate:1.4,drain:.4},6).state).toBe('knee')
  expect(values[5]).toMatchObject({local:.2,potential:1,extra:1,current:2})
  expect(probeMos({...p,probe:100},6)).toMatchObject({local:0,potential:2,extra:1,current:2})
  expect(probeMos({...p,probe:0},6)).toMatchObject({local:.4,potential:0,current:2})
  expect(probeMos({...p,ratio:5},6)).toMatchObject({local:.2,potential:1,current:1})
})
it('取多个位置和偏压，电荷的平方沿沟道线性变化，饱和后增量电压落在夹断区',()=>{
  for(const gate of [0,1,1.1,2.25,4])for(const drain of [0,.05,.5,1,2,3,4]){
    const q={...p,gate,drain,ratio:7.5}
    const marks=mostube.moments(q,6)
    expect(marks.every((m,i)=>!i||m.t>marks[i-1]!.t)).toBe(true)
    const u=Math.max(0,gate-1),end=Math.max(0,u-drain)
    for(const probe of [0,25,50,99,100]){
      const a=probeMos({...q,probe},6),f=probe/100
      expect(a.gate).toBe(gate)
      expect(a.drain).toBeCloseTo(drain,12)
      expect(a.local).toBeCloseTo(.2*Math.sqrt((1-f)*u*u+f*end*end),12)
      expect(a.current).toBeCloseTo(.75*(u*u-end*end)/2,12)
      if(!u){
        expect([a.potential,a.extra]).toEqual([null,null])
      }else{
        expect(a.potential!+a.local/.2).toBeCloseTo(u,12)
        expect(a.extra!+u-end).toBeCloseTo(drain,12)
        if(!probe||!drain)expect(a.potential).toBe(0)
      }
    }
  }
})
