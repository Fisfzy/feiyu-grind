/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {gases,levels} from '../../../../src/core/model/lecture/labs/ensemble.js'
import {horizon,laboratory,voyageTime} from '../../../../src/core/model/lecture/labs/ensemble-frames.js'
import {cost,criticalSpin,energy,lattice} from '../../../../src/core/model/lecture/labs/ensemble-spin.js'
import {setup,topics} from './lab-examples.js'
it('统计与相对论的课题各自匹配',()=>{
  topics({partitionz:['配分函数','玻尔兹曼分布','partition function'],occupation:['费米分布','量子统计','Bose-Einstein distribution'],
    ising:['伊辛模型','Ising model'],twins:['双生子','长度收缩','twin paradox'],freefall:['等效原理','潮汐力','equivalence principle'],
    blackhole:['黑洞','引力红移','Schwarzschild']},['费米悖论','预算黑洞','黑洞路由','电影黑洞','Fermi problem'])
})
it('P41 归一、合并简并态、零温极限和由均能差分求热容',()=>{
  const p=setup('partitionz'),a=levels(p,6)
  expect(a.prob).toBeCloseTo(3/(3+Math.E),14)
  expect(a.prob+1/a.Z).toBeCloseTo(1,14)
  expect(levels(p,0).prob).toBe(0);expect(levels({...p,gap:0},0).prob).toBe(.75)
  expect((levels({...p,temperature:300.001},6).mean-levels({...p,temperature:299.999},6).mean)/.002).toBeCloseTo(a.heat,8)
})
it('P42 零温填满 5 态，正负动量对消但动能相加，玻色基态单独处理',()=>{
  const p=setup('occupation'),a=gases(p,0)
  expect(a.sum).toBe(5);expect(a.energy).toBe(10)
  expect(gases({...p,fermi:4},0).focus.f).toBe(.5)
  expect(gases({...p,bose:0,mode:0},6).focus.b).toBeNull()
  for(const t of [0,2.1,6]){
    const b=gases(p,t)
    expect(b.slots.reduce((s,r)=>s+r.f*r.j,0)).toBeCloseTo(0,13)
    for(const r of b.slots)expect(r.f>=0&&r.f<=1).toBe(true)
  }
})
it('P43 周期边缘能差、反演对称与同种子重放',()=>{
  const p=setup('ising'),cold=lattice({...p,temp:0,start:1},8)
  expect(cold.row.energy).toBe(-2);expect(cold.row.accept).toBe(0);expect(cold.d).toBe(8)
  expect(criticalSpin).toBeCloseTo(2.269185314,8)
  const a=lattice(p,8);expect(a.row.mag).toBeCloseTo(140/144,12)
  expect(a.row.spins).toEqual(lattice({...p},8).row.spins)
  expect(lattice(p,3).row.spins).toEqual(lattice({...p},3).row.spins)
  const s=lattice(p,0).row.spins
  expect(energy(s,.37)).toBeCloseTo(energy(s.map(v=>-v),-.37),11)
  for(const i of [0,6,12,88,143]){
    const u=s.slice();u[i]=-u[i]!
    expect(energy(u,.4)-energy(s,.4)).toBeCloseTo(cost(s,i,.4),10)
  }
})
it('P44 同时线的跳量、往返对称与固有时不变量',()=>{
  const p=setup('twins'),a=voyageTime(p,4),b=voyageTime(p,8)
  expect(a.out).toBeCloseTo(1.8,14);expect(a.back).toBeCloseTo(8.2,14)
  expect(a.out+a.back).toBeCloseTo(b.earth,13)
  expect(a.earth**2-a.x**2).toBeCloseTo(a.local**2,12)
  expect(b.local).toBe(6);expect(b.assigned).toBe(10)
  expect(voyageTime({...p,beta:.999999999999999},8).local).toBeGreaterThan(0)
})
it('P45 自由落下、均匀加速与地面等效，弱场偏折反比和潮汐伸缩',()=>{
  const p=setup('freefall'),a=laboratory(p,6)
  expect(a.reading).toBe(0);expect(a.separation).toBe(1)
  expect(laboratory({...p,kind:1},6).reading).toBe(588)
  for(const t of [0,1,4,6])expect(laboratory({...p,kind:1},t).separation).toBe(laboratory({...p,kind:2},t).separation)
  expect(a.lateral).toBeLessThan(1);expect(a.radial).toBeGreaterThan(1)
  expect(a.arcsec).toBeCloseTo(1.75119,5)
  expect(laboratory({...p,impact:2*p.impact!},6).arcsec*2).toBe(a.arcsec)
  expect(laboratory({...p,impact:1},6).weak).toBe(false)
})
it('P46 视界、光子球、最内稳定圆轨道，周期缩放与红移',()=>{
  const at=(r:number,m=1)=>horizon({radius:r,masssolar:m},0)
  expect(at(2).z).toBeNull();expect(at(2.5).period).toBeNull()
  expect(at(3).beta).toBe(1);expect(at(3).z).toBeCloseTo(Math.sqrt(3)-1,13)
  expect(at(5).kind).toBe('unstable');expect(at(6).energy).toBeCloseTo(Math.sqrt(8/9),13)
  expect(at(9).kind).toBe('stable')
  expect(at(9,2).seconds).toBe(2*at(9).seconds!)
  expect(at(36).period).toBe(8*at(9).period!)
})
