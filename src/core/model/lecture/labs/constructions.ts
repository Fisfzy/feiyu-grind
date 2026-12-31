import {primes} from './constructions-primes.js'
import {galois} from './constructions-roots.js'
import {rotation} from './constructions-rotation.js'
import type {Collection} from './definitions.js'
import {lab,type Params,pick,stop} from './lab-kit.js'

// 在 Set 中，积用单点探针。余积取两个单点，给定它们到二元集的两个值。
// cospan 左箭头为恒等，右箭头对调 0、1；只有 01 和 10 兼容。
const pairs=['00','01','10','11']
export function mediation(p:Params){
  const sum=p.kind===1,limit=p.kind===2,shape=p.shape!,probe=p.probe!
  const allowed=limit?['01','10']:pairs
  const points=sum?['L','R']:allowed
  const candidates=sum?[['L','R'],['LR'],['L','R','?']][shape]!:
    shape===0?points:shape===1?points.slice(0,-1):[...points,points[0]!]
  const count=(word:string)=>{
    if(!sum)return candidates.filter(v=>v===word).length
    // 穷举候选集到 {0,1} 的全部映射，逐条核对两次复合。
    const i=candidates.findIndex(s=>s.includes('L')),j=candidates.findIndex(s=>s.includes('R'))
    let n=0
    for(let f=0;f<2**candidates.length;f++)if(((f>>i)&1)===Number(word[0])&&((f>>j)&1)===Number(word[1]))n++
    return n
  }
  const counts=pairs.map(s=>allowed.includes(s)?count(s):null)
  const passed=counts.filter(n=>n===1).length
  return {sum,limit,counts,passed,allowed,word:pairs[probe]!,current:counts[probe]!,candidates,unique:passed===allowed.length}
}
export const models:Collection={
  ...galois,...rotation,...primes,
  universal:lab({
    cue:/泛性质|万有性质|余积|范畴(?:论)?.{0,5}(?:积|极限|拉回)|纤维积|拉回方块|universal propert|categorical (?:product|limit)|coproduct|pullback (?:square|in sets)/i,
    title:['积、余积与极限的泛性质','Universal property of products, coproducts and limits'],
    why:['每组要求都有办法接上，为什么还可能不是积？','If every requested pair has a way through, what can still go wrong?'],
    controls:[pick('kind','构造','Construction',[['积','Product'],['余积','Coproduct'],['拉回','Pullback']]),
      pick('shape','候选','Candidate',[['标准','Standard'],['少一个','One fewer'],['多一个','One extra']],2),
      pick('probe','指定的两路值','Requested pair',pairs.map(v=>[v,v]))],
    duration:6,compare:['shape',0,2],
    fields:[['routes','这个要求的可行箭头','Arrows for this request','',0],['passed','唯一通过数','Unique cases','',0],['all','兼容要求数','Compatible cases','',0],['ok','满足泛性质','Universal here']],
    data:(p,t,zh)=>{const a=mediation(p)
      return [t>=4?a.current??'—':'—',t>=6?a.passed:'—',a.allowed.length,t>=6?a.unique?zh?'是':'Yes':zh?'否':'No':'—']},
    inline:['routes','passed','ok'],
    marks:()=>[stop('start','给定两路值','Request',0),stop('object','摆候选点','Candidate',2),stop('check','数箭头','Mediators',4),stop('end','查兼容条件','All cases',6)],
    hint:['点一对输出。少一个点看存在性，多一个点看唯一性。切换余积看箭头反向，再试拉回的兼容条件。','Select a request. Remove or add a point. Check existence, uniqueness and the reversed direction for coproducts.'],
    note:(p,_t,zh)=>{
      const a=mediation(p)
      if(a.sum)return zh?'L 和 R 都只有一个点。两者合并时不能分送到不同值，多出自由点时可以随便给它选 0 或 1。':'Two singleton sources. A merged point cannot map to different outputs. A spare point has two free images.'
      if(a.limit&&a.current===null)return zh?'左边保持，右边翻转，最后必须相同。这一对不兼容，不计入检验。':'Left keeps its value, right flips it. This incompatible pair is outside the test.'
      return zh?'从单点出发，每个兼容的值对必须恰好落到一个候选点。两个点投到同一对，就有两条可行箭头。':'Each compatible pair from a singleton must pick exactly one point. Duplicate projections give two choices.'
    },
    assume:['Set 中 2 个二元集的积或拉回，余积用 2 个单点。逐点唯一给出任意集合上的唯一映射。余积枚举到二元集的箭头，另核对是否恰有两个带标签的点。','In Set test binary products and pullbacks pointwise. Coproduct of two singletons uses binary test outputs and checks tagged points.'],
    caption:['拉回要求左值等于翻转后的右值。横线表示不兼容，0 表示兼容却没有箭头。','For pullbacks require left = flipped right. A dash excludes a case, zero means no solution.'],
    source:'Stacks Project, Categories 4.5, 4.14–15 and 4.21 · limits and colimits in Set',
  }),
}
