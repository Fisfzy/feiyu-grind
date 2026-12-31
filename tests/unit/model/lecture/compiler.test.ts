/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {assignRegisters,program,syntax} from '../../../../src/core/model/lecture/labs/compiler.js'
import {collect,links} from '../../../../src/core/model/lecture/labs/compiler-gc.js'
import {substitution,varianceCheck} from '../../../../src/core/model/lecture/labs/compiler-types.js'
import {setup,topics} from './lab-examples.js'
it('语言和编译器的中英课题',()=>topics({
  capture:['变量捕获','λ 演算','lambda calculus'],variance:['型变','类型推导','array covariance'],
  parsing:['语法树','词法分析','operator precedence'],optimize:['编译器优化','死代码删除','register allocation'],
  garbage:['垃圾回收','引用计数','mark and sweep'],
},['小区垃圾回收','协变导数','covariant derivative','垃圾分类与垃圾回收','英语语法分析']))
it('自由变量只在冲突且照抄时被捕获',()=>{
  expect(substitution(setup('capture')).final).toBe('y w')
  for(const arg of [0,1,2])for(const inner of [0,1]){
    const safe=substitution({arg,inner,safe:1}),raw=substitution({arg,inner,safe:0})
    expect(safe.final).toBe(safe.arg+' w')
    expect(raw.final!==safe.final).toBe(!arg&&!inner)
    expect(safe.name).not.toBe(safe.arg)
  }
})
it('读正向，写反向，两者都允许时类型相等',()=>{
  expect(varianceCheck(setup('variance'))).toMatchObject({readOK:true,writeOK:false,fits:false,admits:true})
  for(const actual of [0,1])for(const view of [0,1]){
    const check=(mode:number)=>varianceCheck({actual,view,mode,dog:0})
    expect(check(0).safe).toBe(varianceCheck({actual:view,view:actual,mode:1,dog:1}).safe)
    expect(check(2).safe).toBe(actual===view)
  }
})
it('先分词，再按结合性和括号建树。生成的指令与手算一致',()=>{
  const p=setup('parsing')
  expect(syntax(p).out.value).toBe(14)
  expect(syntax({...p,parens:1}).out.value).toBe(20)
  expect(syntax({...p,a:1234,b:0}).tokens).toHaveLength(5)
  expect(syntax({...p,leftop:1,rightop:1}).out.value).toBe(-5)
  const calc=(a:number,b:number,k:number)=>[a+b,a-b,a*b][k]!
  for(const parens of [0,1])for(const leftop of [0,1,2])for(const rightop of [0,1,2]){
    const z=syntax({...p,leftop,rightop,parens,x:-1})
    expect(z.out.value).toBe(!parens&&rightop===2&&leftop!==2?calc(-1,12,leftop):calc(calc(-1,3,leftop),4,rightop))
    expect(z.code[1]!.id).toBe(z.tree.id)
  }
})
it('输出依赖关系而非空格决定存活，寄存器减少不改变值',()=>{
  expect(program(setup('optimize')).result).toBe(56)
  for(const observe of [0,1])for(const slots of [1,2,3])for(const a of [-20,0,3]){
    const p=setup('optimize',{slots,observe,a}),q=program(p),r=assignRegisters(p).at(-1)!
    expect(q.run(q.raw)).toBe(q.result)
    expect(q.run(q.folded)).toBe(q.result)
    expect(q.pruned.some(v=>v.key==='d')).toBe(!!observe)
    expect(r.stores).toBe(Number(slots===1))
    expect(r.loads).toBe(r.stores)
    expect(r.reg).toContain('r')
  }
})
it('循环拖住下游。枚举所有引用和根，追踪保留的恰是可达对象',()=>{
  expect(collect(setup('garbage')).at(-1)!.live).toEqual([1,2,3])
  expect(collect(setup('garbage',{edges:11})).at(-1)!.live).toEqual([])
  let errors=0
  for(let roots=0;roots<16;roots++)for(let edges=0;edges<128;edges++){
    let seen=roots
    for(let k=0;k<4;k++)links.forEach(([i,j],b)=>{if((edges>>b&1)&&(seen>>i&1))seen|=1<<j})
    const retained=(rc:number)=>collect({rc,edges,roots}).at(-1)!.live.reduce((m,i)=>m|1<<i,0)
    if(retained(0)!==seen||(retained(1)&seen)!==seen)errors++
  }
  expect(errors).toBe(0)
})
