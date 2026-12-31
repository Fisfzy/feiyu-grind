/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { coinPlan, searchQueens,stepsTable } from '../../../../src/core/model/lecture/labs/algorithms.js'
import { bounds, sortSteps } from '../../../../src/core/model/lecture/labs/algorithms-order.js'
import { inputs, ints } from '../../../../src/core/model/lecture/labs/step-film.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import { setup,topics } from './lab-examples.js'
it('C07–C11 短课题、同名的其他意思和提问',()=>{
  topics({bisect:['二分查找','二分搜索','binary search'],partition:['归并排序','快速排序','mergesort','quicksort'],
    stairs:['动态规划','dynamic programming'],greedy:['贪心算法','找零问题','coin change'],queens:['八皇后','回溯算法','N-queens']},
    ['贪心的人','皇后传记','回溯历史'])
})
it('C07 相等时的左右边界，空集和越过末尾。对有序输入，各次都保留线性扫描结果',()=>{
  for(const right of [0,1])for (const key of [-1,2,8,9,10]){
    const all=bounds(setup('bisect',{right,key})),answer=all[0]!.linear
    expect(all.at(-1)!.lo).toBe(answer)
    expect(all.every(x=>x.lo<=answer&&x.hi>=answer)).toBe(true)
    if(key===2)expect(answer).toBe(right?4:1)
  }
  expect(bounds(setup('bisect',{v1:5,v2:1})).at(-1)).toMatchObject({linear:0,lo:2,sorted:false})
})
it('C08 已排序 8 项，末项分区 28 次，归并 12 次。含并列与负数时仍保留所有编号，归并稳定',()=>{
  for (const method of [0,1,2]) for(const extra of [{},{v3:-1,v5:1,v8:1},Object.fromEntries(ints(8,1).map(i=>['v'+i,0]))]){
    const p=setup('partition',{method,...extra}),v=inputs(p,8),end=sortSteps(p).at(-1)!
    expect(end.ids.map(i=>v[i])).toEqual([...v].sort((a,b)=>a-b))
    expect([...end.ids].sort()).toEqual(ints(8))
    if (!Object.keys(extra).length&&method!==2)expect(end.count).toBe(method?28:12)
    if (!method)expect(end.ids).toEqual(ints(8).sort((a,b)=>v[a]!-v[b]!))
  }
})
it('C09 6 级有 13 种。前向和反向数出的递归访问次数相等，只迈得出一步时也成立',()=>{
  for (const n of [1,6,72])for(const jump of [2,3,12]){
    const {visits,ways,calls}=stepsTable({n,jump})
    expect(visits.reduce((a,b)=>a+b)).toBe(calls[n])
    expect(visits[0]).toBe(ways[n])
    if(n===6&&jump===2)expect([ways[n],visits[4],calls[n]]).toEqual([13,2,33])
    if(jump>n)expect(ways[n]).toBe(1)
    expect(Number.isSafeInteger(calls[n])).toBe(true)
  }
})
it('C10 反例、凑不齐、空目标和相同面值。穷举小题校验最少枚数和金额',()=>{
  const {local,best}=coinPlan(setup('greedy'))
  expect([local.used,best.used]).toEqual([3,2])
  for(const amount of ints(17))for(const [a,b,c] of [[1,3,4],[4,6,8],[3,3,3]] as const){
    const plan=coinPlan({a,b,c,amount})
    let min=Infinity
    for(let i=0;i*a<=amount;i++)for(let j=0;i*a+j*b<=amount;j++){
      const rest=(amount-i*a-j*b)/c
      if(Number.isInteger(rest))min=Math.min(min,i+j+rest)
    }
    expect(plan.best.left?Infinity:plan.best.used).toBe(min)
    for(const r of [plan.local,plan.best])expect(r.counts.reduce((s,v,i)=>s+plan.coins[i]!*v,r.left)).toBe(amount)
  }
})
it('C11 4 皇后撤回只拿走第 2 枚。2 和 3 无解。每一个保留的局面都无同列、同斜线',()=>{
  for(const n of [1,2,3,4,8,12]) {
    const all=searchQueens({n,first:0})
    for(const {cols} of all)for(const sign of [0,1,-1])expect(new Set(cols.map((v,i)=>v+i*sign)).size).toBe(cols.length)
    expect(all.at(-1)!.cols.length).toBe(n===2||n===3?0:n)
    if(n===4){
      expect(all.find(a=>a.kind==='back')!.cols).toEqual([0])
      expect(all.at(-1)!.cols).toEqual([1,3,0,2])
    }
  }
})

it('新增的相邻课题只命中对应实验',()=>{
  expect(matches('二分法求根')).toEqual(['newtonroot'])
})
