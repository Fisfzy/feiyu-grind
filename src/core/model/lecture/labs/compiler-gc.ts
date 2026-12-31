import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

export const links=[[0,1],[1,2],[2,1],[2,3],[3,0],[0,3],[1,3]] as const
type Heap=Page&{roots:number[];live:number[];marked:number[];dead:number[];counts:number[];current:number;title:Text}
export function collect(p:Params){
  const roots=ints(4).filter(i=>p.roots!>>i&1),arcs=links.filter((_,i)=>p.edges!>>i&1)
  const next=(n:number)=>arcs.filter(e=>e[0]===n).map(e=>e[1])
  const marked:number[]=[],dead:number[]=[],steps:Heap[]=[]
  function counts(){return ints(4).map(i=>Number(roots.includes(i))+arcs.filter(([a,b])=>!dead.includes(a)&&b===i).length)}
  function snap(current:number,title:Text,line:Text,mark?:Page['mark']){
    steps.push({current,marked:marked.slice(),dead:dead.slice(),counts:counts(),roots,live:ints(4).filter(i=>!dead.includes(i)),line,title,...(mark?{mark}:{})})
  }
  snap(-1,['根引用','Root links'],['从根开始。没有从根过来的路径，程序就拿不到那个对象。','Start at the roots. Objects outside their reach cannot be used.'])
  if(!p.rc){
    const q=roots.slice()
    for(const n of q){
      if(marked.includes(n))continue
      marked.push(n);q.push(...next(n))
      snap(n,['标记','Mark'],[`沿指针走到 ${'ABCD'[n]}，把它标出来。`,`Reach ${'ABCD'[n]} and mark it.`])
    }
    snap(-1,['标记结束','Marks ready'],[`标出了 ${marked.length} 个能从根走到的对象。`,`Found ${marked.length} reachable objects.`],['marked','检查可达','Reachable'])
    for(const n of ints(4))if(!marked.includes(n)){
      dead.push(n);snap(n,['清除','Sweep'],[`${'ABCD'[n]} 没有标记，清掉它。`,`Sweep unmarked ${'ABCD'[n]}.`])
    }
  }else{
    for(;;){
      const k=counts().findIndex((n,i)=>n===0&&!dead.includes(i))
      if(k<0)break
      dead.push(k)
      snap(k,['计数归零','Zero count'],[`${'ABCD'[k]} 没有入边，释放它，再减去它指向的引用。`,`Free ${'ABCD'[k]} and drop its outgoing references.`])
    }
  }
  const reachable=new Set(roots)
  for(const n of reachable)for(const v of next(n))reachable.add(v)
  const lost=4-dead.length-reachable.size
  snap(-1,['核对剩余','Check survivors'],lost?[`还有 ${lost} 个从根走不到的对象。环内互相引用，环还可能拖住环外的对象。`,
    `${lost} unreachable objects remain. A cycle can also retain its descendants.`]:['剩下的对象都能从根走到。','Every surviving object is reachable.'],completion('回收结束','Finish'))
  return steps
}
export const garbageFilm=film(collect)
export const memory:Collection={
  garbage:lab({
    title:['垃圾回收 · 标记清除与引用计数','Garbage collection · mark and sweep vs reference counting'],
    cue:/垃圾回收|标记[- ]?清除|引用计数|循环引用|garbage collect(?:ion|or)|reference counting|mark[- ]and[- ]sweep/i,
    why:['最后一条根引用断了，两个互相指着的对象，计数会变成 0 吗？','When the last root goes away, will two objects pointing at each other reach count zero?'],
    controls:[pick('rc','回收方法','Collection',[['标记清除','Mark and sweep'],['引用计数','Reference count']],1),
      ctl('roots','根指针掩码','Root mask',0,15,0,1,'',true),ctl('edges','引用掩码','Link mask',0,127,15,1,'',true)],
    compare:['rc',0,1],...garbageFilm.clock,inline:['remain','counts'],
    fields:[['remain','还剩对象数','Remaining'],['counts','入边数','References'],['marked','已标记','Marked'],['removed','已清除','Freed']],
    data:(p,t)=>{const a=garbageFilm.at(p,t).now,letters=(v:number[])=>v.map(j=>'ABCD'[j]).join(' ')||'∅'
      return [a.live.length,a.counts.map((n,i)=>a.dead.includes(i)?'×':n).join(' '),letters(a.marked),letters(a.dead)]},
    hint:['点根节点一行，接上或撤掉引用。再断开 C 指向 B 的边，看看 D 会怎样。','Toggle a root. Then break C → B. What happens to D?'],
    assume:['4 个对象，顺序为 A 到 D。边掩码从低位为 AB、BC、CB、CD、DA、AD、BD。只有强引用，回收时暂停写入。引用计数不含额外的环检测。','A to D. Edge mask from low bit: AB BC CB CD DA AD BD. Strong references only, no mutation during collection, no cycle detector in reference counting.'],
    source:'CMU 15-411 lecture 22, garbage collection. Cornell CS312 lecture 23.',
  }),
}
