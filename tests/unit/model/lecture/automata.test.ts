/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {bracketInput,buildDfa,parseWord,traceDfa} from '../../../../src/core/model/lecture/labs/automata.js'
import {borders,cover,doubling,matching,strings} from '../../../../src/core/model/lecture/labs/automata-search.js'
import {growTree} from '../../../../src/core/model/lecture/labs/automata-tree.js'
import {setup,topics} from './lab-examples.js'
it('旋转、查找、代价与形式语言',()=>topics({
  rotations:['红黑树','平衡二叉树','AVL tree'],kmp:['字符串匹配','KMP','prefix function'],
  amortized:['均摊分析','近似算法','vertex cover'],subsets:['NFA','有限自动机','subset construction'],
  nesting:['下推自动机','括号匹配','上下文无关文法','pumping lemma'],
},['海报旋转设计','泵的工作原理','车辆自动驾驶','近似计算圆周率']))
it('旋转保留键序，AVL 逐节点查高度，LLRB 查黑高和红边',()=>{
  expect(growTree(setup('rotations',{take:3})).at(-1)).toMatchObject({rotations:2,nodes:[{key:10,level:1},{key:20,level:0},{key:30,level:1}]})
  for(const method of [0,1])for(let k=0;k<44;k++){
    const values=Array.from({length:7},(_,i)=>k?((i+1)*(k+3)+k*i*i)%13:1)
    const p=setup('rotations',{method,...Object.fromEntries(values.map((v,i)=>['v'+(i+1),v]))})
    const pages=growTree(p),a=pages.at(-1)!
    for(const f of pages)expect(f.nodes.map(v=>v.key)).toEqual([...new Set(values.slice(0,f.used))].sort((x,y)=>x-y))
    if(!method)expect(a.nodes.every(n=>Math.abs(n.balance)<2)).toBe(true)
    else{
      const root=a.nodes.find(n=>n.parent===null)!
      expect(root.red).toBe(false)
      function depth(q:typeof root):number{
        const children=a.nodes.filter(v=>v.parent===q.key)
        const l=children.find(n=>n.key<q.key),r=children.find(n=>n.key>q.key)
        expect(!!r?.red||!!l?.red&&q.red).toBe(false)
        const h=l?depth(l):0
        expect(h).toBe(r?depth(r):0)
        return h+Number(!q.red)
      }
      depth(root)
    }
  }
})
it('KMP 在失配时不退原文。对照朴素法，含单字符和过长模式',()=>{
  expect(borders('ABABAC')).toEqual([0,0,1,2,3,0])
  for(const naive of [0,1]){
    const p=setup('kmp',{naive}),a=matching(p)
    expect(a.at(-1)).toMatchObject({checks:naive?13:9,found:2})
    expect(a.find(s=>s.status==='shift')).toMatchObject(naive?{i:1,j:0}:{i:5,j:3})
    for(let i=0;i<120;i++){
      const q={...p,word:i*7,pattern:i*5%123,length:i%10+1,size:i%7+1},trace=matching(q),s=strings(q)
      expect(trace.at(-1)!.found).toBe(s.text.indexOf(s.pattern))
      if(!naive)expect(trace.every((f,j)=>!j||f.i>=trace[j-1]!.i)).toBe(true)
    }
  }
})
it('最坏前缀预算与取点近似界各自成立',()=>{
  expect(doubling(9).at(-1)).toMatchObject({cost:24,actual:9,credit:2})
  const a=doubling(64)
  for(const f of a.slice(1))expect(f.actual+f.credit-a[f.i-1]!.credit).toBeLessThanOrEqual(3)
  expect(cover(6,1,0).best).toEqual([0])
  for(let n=3;n<=9;n++)for(let k=0;k<3;k++)for(let j=0;j<n;j++){
    const {best,edges,pages}=cover(n,k,j),f=pages.at(-1)!
    expect(f.chosen.length).toBeLessThanOrEqual(2*best.length)
    expect(new Set(f.chosen).size).toBe(2*f.matching.length)
    expect(edges.every(e=>e.some(v=>f.chosen.includes(v)))).toBe(true)
  }
})
it('每个 DFA 转移等于所有活动位置的转移并集，接受条件和倒数位一致',()=>{
  expect(traceDfa(setup('subsets')).at(-1)!.states).toEqual([0,1,2])
  for(let d=1;d<=3;d++){
    expect(buildDfa(d)).toHaveLength(2**d)
    for(let bits=0;bits<64;bits++)for(const length of [1,2,6]){
      const a=traceDfa({bits,distance:d,length})
      expect(a.at(-1)!.accept).toBe(length>=d&&!!(bits&1<<d-1))
      for(const row of a.slice(1,-1)){
        const k=row.i
        expect(row.states).toEqual([0,...[1,2,3].filter(v=>v<=d&&v<=k&&row.word[k-v]==='1')])
      }
    }
  }
})
it('栈匹配包括空串。所有允许的泵片段都通过不了删除或加倍',()=>{
  const p=setup('nesting')
  expect(bracketInput(p)).toBe('(()())')
  expect(parseWord(p)[3]?.match).toBe(2)
  expect(parseWord({...p,length:0}).at(-1)?.accept).toBe(true)
  expect(parseWord({...p,word:2,length:2}).at(-1)?.accept).toBe(false)
  for(let depth=1;depth<=6;depth++)for(let cut=1;cut<=depth;cut++)for(const repeat of [0,1,2]){
    expect(parseWord({...p,depth,cut,repeat,proof:1}).at(-1)!.accept).toBe(repeat===1)
  }
})
