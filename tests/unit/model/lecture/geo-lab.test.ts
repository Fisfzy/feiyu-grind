/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { altitude,dial,hill,lunar,meridian,models,shadow,sunshine } from '../../../../src/core/model/lecture/labs/geo.js'

it('正午高度与昼长 · 赤道昼夜等分、极昼极夜、南北同纬度互补',()=>{
  const f=(lat:number,t=2,tilt=23.44)=>sunshine({lat,tilt},t)
  expect(f(0).hours).toBeCloseTo(12)
  expect(f(40).noon).toBeCloseTo(73.44)
  expect(f(40).hours).toBeCloseTo(14.84455,4)
  expect(f(80).hours).toBe(24)
  expect(f(-80).hours).toBe(0)
  expect(f(43,3,0).hours).toBeCloseTo(12)
  for(const t of [0,2,3.41,6])expect(f(-40,t).hours+f(40,t).hours).toBeCloseTo(24)
})
it('月相 · 朔望边界与上下弦的亮面比例',()=>{
  const f=(day:number)=>lunar({cycle:29.53},day*29.53)
  expect(f(0).lit+f(1).lit).toBeCloseTo(0)
  expect(f(.5).lit).toBeCloseTo(100)
  expect(f(.25).lit).toBeCloseTo(50)
  expect(f(.75).wax).toBe(false)
  expect(f(.1).lit).toBeCloseTo(f(.9).lit)
})
it('山丘 · 顶点、切线以外、同一线两交点和椭圆方程一致',()=>{
  const p={height:800,width:.8}
  expect(hill(p,2.5).peak).toBe(800)
  expect(hill(p,0).lines.every(l=>l.cross===null)).toBe(true)
  for(const t of [1.25,2.5,3.12]){
    const a=hill(p,t)
    for(const l of a.lines){
      expect(altitude(p,l.rx,0)).toBeCloseTo(l.z)
      for(const s of [1,-1])if(l.cross!==null)expect(altitude(p,s*l.cross,a.y)).toBeCloseTo(l.z)
    }
  }
})

it('地方时 · 东西两地相差相反，过零时和 24 时正确折回',()=>{
  const f=(east:number,t=4)=>meridian({east},t)
  expect(dial(f(30).local)).toBe('14:00')
  expect(f(30).shift).toBe(-f(-30).shift)
  expect(f(-30,0)).toMatchObject({date:-1,local:22})
  expect(dial(24)).toBe('00:00')
  expect(f(180).local).toBe(f(-180).local)
})
it('本影 · 边界、进出对称、轨迹偏离时不编相切时刻',()=>{
  const f=(offset:number,t=3)=>shadow({offset},t)
  expect(f(0).cover).toBe(100)
  expect(f(1.6).cover).toBe(100)
  expect(f(3.6).cover).toBe(0)
  expect(f(2).cover).toBeGreaterThan(0)
  expect(f(2).cover).toBeLessThan(100)
  expect(f(2,2).cover).toBeCloseTo(f(-2,4).cover)
  const stops=(offset:number)=>models.eclipse!.moments({offset},6)
  expect(stops(4)).toHaveLength(1)
  expect(stops(2)).toHaveLength(3)
  expect(stops(0)).toHaveLength(5)
  expect(f(2,stops(2)[0]!.t).d).toBeCloseTo(3.6)
})

it('天北朝上，月球相对地影从右往左。初亏在右，复圆在左，遮挡左右对称',()=>{
  const p={offset:0}
  const stops=models.eclipse!.moments(p,6)
  const at=(key:string)=>shadow(p,stops.find(v=>v.key===key)!.t)
  expect(at('touch').x).toBeCloseTo(3.6)
  expect(at('nearest').x).toBe(0)
  expect(at('out').x).toBeCloseTo(-3.6)
  for(const t of [0,1,2,2.5,3]){
    const left=shadow(p,6-t),right=shadow(p,t)
    expect(left.x).toBeCloseTo(-right.x)
    expect(left.cover).toBeCloseTo(right.cover)
  }
})
it('极点在两个分点都按相邻纬度的极限标注，不用浮点余差判断昼夜',()=>{
  for(const lat of [90,-90]){
    const p={lat,tilt:23.44}
    for(const t of [0,4,8])expect(sunshine(p,t)).toMatchObject({horizon:true,hours:12,noon:0})
    expect(sunshine(p,2).hours).toBe(lat>0?24:0)
    expect(sunshine(p,6).hours).toBe(lat>0?0:24)
  }
})
