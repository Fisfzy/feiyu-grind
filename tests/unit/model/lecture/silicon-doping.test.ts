import {expect,it} from 'vitest'

import {doped,doping} from '../../../../src/core/model/lecture/labs/silicon-doping.js'

const p={donor:4,acceptor:8}
it('硅的掺杂补偿保留载流子，交换净掺杂符号时多数载流子和能级偏移同步翻转',()=>{
  const marks=doping.moments(p,6)
  expect(marks.map(m=>m.key)).toEqual(['start','nSide','balance','pSide','end'])
  const [a,b,c,d,e]=marks.map(m=>doped(p,m.t))
  expect(a!.ef).toBeCloseTo(.21441777114,10)
  expect(e!.ef).toBeCloseTo(-a!.ef,12)
  expect(a!.h).toBeCloseTo(2499999.84375,4)
  expect(e!.n).toBeCloseTo(a!.h,5)
  expect(c).toMatchObject({ef:0,n:1e10,h:1e10,delta:0,acceptor:4})
  expect(doped({donor:0,acceptor:0},6)).toMatchObject({n:1e10,h:1e10})
  expect(b!.acceptor).toBeCloseTo(3.99,11)
  expect(d!.acceptor).toBeCloseTo(4.01,11)
  expect(b!.n/d!.n).toBeCloseTo(101.9901951359,7)
  expect(doped(p,3-1e-8).ef).toBeGreaterThan(0)
  expect(doped(p,3+1e-8).ef).toBeLessThan(0)
})
it('热平衡全程电中性、质量作用定律和非简并费米关系相容，调一端不改另一端',()=>{
  for(const q of [p,{donor:0,acceptor:10},{donor:10,acceptor:0},{donor:8.3,acceptor:8.3}]){
    let last=0
    for(let j=0;j<=40;j++){
      const a=doped(q,j*6/40)
      expect(a.donor).toBe(q.donor)
      expect(a.acceptor).toBeGreaterThanOrEqual(last)
      expect((a.n-a.h)/1e13).toBeCloseTo(a.donor-a.acceptor,11)
      expect(a.n*a.h/1e20).toBeCloseTo(1,13)
      expect(a.ef).toBeCloseTo(-.025851999786435*Math.log(a.h/1e10),11)
      last=a.acceptor
    }
    expect(last).toBe(q.acceptor)
  }
})
