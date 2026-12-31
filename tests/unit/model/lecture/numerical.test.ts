/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {cubic,interpolant,rootTrace,rungeFn,slope} from '../../../../src/core/model/lecture/labs/numerical.js'
import {optimizePath,polygon} from '../../../../src/core/model/lecture/labs/numerical-opt.js'
import {evolution} from '../../../../src/core/model/lecture/labs/numerical-step.js'
import {setup,topics} from './lab-examples.js'
it('求根、优化、插值、时间积分和二分查找各找自己的图',()=>{
  topics({newtonroot:['牛顿法','二分法','求根','Newton’s method','bisection method'],bisect:['二分查找'],
    runge:['Runge 现象','插值','多项式插值','numerical integration'],timestep:['欧拉法','RK4','Runge-Kutta'],
    linearopt:['线性规划','linear programming'],stationary:['牛顿法优化','非凸优化','动量法','stationary points']},
    ['非线性规划','投资动量法','牛顿法则','二分法的谬误'])
})
it('M51 两步循环、水平切线、异号条件和二分区间不变量',()=>{
  const p=setup('newtonroot'),n=rootTrace(p,6)
  expect(n.rows.map(r=>r.x)).toEqual([0,1,0,1,0,1,0])
  for(const [i,r] of n.rows.slice(1).entries()){
    const last=n.rows[i]!
    expect(last.y+slope(last.x)*(r.x-last.x)).toBeCloseTo(0,12)
  }
  expect(rootTrace({...p,x:Math.sqrt(2/3)},6).issue).toBe('flat')
  expect(rootTrace({...p,bisect:1,lo:-1},6).issue).toBe('sign')
  for(const [i,r] of rootTrace({...p,bisect:1},6).rows.entries()){
    expect(r.hi-r.lo).toBe(2/2**i);expect(cubic(r.hi)*cubic(r.lo)).toBeLessThan(0)
  }
})
it('M52 插值通过每个采样点、对称、一次时常数，求积另算',()=>{
  for(const n of [1,2,5,10,11,20,60])for(const cheb of [true,false]){
    const a=interpolant(n,cheb)
    expect(a.nodes.length).toBe(n+1)
    for(const x of a.nodes)expect(a.evalAt(x)).toBeCloseTo(rungeFn(x),12)
    expect(a.evalAt(.931)).toBe(a.evalAt(-.931))
  }
  expect(interpolant(1,false).trapezoid).toBeCloseTo(1/13,13)
  expect(interpolant(2,false).evalAt(.5)).toBeCloseTo(1-25/104,13)
  expect(interpolant(20,false).evalAt(.95)).toBeCloseTo(-39.952449033,8)
  expect(interpolant(20,true).evalAt(.95)).toBeCloseTo(rungeFn(.95),2)
})
it('M53 两种推进和解析解共用一个整步时刻，大步长增长也能表示',()=>{
  const p=setup('timestep'),a=evolution(p,6)
  expect(a.euler.y).toBeCloseTo(5.0625,13);expect(a.rk.y).toBeCloseTo((83/128)**4,13)
  expect(evolution({...p,h:2},6).euler.y).toBe(-1)
  expect(evolution({...p,h:3},6).time).toBe(9)
  expect(evolution({...p,h:1},0).euler.y).toBe(1)
  expect(evolution({...p,h:1},6).euler.y).toBe(0)
  expect(evolution({...p,k:0},6).rk.y).toBe(1)
  expect(evolution({...p,k:1e4,h:1,end:1e5},6).rk.s).toBeGreaterThan(1e6)
  expect(a.exact.y).toBeCloseTo(Number(a.row(2).exact.y)**2,14)
})
it('M54 整条边、顶点、常数目标和未截角矩形',()=>{
  const p=setup('linearopt'),a=polygon(p,6)
  expect(a.best).toBe(10);expect(a.winners).toEqual([[4,1],[2,3]])
  expect(polygon({...p,a:3},6).winners).toEqual([[4,1]])
  expect(polygon({...p,a:0,b:0},6).dim).toBe(2)
  expect(polygon({...p,a:-1,b:-2},6).best).toBe(0)
  expect(polygon({...p,cap:7},6).dim).toBe(0)
  for(const cap of [2,3,4,5,6]){
    const a=polygon({...p,cap},6)
    expect(a.winners).toHaveLength(2)
    for(const v of a.vertices)expect(a.f(v)).toBeLessThanOrEqual(a.best)
    for(const v of a.winners)expect(a.f(v)).toBe(a.best)
  }
})
it('M55 驻点处曲率、曲率为零、动量反射对称与超范围停机',()=>{
  const p=setup('stationary'),a=optimizePath(p,6)
  expect(a.x).toBeCloseTo(0,12);expect(a.dd(a.x)).toBe(-1)
  expect(optimizePath({...p,convex:1},.6).x).toBe(0)
  expect(optimizePath({...p,x:Math.sqrt(1/3)},6).issue).toBe('flat')
  expect(optimizePath({...p,newton:0,x:1e4,rate:100},6).issue).toBe('large')
  const one=optimizePath({...p,newton:0},6),other=optimizePath({...p,newton:0,x:-.2},6)
  expect(one.rows[1]!.x).toBeCloseTo(.2576,12)
  expect(one.rows.map(r=>r.x)).toEqual(other.rows.map(r=>-r.x))
})
