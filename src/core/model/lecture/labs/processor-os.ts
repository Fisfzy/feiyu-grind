import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import { ctl,lab,type Params,pick,stop,tex } from './lab-kit.js'
import { ints,keyInput } from './step-film.js'

// C24. 同时到达，只有切换到另一项工作才花切换时间。最后一个任务继续运行不另收费。
export function schedule(p:Params) {
  const jobs=[p.a!,p.b!,p.c!],left=[...jobs],first=[-1,-1,-1],last=[0,0,0],q=[0,1,2]
  if(p.policy===1)q.sort((a,b)=>left[a]!-left[b]!||a-b)
  let t=0,from=-1,switches=0
  const bars:{j:number;start:number;end:number;cost:number}[]=[]
  while(q.length){
    const j=q.shift()!,slots=p.policy===2?Math.min(left[j]!,p.quantum!):left[j]!
    const diff=from!==-1&&j!==from,cost=diff?p.cost!:0
    if(diff)switches++
    t+=cost
    if(first[j]===-1)first[j]=t
    bars.push({j,start:t,end:t+slots,cost})
    t+=slots
    left[j]=left[j]!-slots
    last[j]=t
    if(left[j])q.push(j)
    from=j
  }
  const mean=(a:number[])=>a.reduce((n,v)=>n+v,0)/3
  return {jobs,first,last,bars,switches,end:t,response:mean(first),turnaround:mean(last)}
}
const policy=['FCFS','SJF','RR']
export function dispatch(p:Params,t:number) {
  const a=schedule(p),i=Math.floor(t),begun=a.first.filter(v=>v<=i).length,done=a.last.filter(v=>v<=i).length
  const spent=a.bars.reduce((n,b)=>n+Math.min(b.cost,Math.max(0,i-b.start+b.cost)),0)
  return {...a,i,begun,done,spent,policy:policy[p.policy!]!}
}

// C25. C(6,3) 条读改写序列，按 A 所在位置的位掩码编号。
const masks=ints(64).filter(n=>n.toString(2).split('1').length===4)
export function race(p:Params,t:number) {
  const code=masks[p.order!-1]!
  const proposed=ints(6).map(i=>(code>>i)&1?0:1)
  const order=p.lock?ints(6).map(i=>i<3?proposed[0]!:1-proposed[0]!):proposed
  const next=[0,0],local:(number|null)[]=[null,null]
  let x=p.x!
  const actions=order.map((who,i)=>{
    const op=next[who]!
    next[who]=op+1
    if(i+1<=t){
      if(!op)local[who]=x
      else if(op===1)local[who]=local[who]!+1
      else x=local[who]!
    }
    return {op,who}
  })
  const i=Math.floor(t)
  return {x,actions,proposed,order,local,last:actions[i-1],lost:i===6?p.x!+2-x:0}
}
const raceNote=(p:Params,t:number,zh:boolean)=>{
  const a=race(p,t),v=a.last
  if(!v)return zh?'两个线程都打算把共享值加 1。':'Both threads plan to add one.'
  if(a.lost)return zh?'后写的线程用的是旧副本，覆盖了前一次写入。':'The later writer uses a stale copy and overwrites the earlier write.'
  const who=v.who?'B':'A'
  return who+(zh?[' 读进自己的副本。',' 只改副本。',' 写回共享值。']:[' reads a private copy.',' changes its own copy.',' writes back.'])[v.op]!
}

// C26. 资源分配图归约。一次满足完整请求，进程完成后交回所有占有量。
export function reduceGraph(p:Params,t=Infinity){
  const cap=[1+Number(p.extra!>0),1+Number(p.second!>0)]
  const hold=[[1,0],[0,1],...(p.extra===2?[[1,0]]:[])]
  const need=[[0,1],[1,0],[0,0]]
  const free=cap.map((v,k)=>v-hold.reduce((a,h)=>a+h[k]!,0))
  const done:number[]=[]
  const ready=()=>hold.findIndex((_,i)=>!done.includes(i)&&need[i]!.every((n,k)=>n<=free[k]!))
  while(done.length<Math.floor(t)){
    const j=ready()
    if(j<0)break
    done.push(j)
    hold[j]!.forEach((n,k)=>{free[k]=free[k]!+n})
  }
  const left=hold.length-done.length
  return {cap,hold,need,free,done,left,next:ready(),blocked:ready()<0?left:0}
}
export const operating:Collection={
  scheduling:lab({
    cue:/CPU\s*调度|进程(?:调度|管理)|(?:^|讲讲|什么是|操作系统的?|了解|解释|介绍|计算机的?|\s)进程(?:是|怎么|[？?]|$)|调度算法|短作业优先|时间片轮转|FCFS|\bSJF\b|round[- ]robin|cpu scheduling|process scheduling/i,
    title:['CPU 调度与时间片轮转','CPU scheduling and round robin'],
    why:['把时间片减半，大家第一次用上 CPU 的时间和全部做完的时间都会提前吗？','Does halving the time slice improve both first response and the last finish?'],
    controls:[pick('policy','调度','Policy',[['先到先服务','FCFS'],['短作业优先','SJF'],['轮转','Round robin']],2),
      ...[8,4,2].map((v,i)=>domain(ctl('abc'[i]!,'ABC'[i]+' 工作量','ABC'[i]+' CPU burst',1,20,v,1,'ms',true),1,300,'up to 300 one-ms slices per job')),
      domain(ctl('quantum','时间片','Time slice',1,12,2,1,'ms',true),1,1000),
      ctl('cost','切换开销','Switch cost',0,10,1,1,'ms',true)],
    duration:p=>schedule(p).end,compare:['policy',0,2],sharedEnd:true,inline:['elapsed','overhead','started'],
    fields:[['elapsed','经过','Elapsed','ms'],['overhead','切换开销','Overhead','ms'],['started','已开始','Started'],['response','平均首次响应','Mean response','ms'],['completion','平均周转','Mean turnaround','ms']],
    data:(p,t)=>{const a=dispatch(p,t);return [a.i,a.spent,a.begun,a.begun===3?a.response:'—',a.done===3?a.turnaround:'—']},
    marks:(p,end)=>{const a=schedule(p);return[stop('first','第一段结束','First run',a.bars[0]!.end),
      stop('all','都已开始','All started',Math.max(...a.first)),stop('end','全部完成','Finish',end)]},
    frame:(p,t)=>policy[p.policy!]+' · '+Math.floor(t)+' ms',
    note:['每行是一项工作。斜线处 CPU 在切换，没替任何一项干活。','One row per job. Slashes are time spent switching, with no useful work.'],
    hint:['拖时间线，或点 FCFS、SJF、RR。把开销调成 0 再比。','Drag the timeline or pick FCFS, SJF or RR. Compare again at zero switch cost.'],
    assume:['3 项工作同时到达。单 CPU，无 I/O，已知运行时间。FCFS 和 SJF 不抢占，同分按 A、B、C。只在任务改变时收费，时间是整毫秒。','Three jobs ready at 0, single CPU. Known bursts, no I/O. Nonpreemptive FCFS and SJF, ties A first. Charge only for changing jobs. Integer milliseconds.'],
    math:[tex`T=\sum_i b_i+N_{\text{switch}}c`],
    source:'OSTEP Ch 7 · Scheduling, Round Robin',
  }),
  interleave:lab({
    cue:/竞态(?:条件)?|数据竞争|互斥锁|线程(?:安全|同步|是|怎么|$)|丢失更新|race condition|lost update|\bmutex\b/i,
    title:['竞态条件与互斥锁','Race condition and mutex'],
    why:['两个线程各给 0 加 1，最后一定得到 2 吗？','Two threads increment zero once each. Must the result be 2?'],
    controls:[keyInput('x','共享初值','Initial value',0),ctl('order','交错序号','Interleaving',1,20,6,1,'',true),
      pick('lock','保护整段','Critical section',[['不加锁','No lock'],['同一把锁','Mutex']])],
    duration:6,compare:['lock',1,0],inline:['x','a','b','lost'],
    marks:()=>[stop('read','第 2 步','Step 2',2),stop('before','第 4 步','Step 4',4),stop('end','都写完','Both writes',6)],
    frame:(_,t)=>Math.floor(t)+' / 6',
    fields:[['x','共享值','Shared'],['a','A 的副本','A snapshot'],['b','B 的副本','B snapshot'],['lost','少加的次数','Increments lost']],
    data:(p,t)=>{const a=race(p,t);return [a.x,a.local[0]??'—',a.local[1]??'—',t>=6?a.lost:'—']},
    forecast:{direct:true,at:'end',label:'最终共享值',en:'Final shared value',unit:'',digits:0,
      scale:p=>({min:p.x!,max:p.x!+3,start:p.x!,step:1}),read:p=>race(p,6).x,
      explain:(p,_,zh)=>raceNote(p,6,zh)+(race(p,6).lost?'':zh?'第二个读到了前一次写回的值。':' The second read follows the first write.')},
    given:(p,zh)=>zh?`共享值从 ${p.x} 开始。每行依次读、加、写。`:`Shared value starts at ${p.x}. Each thread reads, adds and writes.`,
    hint:['点顺序里的一个位置。加锁时，先拿到锁的线程执行完整的读、加、写。','Tap a step. With a mutex the first owner finishes the whole increment before release.'],
    note:raceNote,feedback:raceNote,
    assume:['顺序一致的读、加、写抽象机。20 种合法交错，不按等概率假设。锁保护整段，按先请求者排序。不能推断含数据竞争的 C 程序行为。','Sequentially consistent abstract steps. The 20 interleavings need not be equally likely. One mutex covers all three steps. No claim about C data races.'],
    source:'OSTEP Ch 26 · Concurrency, Uncontrolled scheduling',
  }),
  deadlock:lab({
    cue:/死锁|资源分配图|\bdeadlocks?\b|resource allocation graph/i,
    title:['死锁与资源分配图','Deadlock and resource allocation graph'],
    why:['A 等 B，B 也在等 A 手里的那类资源。多一份同类资源时，这个环一定解不开吗？','A and B request each other’s resource type. With another instance, must this cycle mean deadlock?'],
    controls:[pick('extra','资源 R','Resource R',[['1 份','One'],['2 份，空 1 份','Two, one free'],['2 份，C 占 1 份','Two, C holds one']],2),
      pick('second','资源 S','Resource S',[['1 份','One'],['2 份','Two']])],
    compare:['extra',0,2],duration:p=>reduceGraph(p).done.length+1,inline:['left','r','s','order','blocked'],
    fields:[['left','未完成','Unfinished'],['r','R 空闲','Free R'],['s','S 空闲','Free S'],['order','完成顺序','Finish order'],['blocked','死锁进程数','Deadlocked']],
    data:(p,t)=>{const a=reduceGraph(p,t);return[a.left,...a.free,a.done.map(i=>'ABC'[i]).join(' → ')||'—',t>=a.done.length+1?a.blocked:'—']},
    marks:(_p,e)=>[stop('graph','看环','Cycle',0),...(e>1?[stop('release','第一次归还','First release',1)]:[]),stop('end','检查余下进程','Check remainder',e)],
    note:(p,t,zh)=>{
      const a=reduceGraph(p,t)
      if(a.next>=0)return 'ABC'[a.next]+(zh?' 可以完成，归还占用的资源。':' can finish and release its resources.')
      return a.left?(zh?'剩下的进程都在等，谁也不能先还。':'All remaining processes wait. None can release first.'):(zh?'存在一个全部完成的顺序。':'A finish order exists for every process.')
    },
    hint:['点 R 改份数。实线是分到手的，虚线是还在申请的。','Tap R to change its supply. Solid arrows allocate and dashed arrows request.'],
    assume:['每个进程的全部剩余请求都在图里。同类实例等价，资源不能强抢。满足请求即可完成并全部归还。每步消去一个能完成的进程。','All remaining requests shown. Instances interchangeable, no preemption. When satisfied, a process finishes and returns all resources. Remove one feasible process per step.'],
    source:'UIC CS 385 · Operating Systems, Deadlocks 7.2, 7.6',
  }),
}
