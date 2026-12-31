/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {diffraction,intensity,latticeMode} from '../../../../src/core/model/lecture/labs/lattice.js'
import {balance,peakB,populations} from '../../../../src/core/model/lecture/labs/lattice-nucleus.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import {setup,topics} from './lab-examples.js'

it('核物理、化学半衰期、晶体与地名分开',()=>{
  topics({daughter:['放射性衰变链','核衰变','radioactive half-life'],bindingcurve:['核结合能','核裂变','核聚变','binding energy per nucleon'],
    bragg:['布拉格衍射','倒格子','reciprocal lattice'],phonon:['声子','原子链振动','phonons']},['捷克布拉格旅游','半衰期游戏'])
  expect(matches('一级反应半衰期')[0]).toBe('firstorder')
})
it('P53 子核峰、相同半衰期的连续极限与守恒',()=>{
  const p=setup('daughter')
  expect(peakB(p)).toBeCloseTo(2,12)
  expect(populations(p,4).A).toBe(.25)
  expect(populations(p,4).B).toBeCloseTo(.1875,14)
  for(const life of [1e-15,.4,2,2+1e-14,30,1e30]){
    const v={...p,child:life}
    if(Math.abs(life-2)<.01)expect(populations(v,4).B).toBeCloseTo(Math.LN2/2,13)
    for(const t of [0,1e-9,.12,2,8]){
      const {A,B,C}=populations(v,t)
      expect(A+B+C).toBeCloseTo(1,13)
      expect(Math.min(A,B,C)).toBeGreaterThanOrEqual(0)
      if(t>0)expect(C).toBeGreaterThan(0)
    }
    if(life>=.4&&life<30){
      const b=populations(v,peakB(v));expect(b.feed).toBeCloseTo(b.loss,12)
    }
    expect(Number.isFinite(peakB(v))).toBe(true)
  }
})
it('P54 轻核也可能拆开放能，同一通道逆转，核子数和电荷不变',()=>{
  expect(balance({channel:2}).q).toBeCloseTo(-7.16191804,8)
  expect(balance({channel:0}).q).toBeCloseTo(.09184026,8)
  for(let channel=0;channel<=3;channel++){
    const {a,b,q}=balance({channel})
    expect(a.A).toBe(b.A);expect(a.Z).toBe(b.Z)
    expect(balance({channel,reverse:1}).q).toBe(-q)
    expect(b.B-a.B).toBeCloseTo(q,4)
  }
})
it('P55 直接相干求和、几何可达性、单层、首零点、倒格间距',()=>{
  const p=setup('bragg'),a=diffraction(p,3)
  expect(a.bragg).toBeCloseTo(30,11)
  expect(a.I).toBeCloseTo(1,11)
  expect(diffraction({...p,order:2},6).bragg).toBe(90)
  expect(diffraction({...p,order:3},6).bragg).toBeNull()
  expect(diffraction({...p,spacing:.4},3).g).toBe(a.g/2)
  expect(intensity(.514,1)).toBe(1);expect(intensity(1+1/6,6)).toBeCloseTo(0,12)
  for(const v of [.2,.6,1,1.7,2.45]){
    let x=0,y=0
    for(let i=0;i<6;i++){x+=Math.cos(2*Math.PI*i*v);y+=Math.sin(2*Math.PI*i*v)}
    expect(intensity(v,6)).toBeCloseTo((x*x+y*y)/36,12)
    expect(intensity(v,6)).toBeCloseTo(intensity(-v,6),12)
  }
})
it('P56 周期边界、色散区边、离散运动方程与总能量',()=>{
  const p=setup('phonon')
  expect(latticeMode(p,0).freq).toBeCloseTo(3.90567033,7)
  expect(latticeMode({...p,mode:6},0).speed).toBe(0)
  expect(latticeMode({...p,mode:0},4).freq).toBe(0)
  for(let mode=-5;mode<=6;mode++){
    let start=0
    for(const t of [0,.34,2,4.79]){
      const a=latticeMode({...p,mode},t)
      let E=0
      for(let j=0;j<12;j++){
        expect(a.x(j)).toBeCloseTo(a.x(j+12),12)
        expect(a.x(j-1)+a.x(j+1)-2*a.x(j)).toBeCloseTo(-4*a.ratio**2*a.x(j),12)
        E+=a.v(j)**2+a.elastic(j)
      }
      if(!t)start=E
      expect(E).toBeCloseTo(start,11)
    }
  }
})
