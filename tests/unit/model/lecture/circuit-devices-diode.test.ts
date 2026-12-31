import {expect,it} from 'vitest'

import {diodeLoad,diodeload,readCurrent} from '../../../../src/core/model/lecture/labs/devices-diode.js'

const p={supply:1,r:1,isat:1}
it('二极管和负载线交点满足独立复算的电压与电流，低于 0.7 V 仍有电流',()=>{
  // 300 K 下直接按电压求解 VD + R Is (exp(VD/VT)−1) = Vs，保留十位。
  for(const [supply,r,isat,v,i] of [
    [.5,1,1,.4553604856,.0446395144],[1,1,1,.5169282076,.4830717924],
    [5,1,1,.5741914980,4.4258085020],[5,2,1,.5563761114,2.2218119443],
    [5,1,100,.4558209802,4.5441790198],[8,.2,1,.6289858518,36.8550707410],
  ] as const){
    const a=diodeLoad({supply,r,isat},6)
    expect(a.vd).toBeCloseTo(v,9)
    expect(a.current).toBeCloseTo(i,9)
  }
  expect(readCurrent(diodeLoad(p,3).current)).toBe('44.64 μA')
  expect(diodeLoad(p,0)).toMatchObject({vd:0,vr:0,current:0})
})

it('回看全程满足 KVL 和同一支路电流，改变电阻只动负载线，改变 Is 只动器件曲线',()=>{
  for(const q of [p,{supply:8,r:.2,isat:100},{supply:.1,r:5,isat:1}]){
    for(let i=0;i<=60;i++){
      const a=diodeLoad(q,i/10)
      expect(a.vd+a.vr).toBeCloseTo(q.supply*i/60,12)
      expect(a.diode(a.vd)).toBeCloseTo(a.load(a.vd),11)
      expect(a.vd).toBeGreaterThanOrEqual(0)
      expect(a.vd).toBeLessThan(.8)
    }
  }
  const a=diodeLoad(p,6),b=diodeLoad({...p,r:2},6),c=diodeLoad({...p,isat:100},6)
  expect(a.diode(.45)).toBe(b.diode(.45))
  expect(a.load(.45)).toBe(c.load(.45))
  expect(b.vd).toBeLessThan(a.vd)
  expect(c.current).toBeGreaterThan(a.current)
  const values=diodeload.moments({...p,supply:5},6).map(k=>diodeLoad({...p,supply:5},k.t).supply)
  expect(values).toHaveLength(4)
  for(const [i,v] of [0,.5,1,5].entries())expect(values[i]).toBeCloseTo(v,13)
})
