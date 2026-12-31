/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {choose,clockCalc,continuation,mod,unionCount} from '../../../../src/core/model/lecture/labs/discrete.js'
import {cubeEvents,cutConic,dot3,section} from '../../../../src/core/model/lecture/labs/discrete-geometry.js'
import {linkKey,links,walk} from '../../../../src/core/model/lecture/labs/discrete-graph.js'
import {setup,topics} from './lab-examples.js'

it('标记 3 个，核对组合、排列、空集与容斥每步权重',()=>{
  const p=setup('inclusion')
  expect([0,2,4].map(t=>unionCount(p,t).current)).toEqual([18,9,10])
  expect(unionCount({...p,ordered:1},6).total).toBe(60)
  for(let n=3;n<=8;n++)for(let k=0;k<=n+1;k++){
    const a=unionCount({n,k,ordered:0},6)
    const direct=Array.from({length:2**n},(_,i)=>i).filter(i=>(i&7)&&i.toString(2).replace(/0/g,'').length===k)
    expect(a.total).toBe(direct.length)
    expect(a.groups.reduce((v,g)=>v+g.number,0)).toBe(a.total)
  }
})
it('穷举 4 点所有简单图，对照欧拉路判定，独立检查最大匹配和相邻异色',()=>{
  const p=setup('eulerwalk')
  expect(walk(p,6)).toMatchObject({odd:4,best:-1,maximum:2})
  expect(walk({...p,ab:0,start:2},6).visited).toEqual([2,1,3,0,2,3])
  expect(walk({...p,ab:2,bc:2},6).match).toBe(false)
  expect(walk({...p,color3:3},6).conflicts).toEqual([])
  for(let bits=0;bits<64;bits++){
    const q={...p,...Object.fromEntries(links.map((_,j)=>[linkKey(j),(bits>>j)&1]))}
    const a=walk(q,6),seen=new Set<number>([a.degrees.findIndex(d=>d>0)])
    for(let i=0;i<4;i++)for(const e of a.active){
      const [x,y]=links[e]!
      if(seen.has(x)||seen.has(y)){seen.add(x);seen.add(y)}
    }
    expect(a.best>=0).toBe(a.odd<=2&&a.degrees.every((n,i)=>!n||seen.has(i)))
    expect(a.maximum).toBe(((q.ab&&q.cd)||(q.bc&&q.ad)||(q.ca&&q.bd))?2:bits?1:0)
  }
})
it('同余钟不随加整圈变化，约分只保留正确的模数',()=>{
  expect(clockCalc(setup('modulo'))).toMatchObject({ax:4,ay:4,d:2,small:3,same:false})
  for(const modulus of [2,6,17,96,1000000])for(const factor of [-7,0,4,5])for(const y of [-50,1,4,18]){
    const a=clockCalc({modulus,factor,x:1,y})
    expect(a.equal).toBe(mod(1-y,a.small)===0)
    expect(a.ay).toBe(mod(factor*(y+modulus),modulus))
    for(const r of a.rows)expect(r.u).toBe(r.v*r.q+r.r)
  }
})
it('圆锥上每一点同时满足三维锥方程、截面方程与焦准比，开口曲线不会凭空闭合',()=>{
  const p=setup('conic')
  expect(cutConic(p,1.5)).toMatchObject({dF:1.5,dLine:1.5})
  expect(cutConic({...p,ecc:0},0).line).toBeNull()
  for(const ecc of [0,.5,.999999,1,1.25,2,20]){
    const a={...p,ecc}
    for(const t of [0,1.5,2.3,3,4.5,6]){
      const q=cutConic(a,t)
      expect(q.x**2+q.v**2).toBeCloseTo((q.k*q.z)**2,9)
      expect(q.dF).toBeCloseTo(q.dLine===null?1:ecc*q.dLine,9)
      expect(cutConic(a,6-t).v).toBeCloseTo(-q.v,9)
    }
    if(ecc>=1)expect(cutConic(a,0).v).toBeGreaterThan(0)
  }
})
it('递推额外项的组合恒等式与相同前缀',()=>{
  const p=setup('sequence')
  expect(continuation(p,6).rows[4]).toMatchObject({a:25,b:31})
  for(const prefix of [1,2,4,12])for(const extra of [-1,0,2.5]){
    const a=continuation({prefix,extra},6)
    for(const q of a.rows){
      if(q.n<=prefix)expect(q.a).toBe(q.b)
      expect(q.b).toBe(q.n**2+extra*choose(q.n-1,prefix))
    }
  }
})
it('立方体逐棱切割，点线面、六边形、镜像和二次缩放',()=>{
  const p=setup('cubeplane')
  expect(cubeEvents(p)).toEqual([2,4])
  expect(section(p,3).area).toBeCloseTo(3*Math.sqrt(3)/4,12)
  expect(section(p,3).edges).toBe(6)
  expect(section(p,2).edges).toBe(3)
  expect(section(p,0).out).toHaveLength(1)
  expect(section({...p,b:0},0).out).toHaveLength(2)
  expect(section({...p,a:0,b:0},0)).toMatchObject({area:1,edges:4})
  for(const a of [-10,-1,0,1,2])for(const t of [0,1.25,2,3,4.63,6]){
    const q=section({...p,a},t),r=section({...p,a,side:3},6-t)
    expect(q.area*9).toBeCloseTo(r.area,9)
    expect(q.edges).toBeLessThanOrEqual(6)
    for(const x of q.out)expect(dot3(q.n,x.p)).toBeCloseTo(q.d,10)
  }
})
it('离散与几何课题不碰同名的课',()=>topics({
  inclusion:['排列组合','容斥原理','inclusion-exclusion'],eulerwalk:['一笔画','图着色','Euler path'],
  modulo:['辗转相除法','模运算','modular arithmetic'],conic:['圆锥曲线','离心率','conic sections'],
  sequence:['数列与递推','sequence rules'],cubeplane:['立方体截面','slicing a cube'],
},['图像匹配','正方体体积','等差数列']))
