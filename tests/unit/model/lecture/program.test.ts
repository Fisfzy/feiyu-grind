/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { binding, closureSteps, costAt } from '../../../../src/core/model/lecture/labs/program.js'
import { dijkstraSteps,edges,shortest,spanning } from '../../../../src/core/model/lecture/labs/program-graph.js'
import { moments } from '../../../../src/core/model/lecture/physics/moments.js'
import { setup,topics } from './lab-examples.js'

it('C12–C16 标题与同名用法',()=>{
  topics({dijkstra:['Dijkstra','最短路径'],spanning:['最小生成树','Prim','Kruskal'],growthrate:['大 O','时间复杂度','Big O'],
    binding:['变量引用','引用赋值','pointer dereference'],closure:['闭包','lexical scope','closure']},
    ['最短路径 Bellman-Ford','代数闭包','传递闭包','鼠标指针','时钟指针'])
})
it('C12 反例到 T 算成 4，逐路核算 3。非负含零与并列时结果相同，距离按定点顺序不减',()=>{
  const p=setup('dijkstra')
  expect(dijkstraSteps(p).at(-1)).toMatchObject({dist:[0,2,5,4],missed:true})
  expect(shortest(edges(p),true)).toMatchObject({cost:3,path:[0,2,1,3]})
  for(const ba of [0,.333,8])for(const sa of [0,2,7])for(const sb of [0,2,5]){
    const q={...p,ba,sa,sb}
    const a=dijkstraSteps(q).at(-1)!
    expect(a.dist[3]).toBeCloseTo(shortest(edges(q),true).cost)
    const order=a.done.map(i=>a.dist[i]!)
    expect(order).toEqual([...order].sort((a,b)=>a-b))
  }
})
it('C13 树上到 T 为 9，全图为 8。枚举所有三边连通子集核验成本，Prim 和 Kruskal 同价',()=>{
  const p=setup('spanning')
  expect(shortest(edges(p),false).cost).toBe(8)
  expect(spanning(p).at(-1)).toMatchObject({picked:[0,2,4],cost:9})
  for (const w of [{},{sa:0,sb:0,ba:0,atCost:0,bt:0},{ba:12,atCost:.1},{sa:5,sb:6,bt:11,atCost:2}]) {
    const q={...p,...w}
    const sets=Array.from({length:32},(_,mask)=>edges(q).filter(e=>mask&(1<<e.id)))
    const valid=sets.filter(sub=>sub.length===3&&new Set(sub.flatMap(e=>[e.u,e.v])).size===4)
    const cost=Math.min(...valid.map(sub=>sub.reduce((a,e)=>a+e.weight,0)))
    for(const method of [0,1])expect(spanning({...q,method}).at(-1)!.cost).toBeCloseTo(cost)
  }
})
it('C14 10 项时 100 对 1000，100 项相交。超出课题的交点不进时间条',()=>{
  const p=setup('growthrate')
  expect(costAt(p,.3)).toMatchObject({linear:1000,square:100})
  for(const n of [1,100,200,888819,1000000]) {
    const q={...p,n},mark=moments('growthrate',q,6).find(m=>m.key==='tie')
    if(n<100)expect(mark).toBeUndefined()
    else {const r=costAt(q,mark!.t);expect(r.n).toBe(100);expect(r.linear).toBe(r.square)}
  }
})
it('C15 通过引用和指针写入，复制和重绑分离。即使两数相等也不能认定同一位置',()=>{
  for(const mode of [0,1,2,3]){
    const p=setup('binding',{mode})
    expect(binding(p,2).x).toBe(3)
    expect(binding(p,3).x).toBe(mode===0||mode===3?8:3)
    expect(binding({...p,after:3},3).shared).toBe(mode===0||mode===3)
  }
})
it('C16 共用计数器返回 1、2、3；两次创建为 1、1、2。外层同名值不影响内部，步长也可为零',()=>{
  for(const share of [0,1]){
    const p=setup('closure',{share})
    const values=(q:typeof p)=>closureSteps(q).slice(-3).map(a=>a.read)
    expect(values(p)).toEqual(share?[1,2,3]:[1,1,2])
    expect(values({...p,outer:-333})).toEqual(values(p))
    expect(values({...p,delta:0})).toEqual([0,0,0])
  }
})
