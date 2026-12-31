/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { connectives,infer,outcome,premiseCheck } from '../../../../src/core/model/lecture/labs/logic.js'
import { matches } from '../../../../src/core/model/lecture/physics/choose.js'

it('或和异或只在都真时不同，两个输入对调不影响结果',()=>{
  const a=connectives({right:0},5)
  expect(a.row).toMatchObject({a:true,b:true,left:true,right:false})
  expect(a.diff).toBe(1)
  expect(connectives({right:0},0).row).toMatchObject({a:false,b:false,left:false,right:false})
  expect(connectives({right:1},5).diff).toBe(2)
  for(const right of [0,1]){
    const {rows}=connectives({right},5)
    for(const r of rows){
      const other=rows.find(x=>x.a===r.b&&x.b===r.a)!
      expect([r.left,r.right]).toEqual([other.left,other.right])
    }
  }
})
it('3 条前提逐项筛掉 8 种可能，去掉任一条只会放宽约束',()=>{
  const all=premiseCheck({remove:0},6)
  expect([0,2,4,6].map(t=>premiseCheck({remove:0},t).remaining)).toEqual([8,4,2,1])
  expect(all.forced).toBe(true)
  expect(premiseCheck({remove:2},6)).toMatchObject({for:2,against:1,remaining:3,example:{a:true,b:false,c:false}})
  for(const remove of [1,2,3]){
    const partial=premiseCheck({remove},6)
    expect(partial.forced).toBe(false)
    expect(partial.for).toBeGreaterThan(0)
    expect(partial.for+partial.against).toBe(partial.remaining)
    for(const [i,r] of all.rows.entries())if(r.ok)expect(partial.rows[i]!.ok).toBe(true)
  }
})
it('肯定后件和否定前件的反例相同，合法推理没有反例',()=>{
  expect(infer({form:2},6).exception).toMatchObject({a:false,b:true,claim:false,rule:true,extra:true})
  for(const form of [0,1,2,3]){
    const a=infer({form},6)
    expect(a.valid).toBe(form<2)
    expect(infer({form},0).possible).toHaveLength(4)
    expect(infer({form},4).valid).toBeUndefined()
    expect(outcome({form},4,true)).toBe('还没查完')
    expect(a.possible.every(r=>r.rule&&r.extra)).toBe(true)
  }
  expect(infer({form:2},6).exception).toEqual(infer({form:3},6).exception)
})
it('天气、购票、不加学科的「或」不触发',()=>{
  for(const q of ['路是不是湿的','购买入场券','要不要饭或面','or']) expect(matches(q)).toEqual([])
})
