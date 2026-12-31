import { describe, expect, it } from 'vitest'

import { chord, sinePoint,strips, sums } from '../../../../src/core/model/lecture/labs/math.js'

describe('数学 · 可手算的几何量',()=>{
  it('割线斜率 · 左右相同间隔取平均，得到切线斜率',()=>{
    const read=(stepX:number,t=0)=>chord({point:1,stepX},t)
    expect(read(.5)).toMatchObject({slope:2.5,rise:1.25})
    expect(read(0).slope).toBe(2)
    expect(read(-.82).slope+read(.82).slope).toBeCloseTo(2*read(1,4).slope)
  })
  it('面积 · 两端互换上下和、矩形对每个区间精确求和',()=>{
    const calc=(sample:number,parts=2,t=5)=>sums({endX:2,parts,sample},t)
    expect(calc(0).total).toBe(1)
    expect(calc(1).total).toBe(5)
    expect(calc(0,64,0).total).toBe(0)
    expect(calc(.5).total).toBe(2.5)
    for(const n of [2,11,64]){
      expect(calc(1,n).total-calc(0,n).total).toBeCloseTo(8/n)
      expect(calc(.35,n).total).toBeCloseTo(Array.from({length:n},(_,i)=>((i+.35)*2/n)**2*2/n).reduce((a,b)=>a+b))
    }
  })
  it('正弦 · 半圈反号，转两圈回到起点',()=>{
    const f=(angle:number)=>sinePoint({angle},6)
    expect(f(150).y).toBeCloseTo(.5)
    expect(f(720).x).toBeCloseTo(1)
    expect(f(221).y).toBeCloseTo(-f(41).y)
    expect(f(123).x**2+f(123).y**2).toBeCloseTo(1)
  })
})

import { elimination, polar, warp } from '../../../../src/core/model/lecture/labs/math-algebra.js'
import { arcAngles, mapping, taylor } from '../../../../src/core/model/lecture/labs/math-curves.js'

describe('数学 · 用另一种写法交叉核对',()=>{
  it('消元 · 消去首项、回代、任意一步的线性方程解不变',()=>{
    const p={rhsA:5,rhsB:-2,rhsC:9}
    expect(elimination(p,1).rows[1]).toEqual([0,-8,-2,-12])
    expect(elimination(p,6)).toMatchObject({x:1,y:1,z:2})
    for(const q of [p,{rhsA:-20,rhsB:20,rhsC:20},{rhsA:.23,rhsB:.6,rhsC:-.407}]){
      for(let t=0;t<=6;t++){
        const {x,y,z,rows}=elimination(q,t)
        for(const r of rows)expect(r[0]!*x+r[1]!*y+r[2]!*z).toBeCloseTo(r[3]!)
      }
    }
  })
  it('矩阵 · 零特征值、负特征值、相反的输入映为相反的向量',()=>{
    const f=(direction:number,t=4)=>warp({direction,shear:.5,stretch:-1.5},t)
    expect(f(0)).toMatchObject({kind:-1,u:-1.5})
    expect(f(0,1.6).kind).toBe(0)
    expect(f(45).u).toBeCloseTo(-f(-135).u)
    expect(f(45).y).toBeCloseTo(-f(-135).y)
  })
  it('复数 · 乘 i 转 90 度，反向转动后复原，模相乘',()=>{
    const p={start:30,turn:90,radius:1,factor:1},q=polar(p,5)
    expect(q.x).toBeCloseTo(-.5)
    expect(polar({...p,start:q.angle,turn:-90},5).x).toBeCloseTo(polar(p,0).x)
    const z=polar({...p,factor:2,radius:2,turn:-180},5)
    expect(Math.hypot(z.x,z.y)).toBeCloseTo(4)
  })
  it('平移伸缩 · 保持函数输入和高度',()=>{
    const p={original:2,factor:2,shift:0}
    expect(mapping(p,4).x).toBe(1)
    for(const t of [0,1.6,4]){
      const {h,k,x,y}=mapping({...p,factor:.5,shift:-2},t)
      expect(k*(x-h)).toBeCloseTo(2);expect(y).toBe(4)
    }
  })
  it('圆周角 · 从弦的点积独立算角，对称的两边等角',()=>{
    expect(arcAngles({arc:100,travel:1},0).alpha).toBe(50)
    for(const arc of [30,100,170])for(const t of [0,2,3,5]){
      const {position,alpha}=arcAngles({arc,travel:1},t)
      const rad=Math.PI/180,dx=Math.cos(arc/2*rad)-Math.cos(position*rad)
      const a=Math.atan2(Math.sin(arc/2*rad)-Math.sin(position*rad),dx)
      const b=Math.atan2(-Math.sin(arc/2*rad)-Math.sin(position*rad),dx)
      expect((a-b)/rad).toBeCloseTo(alpha)
    }
  })
  it('泰勒展开 · 常数、二次项和偶对称',()=>{
    const p={point:2,pairs:4}
    expect(taylor(p,0).value).toBe(1)
    expect(taylor(p,1).value).toBe(-1)
    expect(taylor(p,5,0).error).toBe(0)
    expect(taylor(p,5,-3.2).error).toBeCloseTo(taylor(p,5,3.2).error)
  })
})

it('密集矩形合画只改列数，保留面积、取样点规则和总宽度',()=>{
  for(const sample of [0,.5,.63,1]){
    const {b,n,dx,total}=sums({endX:2,parts:10000,sample},5)
    const bars=strips(n,dx,sample,120)
    expect(bars.length).toBeLessThanOrEqual(120)
    expect(bars.reduce((s,r)=>s+r.width,0)).toBeCloseTo(b,12)
    expect(bars.reduce((s,r)=>s+r.height*r.width,0)).toBeCloseTo(total,12)
  }
})
