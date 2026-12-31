import { expect,it } from 'vitest'

import { coinTrace,coverage,flagged,mix,sampling,toss } from '../../../../src/core/model/lecture/labs/statistics.js'
import { comparePosition } from "../../../../src/core/model/lecture/physics/prediction.js"
it('硬币 · 相同种子有相同前缀，极端概率全部同面',()=>{
  const f=(t:number,chance=.5)=>toss({seed:17,chance,trials:200},t)
  expect(f(0).rate).toBeUndefined()
  expect(f(.3).heads).toBe(6)
  expect(f(6).heads).toBe(101)
  expect(f(6).xs.slice(0,10)).toEqual(f(.3).xs)
  expect(f(6,0).heads+f(6,1).heads).toBe(200)
})
it('已知标准差区间 · 同一批标准化偏差的覆盖事件不变，样本量翻 4 倍宽度减半',()=>{
  const run=(sample:number,seed=17,t=7)=>coverage({level:1,sample,seed},t)
  expect(run(16).radius).toBeCloseTo(.98)
  expect(run(16).miss).toBe(9)
  expect(run(16,38).miss).toBe(5)
  expect(run(16,17,0).bars).toEqual([])
  expect(run(64).radius).toBeCloseTo(run(16).radius/2)
  expect(run(64).bars.map(x=>x.covers)).toEqual(run(16).bars.map(x=>x.covers))
})
it('贝叶斯 · 真标记与误报合成分母，零误报时后验为 1',()=>{
  const f=(base:number,falseRate=10)=>flagged({base,hit:90,falseRate},3)
  expect(f(1)).toMatchObject({yes:9,no:99,all:108})
  expect(f(1).prob).toBeCloseTo(100/12)
  expect(f(1,0).prob).toBe(100)
  expect(f(50).prob).toBe(90)
  expect(f(7.15).yes+f(7.15).no).toBeCloseTo(f(7.15).all)
})

it('百分比之差按百分点读',()=>{
  const act={type:'physics',id:'test',model:'bayes',guess:'下标'} as const
  expect(comparePosition(act,[1],'zh').text).toContain('7.333 个百分点')
  expect(comparePosition(act,[1],'en').text).toContain('7.333 percentage points')
})

it('均匀抽样 · 组数守恒，每组 16 个数的标准差是单次抽取的 1/4',()=>{
  const f=(n:number,t=6)=>sampling({sample:n,seed:17},t)
  expect(f(16,0).bins.every(x=>x===0)).toBe(true)
  expect(f(1).se).toBeCloseTo(Math.sqrt(1/12))
  expect(f(16).se*4).toBeCloseTo(f(1).se)
  expect(f(16).bins.reduce((a,b)=>a+b,0)).toBe(120)
  expect(f(16).current[0]).toBe(f(1).last)
})
it('辛普森反转 · 各自加权，权重相同时恢复原差距',()=>{
  const f=(a:number,b:number)=>mix({a,b},3)
  expect(f(20,80).rows.map(r=>r.total)).toEqual([50,70])
  expect(f(20,80).gap).toBe(-20)
  for(const w of [1,20,46.4,80,99])expect(f(w,w).gap).toBeCloseTo(10)
})

it('一万次抛掷按原数计数，压缩绘图只保留实际出现的点和终点',()=>{
  const p={trials:10000,seed:42,chance:.5}
  const raw=toss(p,6),plot=coinTrace(p,6,300)
  expect(plot.points.length).toBeLessThanOrEqual(601)
  expect(plot.points.at(-1)).toEqual({j:10000,rate:raw.heads/10000})
  expect(plot.points.every(({j,rate})=>raw.xs[j-1]===rate)).toBe(true)
  expect(coinTrace(p,3,300).rate).toEqual(raw.xs[4999])
  expect(coinTrace({...p,chance:1},6,300).heads).toBe(10000)
})
it('每组超过 16 个数也真正抽满，旧样本是同一种子下的前缀',()=>{
  for(const time of [1,3,6]){
    const at=(sample:number)=>sampling({sample,seed:17},time)
    const all=at(1000)
    expect(all.current).toHaveLength(1000)
    expect(all.current.slice(0,30)).toEqual(at(30).current)
    expect(all.current.slice(0,16)).toEqual(at(16).current)
    expect(all.last).toBeCloseTo(all.current.reduce((a,b)=>a+b,0)/1000)
    expect(all.mean).toBeCloseTo(.5,1)
  }
})
