/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {square} from '../../../../src/core/model/lecture/labs/foundations.js'
import {meeting,numeralCode,substitution} from '../../../../src/core/model/lecture/labs/foundations-logic.js'
import {omitted,order} from '../../../../src/core/model/lecture/labs/foundations-set.js'
import {setup,topics} from './lab-examples.js'

it('量词、不可数性与序数分开，语法词不匹配',()=>{
  topics({quantifiers:['量词顺序','谓词逻辑','order of quantifiers'],godel:['哥德尔不完备定理','diagonal lemma'],
    cantor:['康托尔对角线','不可数集','uncountability'],ordinal:['序数','选择公理','ordinal addition'],
    naturality:['交换图','函子','自然变换','commutative diagram']},['汉语量词','正则表达式量词','英语序数词','C++ 仿函数'])
})
it('M61 三行各有见证未必有共同列。穷举 512 张表与直接语义逐一比较',()=>{
  expect(meeting(setup('quantifiers'),6)).toMatchObject({each:3,common:0})
  expect(meeting({a:0,b:7,c:7},6).count).toBe(0)
  for(let i=0;i<512;i++){
    const a=meeting({a:i&7,b:(i>>3)&7,c:i>>6},6)
    expect(a.count).toBe([1,2,4].filter(k=>a.rows.every(v=>v&k)).length)
    if(a.common)expect(a.each).toBe(3)
  }
})
it('M62 代入的是数字符号。编码可以逐个取回，换性质仍只在代入模板编号时相同',()=>{
  expect(numeralCode('0')).toBe('152016')
  const g=substitution({neg:1,fill:0})
  expect(g.sentence).toBe('11121315212121222123212416')
  for(const neg of [0,1])for(const fill of [0,1,2]){
    const a=substitution({neg,fill})
    expect(a.fixed).toBe(fill===0)
    expect(a.sentence.slice(a.prefix.length+4,-2).match(/../g)!.map(x=>x[1]).join('')).toBe(a.chosen)
  }
})
it('M63 每一行都有自己的排除位。改非对角位不改新串，抄对角位不给见证',()=>{
  const p=setup('cantor'),a=omitted(p,5)
  expect(a.output.join('')).toBe('01011')
  expect(omitted({...p,copy:1},5).distinct).toBe(0)
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const k='r'+i,b=omitted({...p,[k]:p[k]!^(16>>j)},5)
    expect(b.output.filter((v,h)=>v!==a.output[h])).toHaveLength(Number(i===j))
    expect(b.distinct).toBe(5)
  }
})
it('M64 空集使选择数为 0。配对不重复，前添和末添有相同的像而只有后者可能有最大项',()=>{
  const p=setup('ordinal')
  expect(order(p,6).total).toBe(8)
  expect(order({...p,set:1},6).total).toBe(0)
  for(const tail of [0,1,2,3]){
    const a=order({...p,tail},6),b=order({...p,tail,mode:0},6)
    expect(a.maximum).toBe(tail>0)
    expect(b.maximum).toBe(false)
    expect(new Set(a.image).size).toBe(6)
    expect(b.image).toEqual(a.image)
    expect(a.image.every(v=>a.labels.includes(v))).toBe(true)
  }
})
it('M65 检查所有候选分量。在这个范畴里只有两个投影自然，交换变体破坏恒等与复合',()=>{
  const p=setup('naturality')
  expect(square(p).now).toMatchObject({w:1,top:2,right:0,bottom:1})
  expect(square(p).errors).toHaveLength(2)
  const good=[]
  for(let n=0;n<16;n++){
    const a=square({...p,v0:n>>3,v1:n>>2&1,v2:n>>1&1,v3:n&1})
    if(a.natural)good.push(n)
    expect(a.failed).toBe(0)
  }
  expect(good).toEqual([3,5])
  expect(square({...p,swap:1})).toMatchObject({id:false,failed:8,natural:false})
})
