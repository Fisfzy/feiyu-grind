import { expect,it } from 'vitest'

import { attend,descent,probabilities,soften } from '../../../../src/core/model/lecture/labs/ai.js'
it('梯度下降 · 大步跨过最低点，学习率 2 时等幅反向，损失与起点符号无关',()=>{
  const run=(rate:number,start=3,t=6)=>descent({rate,start},t)
  expect(run(1.5,3,1).x).toBe(-1.5)
  expect(run(1).loss).toBe(0)
  expect(run(0).x).toBe(3)
  expect(run(2).x).toBe(3)
  expect(run(2.2).loss).toBeGreaterThan(4.5)
  expect(run(1.3,-3).loss).toBeCloseTo(run(1.3).loss)
})
it('温度 · 相等分数平分概率，平移不改分配，温度升高不换排序',()=>{
  const p={tau:2,logitA:2,logitB:1,logitC:0}
  expect(probabilities([0,0,0])).toEqual([1/3,1/3,1/3])
  expect(soften(p,0).probs[0]).toBeCloseTo(.665241,5)
  expect(soften(p,4).probs[0]).toBeCloseTo(.50648,5)
  expect(probabilities([4,0,-4],.2).reduce((a,b)=>a+b)).toBeCloseTo(1)
  expect(probabilities([2,1,0])).toEqual(probabilities([4,3,2]))
})
it('注意力 · 只改值，权重不变。零查询给平均值',()=>{
  const p={query:1,keyA:-1,keyB:0,keyC:1,last:0}
  const a=attend(p,5), b=attend({...p,last:6},5)
  expect(a.weights[2]).toBeCloseTo(.665241,5)
  expect(a.subtotal[2]).toBe(0)
  expect(a.weights).toEqual(b.weights)
  expect(b.out-a.out).toBeCloseTo(6*a.weights[2]!)
  expect(attend({...p,query:0},5).out).toBe(2)
})

import { chain, filterAt } from '../../../../src/core/model/lecture/labs/ai.js'
it('卷积 · 响应只出现在边缘，常数保持，左右交换差值反号',()=>{
  const p={cut:2,light:3,dark:1,kind:0}
  expect(filterAt(p,0).outputs).toEqual([0,4,0,0,4,0,0,4,0])
  expect(filterAt({...p,light:1,dark:3},.62).out).toBe(-4)
  expect(filterAt({...p,cut:4,kind:1},4.96).out).toBe(3)
  expect(filterAt({...p,cut:0},4.96).out).toBe(0)
})
it('反传 · 损失对称，导数反号，有限差分交叉检查',()=>{
  const f=(weight:number)=>chain({weight,x:2,target:3},6)
  expect(f(-1).dw).toBe(-8)
  expect(f(0).dw).toBe(0)
  expect(f(.79).loss).toBeCloseTo(f(-.79).loss)
  expect(f(.79).dw).toBeCloseTo(-f(-.79).dw)
  expect(f(.79).dw).toBeCloseTo((f(.790001).loss-f(.789999).loss)/.000002)
})

import { models } from '../../../../src/core/model/lecture/labs/ai.js'
import { modelLine } from '../../../../src/core/protocols/physics.js'
it('梯度下降 · 起点在谷底时说清为什么不动，对比换成会动的起点；别处照旧只换学习率',()=>{
  const lab=models.descent!,at=(start:number,rate:number)=>({start,rate})
  for(const rate of [.01,.25,1.5,2.2]){
    expect(new Set([0,1,2,6].map(t=>descent(at(0,rate),t).x))).toEqual(new Set([0]))
    expect(lab.still!(at(0,rate))).toMatch(/start=3/)
    expect(lab.feedback!(at(0,rate),3,true)).toMatch(/最低点.*都不动/)
    const other=lab.study.compare!(at(0,rate))
    expect(other).toEqual(at(3,rate))
    expect(descent(other,6).x).not.toBe(3)
  }
  expect(lab.still!(at(.1,.25))).toBeUndefined()
  expect(lab.feedback!(at(3,.5),1,true)).toBe('每更新 1 次，到 0 的距离就乘 0.5。')
  expect(lab.study.compare!(at(3,1.5))).toEqual(at(3,2.2))
  expect(lab.study.compare!(at(3,2.2))).toEqual(at(3,1.5))
  expect(lab.study.primary).toBe('rate')
  expect(modelLine('descent')).toMatch(/start=0 is already the minimum.*above 2 it runs away/)
})
