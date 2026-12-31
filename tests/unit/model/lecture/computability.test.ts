/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {certificate,contradict,increment} from '../../../../src/core/model/lecture/labs/computability.js'
import {higherTrace,resolveCall} from '../../../../src/core/model/lecture/labs/computability-paradigms.js'
import {setup,topics} from './lab-examples.js'
it('机器、反证、归约和方法调用',()=>topics({
  tape:['图灵机','Turing machine'],diagonal:['停机问题','halting problem'],reduction:['多项式时间归约','P vs NP','NP 完全问题'],
  higher:['函数式编程','map filter reduce','纯函数'],dispatch:['动态分派','method overriding','方法重载'],
},['空调停机问题','设备停机时间','图灵测试','设备动态调度','np.array','NP 名词短语']))
it('二进制加 1 全部输入逐格对账',()=>{
  expect(increment({value:7}).at(-1)!.writes).toBe(4)
  for(let value=0;value<=255;value++){
    const a=increment({value}),z=a.at(-1)!
    expect(z.cells.join('').replaceAll('□','')).toBe((value+1).toString(2))
    expect(z.writes).toBe((value.toString(2).match(/1*$/)?.[0].length??0)+1)
    expect(a.slice(1).every((b,i)=>b.was===a[i]!.head&&Math.abs(b.head-b.was)<=1&&b.cells.every((c,j)=>j===b.was||a[i]!.cells[j]===c))).toBe(true)
  }
})
it('反着做，H 无论给哪个答案都矛盾。照做得不出矛盾',()=>{
  expect(contradict(setup('diagonal')).at(-1)?.ends).toBe(false)
  for(const prediction of [0,1])for(const invert of [0,1]){
    const v=contradict({prediction,invert}).at(-1)!
    expect(v.ends===v.halt).toBe(!invert)
    expect(contradict({prediction:1-prediction,invert}).at(-1)!.ends).toBe(!v.ends)
  }
})
it('点集和补集的双向证书，包括空图和完备图',()=>{
  expect(certificate(setup('reduction')).rest).toEqual([1,3])
  expect(certificate(setup('reduction',{chosen:13})).conflicts).toEqual([[2,3]])
  for(const graph of [0,657,1,1023])for(let chosen=0;chosen<32;chosen++)for(const target of [0,2,3,5]){
    const a=certificate({graph,chosen,target})
    expect(a.ok).toBe(a.rest.length<=5-target&&a.edges.every(e=>e.some(j=>a.rest.includes(j))))
  }
})
it('评估顺序只影响共享状态例，空结果取初值',()=>{
  const f=(stateful:number,reverse:number,threshold=5)=>higherTrace(setup('higher',{stateful,reverse,threshold})).at(-1)!
  expect(f(0,0).sum).toBe(14)
  expect(f(0,0).mapped).toEqual(f(0,1).mapped)
  expect([f(1,0).sum,f(1,1).sum]).toEqual([28,40])
  expect(f(1,0).counter).toBe(f(1,1).counter)
  expect(f(0,0,100).sum).toBe(0)
})
it('接收对象只决定实现，参数声明决定重载',()=>{
  expect(resolveCall(setup('dispatch'))).toMatchObject({owner:'Sub',signature:'handle(Shape)'})
  for(const arg of [0,1])for(const override of [0,1]){
    const p=setup('dispatch',{arg,override}),a=resolveCall(p),b=resolveCall({...p,sub:0})
    expect(a.signature).toBe(b.signature)
    expect(b.owner).toBe('Base')
    expect(a.owner).toBe(arg&&!override?'Base':'Sub')
    expect(resolveCall({...p,sub:0,declaration:1}).type).toBe('Sub')
  }
})
