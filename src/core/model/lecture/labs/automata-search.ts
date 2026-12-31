import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

export const letters=(n:number,k:number)=>ints(k).map(i=>'ABC'[Math.floor(n/3**i)%3]!).join('')
const code=(s:string)=>[...s].reduce((v,c,i)=>v+'ABC'.indexOf(c)*3**i,0)
export function borders(s:string){
  const b=[0]
  for(let i=1;i<s.length;i++){
    let j=b[i-1]!
    while(j&&s[i]!==s[j])j=b[j-1]!
    b.push(j+Number(s[i]===s[j]))
  }
  return b
}
type Frame=Page&{i:number;j:number;checks:number;status:'scan'|'miss'|'shift'|'end';found:number}
export function strings(p:Params){
  const text=letters(p.word!,p.length!),pattern=letters(p.pattern!,p.size!)
  return {text,pattern,pi:borders(pattern)}
}
export function matching(p:Params){
  const {pattern:P,text:T,pi}=strings(p),steps:Frame[]=[]
  let i=0,j=0,checks=0,first=true
  function snap(status:Frame['status'],line:Text,mark?:Page['mark']){
    steps.push({i,j,checks,status,found:j===P.length?i-j:-1,line,...(mark?{mark}:{})})
  }
  snap('scan',['上排是原文，下排是要找的串。从最左边对齐。','Align the pattern under the start of the text.'])
  while(i<T.length && j<P.length){
    checks++
    if(T[i]===P[j]){
      i++;j++
      snap('scan',[`末尾的 ${T.slice(i-j,i)} 对上了。`,`The trailing ${T.slice(i-j,i)} matches.`])
    }else if(j){
      snap('miss',[`${T[i]} 和 ${P[j]} 不同。已经对上的 ${j} 个里，末尾有多少可以接着用？`,
        `${T[i]} and ${P[j]} differ. How much of the matched suffix can we reuse?`],first?['miss','失配','Mismatch']:undefined)
      if(p.naive){i=i-j+1;j=0}
      else j=pi[j-1]!
      snap('shift',p.naive?['朴素法把起点向右挪 1 格，从头核对。','Naive search shifts the start by one and compares from scratch.']:
        [`原文指针停在下标 ${i}。${j?'保留末尾 '+P.slice(0,j)+'，它也是模式串的前缀。':'没有能复用的前缀。'}`,
          `Keep text index ${i}. ${j?'Reuse '+P.slice(0,j)+' as a prefix.':'No usable prefix.'}`],
        first?['shift','重新对齐','Realign']:undefined)
      first=false
    }else{
      i++
      snap('scan',['第 1 个字符就不同，去下一个起点。','The first character differs. Move to the next start.'])
    }
  }
  snap('end',j===P.length?[`找到了。第 1 个匹配从下标 ${i-j} 开始。`,`First match starts at index ${i-j}.`]:
    ['原文读完也没有完整匹配。','End of text without a full match.'],completion('查完','Finish'))
  return steps
}
export const kmpFilm=film(matching)

export function doubling(n:number){
  let capacity=1,cost=0
  return ints(n+1).map(i=>{
    const copy=i>capacity?capacity:0
    if(copy)capacity*=2
    const actual=Number(i>0)+copy
    cost+=actual
    return {capacity,i,actual,cost,copy,credit:i?2*i-capacity:0}
  })
}
export type Edge=[number,number]
export function cover(n:number,graph:number,start:number){
  const edges:Edge[]=ints(n-1).map(i=>[graph===1?0:i,i+1])
  if(graph===2)edges.push([n-1,0])
  const best=ints(2**n).filter(d=>edges.every(([u,v])=>d&(1<<u|1<<v))).map(d=>ints(n).filter(i=>d>>i&1))
    .reduce((a,b)=>a.length<=b.length?a:b)
  const chosen:number[]=[],matching:Edge[]=[]
  const ordered=edges.slice(start%edges.length).concat(edges.slice(0,start%edges.length))
  const pages=[{chosen:chosen.slice(),matching:matching.slice(),left:edges.slice()}]
  for(const e of ordered){
    if(e.some(k=>chosen.includes(k)))continue
    matching.push(e);chosen.push(...e)
    pages.push({chosen:chosen.slice(),matching:matching.slice(),left:edges.filter(a=>!a.some(k=>chosen.includes(k)))})
  }
  return {pages,best,edges}
}
export const graphOf=(p:Params)=>cover(p.vertices!,p.shape!,p.first!)
type Ledger=Page&{i:number;work:number;total:number;balance:number;limit:number}
export function accounting(p:Params):Ledger[]{
  if(!p.method)return doubling(p.count!).map(({i,actual,credit,copy,cost},j)=>({
    i,work:actual,total:cost,limit:3*i,balance:credit,line:(i===0?['从空表开始。给每次追加预留 3 次写入。','Start empty. Budget three writes per append.']:
      [`这次写 ${actual} 次，含搬移 ${copy} 次。前 ${i} 次合起来最多写 ${3*i} 次。`,`This step uses ${actual} writes including ${copy} copies. Prefix budget: ${3*i} writes.`]),
    ...(j===p.count?{mark:completion('核对总账','Check total')}:j===p.count!-1&&j?{mark:['penultimate','追加前','Before last'] as [string,string,string]}:{})
  }))
  const {pages,best}=graphOf(p)
  return pages.map(({chosen,matching,left},i)=>({
    i,work:chosen.length,total:best.length,limit:2*best.length,balance:matching.length,line:(left.length?
      ['选一条还没盖住的边，把两端都取走。','Pick one uncovered edge and take both endpoints.']:
      [`选过的 ${i} 条边没有公共端点。任何覆盖至少取 ${i} 个点，这个做法取 ${2*i} 个。`,
        `The ${i} selected edges share no endpoints. Every cover needs at least ${i} vertices. We take ${2*i}.`]),
    ...(!left.length?{mark:completion('看界限','Bound')}:{})
  }))
}
export const costFilm=film(accounting)
export const searches:Collection={
  kmp:lab({
    title:['KMP 字符串匹配','KMP string matching'],
    cue:/\bKMP\b|字符串匹配|前缀函数|失配表|Knuth[-– ]Morris[-– ]Pratt|string matching|prefix function/i,
    why:['第 6 个字符没对上，前面 5 个全得重比一遍吗？','When character 6 differs, must the first five comparisons be repeated?'],
    controls:[pick('naive','查找方式','Search',[['KMP','KMP'],['朴素','Naive']]),ctl('word','原文编码','Text code',0,3**10-1,code('ABABABAC'),1,'',true),
      ctl('length','原文长度','Text length',1,10,8,1,'',true),ctl('pattern','模式编码','Pattern code',0,3**7-1,code('ABABAC'),1,'',true),ctl('size','模式长度','Pattern length',1,7,6,1,'',true)],
    compare:['naive',0,1],...kmpFilm.clock,
    fields:[['text','原文指针','Text cursor'],['prefix','匹配长度','Matched'],['checks','字符比较次数','Comparisons'],['first','起点','First match']],
    data:(p,t)=>{const a=kmpFilm.at(p,t).now;return [a.i,a.j,a.checks,a.status==='end'?a.found:'…']},
    inline:['text','prefix','checks','first'],
    hint:['点字符在 A、B、C 间轮换。回到失配处，对照两种算法的原文指针。','Tap characters to cycle A, B, C. Compare text positions at a mismatch.'],
    assume:['下标从 0 开始。编码从左到右是三进制的低位到高位。π 表是真前缀兼后缀的最大长度。比较次数只数查找，不计制表。未找到返回 −1。','Zero-based. Ternary codes, least significant first. π gives longest proper prefix matching a suffix. Count search comparisons only. Missing = −1.'],
    source:'Brown CSCI 1810, KMP lecture. Cornell CS312, string search.',
  }),
  amortized:lab({
    title:['均摊分析与近似算法','Amortized analysis and approximation algorithms'],
    cue:/均摊分析|摊还分析|均摊代价|摊销分析|近似算法|顶点覆盖|amorti[sz]ed (?:analysis|cost)|vertex cover|approximation algorithms?/i,
    why:['最贵的一步超过 3 次写入，怎么还能保证均摊不超过 3 次？','How can amortized writes stay below three if a single append costs more?'],
    controls:[pick('method','核对什么','Guarantee',[['均摊代价','Amortized'],['覆盖近似','Vertex cover']]),
      ctl('count','追加次数','Appends',1,64,9,1,'',true),ctl('vertices','顶点数','Vertices',3,9,6,1,'',true),
      pick('shape','图结构','Graph',[['链','Path'],['星形','Star'],['环','Cycle']],1),ctl('first','边的起点序号','First edge offset',0,8,0,1,'',true)],
    compare:p=>p.method?{...p,shape:p.shape===1?0:1}:{...p,count:p.count===8?9:8},...costFilm.clock,inline:['work','total','limit','witness'],
    fields:[['work','本次写入或取点数','Writes or selected vertices'],['total','累计写入或最少点数','Total writes or optimum'],['limit','总预算或 2 倍最优','Budget or twice optimum'],['witness','势能或独立边数','Potential or matching size']],
    data:(p,t)=>{const a=costFilm.at(p,t).now;return [a.work,a.total,a.limit,a.balance]},
    hint:['点柱子查任一步的总账。切到覆盖，点边换起点，看哪几条边没有公共端点。','Pick any prefix. For vertex cover, tap an edge to start there. Check for shared endpoints.'],
    assume:['倍增表从容量 1 开始，势能为空时取 0。逐步最坏保证不需要概率分布。另一个例子对无权图从指定边循环取极大匹配，枚举最小覆盖作核对，保证的是解的大小。','Double from capacity 1. Empty potential 0. No distribution. Separate example: unweighted cover by maximal matching from a cyclic edge order. Check solution size against brute force.'],
    math:[tex`\Phi=\max(0,2n-C),\quad c+\Delta\Phi\le 3`,tex`|M|\le\mathrm{OPT}\le 2|M|`],
    source:'Cornell CS3110, amortized analysis. CMU 15-451 approximation algorithms, vertex cover.',
  }),
}
