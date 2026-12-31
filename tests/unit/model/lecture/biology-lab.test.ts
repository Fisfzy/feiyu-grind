import { expect,it } from 'vitest'

import { growth,peas,split,stock,water } from '../../../../src/core/model/lecture/labs/biology.js'

it('花色 · 每格各取一个，交换亲本概率相同，纯合隐性配对全为白花',()=>{
  const f=(a:number,b:number)=>peas({a,b},4)
  expect(f(1,1).grid).toEqual(['PP','Pp','Pp','pp'])
  expect(f(1,1).rate).toBe(25)
  expect(f(2,2).rate).toBe(100)
  expect(f(0,2).rate).toBe(0)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)expect(f(i,j).rate).toBe(f(j,i).rate)
})
it('种群 · 容量一半时增长量最大，容量两边增长方向不同，半容量两边斜率对称',()=>{
  const f=(start:number,t=0)=>growth({start,limit:100,rate:.5},t)
  const peak=f(20,f(20).middle)
  expect(peak.total).toBeCloseTo(50)
  expect(peak.change).toBeCloseTo(12.5)
  expect(f(100,12).total).toBe(100)
  expect(f(120).change).toBeLessThan(0)
  expect(f(20).change).toBeCloseTo(f(80).change)
})
it('等压渗透 · 平衡浓度相等，两侧交换互补，不可通过的溶质各自守恒',()=>{
  const f=(blue:number,gold:number,t:number)=>water({blue,gold,left:50},t)
  expect(f(3,1,4).now).toBe(75)
  expect(f(3,1,4).c1).toBeCloseTo(f(3,1,4).c2)
  expect(f(1,1,0).dir).toBe(0)
  for(const t of [0,.4,3,4]){
    const a=f(1,8,t)
    expect(a.now+f(8,1,t).now).toBeCloseTo(100)
    expect(a.c1*a.now).toBeCloseTo(1)
    expect(a.c2*(100-a.now)).toBeCloseTo(8)
  }
})

it('两型选择 · 比例和为 1，缺失类型不会被创造，等适合度保持原占比',()=>{
  const f=(share:number,factor:number,t=6)=>stock({share,factor},t)
  expect(f(20,2,1).fraction).toBeCloseTo(100/3)
  expect(f(20,2,2).fraction).toBeCloseTo(50)
  expect(f(0,2).fraction).toBe(0)
  expect(f(25,1).fraction).toBe(25)
  expect(f(25,2).fraction+f(75,.5).fraction).toBeCloseTo(100)
})
it('分裂 · 复制不改变染色体数，复制后核 DNA 总数守恒',()=>{
  expect(split({pairs:1},1,true)).toMatchObject({count:2,dna:4})
  expect(split({pairs:1},3,true)).toMatchObject({count:1,dna:1,cells:4})
  for(const pairs of [1,2])for(const meiosis of [true,false]){
    for(const t of [0,1,2,3]){
      const a=split({pairs},t,meiosis)
      expect(a.cells*a.dna).toBe((t?4:2)*pairs)
    }
  }
})
