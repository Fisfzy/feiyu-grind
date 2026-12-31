import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

// Four-entry classroom ROB. The arithmetic instruction and predicted path
// have no dependency on the slow load. Only the branch waits for that load.
export function reorderPlan(p:Params){
  const load=p.cycles!,taken=!!p.taken,guess=!!p.predict,ordered=!!p.ordered
  const second=ordered?load+1:2,branch=Math.max(3,load+1,ordered?second+1:0)
  const predicted=ordered?branch+1:4,wrong=guess!==taken&&!ordered
  const resolve=branch
  const valid=ordered?predicted:wrong?resolve+2:predicted
  const ready=[load,second,branch,valid],retire:number[]=[]
  for(const at of ready)retire.push(Math.max(at+1,(retire.at(-1)??0)+1))
  return {ready,retire,resolve,wrong,branch,predicted,valid,taken,guess,ordered,end:retire[3]!}
}
function reorderTrace(p:Params){
  const v=reorderPlan(p)
  return ints(v.end+1).map(c=>{
    const squash=v.wrong&&c===v.resolve,output=c>=v.end?(v.taken?7:3):null
    const spec=!v.ordered&&c>=v.predicted&&c<v.branch
    const done=v.ready.map((r,i)=>c>=r||i===3&&spec)
    const committed=v.retire.filter(t=>t<=c).length
    const mark:Page['mark']=c===v.end?completion('全部提交','Retired'):c===v.branch?['branch','分支判明','Resolve branch']:
      c===v.ready[1]?['short','加法完成','Add done']:c===v.predicted&&spec?['spec','预测路径','Prediction']:undefined
    const line:Text=output?[`按照程序的次序提交。最后写出的值是 ${output}。`,`Retire in program order. The final value is ${output}.`]:
      squash?['方向猜错，丢弃错误路径上的结果。它没有写进最终寄存器。','Wrong path. Discard its result before architectural commit.']:
      spec?['先算预测路径，分支还没判明，结果只能暂存。','The path is speculative. Its result must wait for branch resolution.']:
      done[1]&&!done[0]?['第 2 条先做完，却不能越过第 1 条提交。','The second instruction finishes first but cannot retire ahead of the load.']:
      ['看表里的完成和提交，后者必须等前面的都提交。','Compare completion with retirement. Older instructions must retire first.']
    return {c,v,squash,committed,spec,done,output,line,...(mark?{mark}:{})}
  })
}
export const reorderFilm=film(reorderTrace)

type State='M'|'E'|'S'|'I'
type CachePage=Page&{op:string;pages:State[][];memory:number[][];owner:number;lineKey:number;invalid:number;data:number[];bus:string}
export function coherence(p:Params){
  const split=!!p.split,cores:State[][]=[['I','I'],['I','I']],data=[0,0],memory=[[0,0],[0,0]],events:CachePage[]=[]
  let invalid=0
  function log(owner:number,lineKey:number,op:string,bus:string,line:Text,mark?:Page['mark']){
    events.push({owner,lineKey,op,bus,invalid,pages:cores.map(q=>q.slice()),memory:memory.map(v=>v.slice()),data:data.slice(),line,...(mark?{mark}:{})})
  }
  log(-1,-1,'—','—',['两核一开始都没有缓存。','Both caches start empty.'])
  for(let i=0;i<2+2*p.rounds!;i++){
    const cpu=i%2,key=split?cpu:0,write=i>=2,me=cores[cpu]!,other=cores[1-cpu]!
    const s=me[key],o=other[key],has=o!=='I',op='CPU '+cpu+'  '+(write?'W':'R')+' '+(cpu?'y':'x')
    let bus='—'
    if(s==='I'&&o==='M')memory[key]=split?[cpu===0?data[0]!:0,cpu?data[1]!:0]:data.slice()
    if(write){
      if(s==='I')bus='BusRdX'
      else if(s==='S')bus='BusUpgr'
      if(has)invalid++
      me[key]='M';other[key]='I'
      data[cpu]=data[cpu]!+1
    }else if(s==='I'){
      bus='BusRd'
      me[key]=has?'S':'E'
      if(has)other[key]='S'
    }
    const line:Text=write?has?['要独占整条缓存行，另一个核的副本失效，即使它只动另一个变量。','A write needs the entire line. The other core loses its copy even for a different variable.']:
      ['该核独占这条行，写入不需要让别的副本失效。','Exclusive line. Writing needs no invalidation.']:
      has?['两个核读到了同一行，都变成共享 S。','Both cores read the same line. Each holds a shared copy.']:
      ['没有别的副本，当前核独占这条干净的行 E。','No other copy. The clean line is exclusive.']
    log(cpu,key,op,bus,line,i===1?['read','两核读完','Both read']:i===2?['write','第一次写','First write']:
      i===1+2*p.rounds!?completion('交替写完','Done'):undefined)
  }
  return events
}
export const mesiFilm=film(coherence)

// Amdahl applies to time, not to the fraction of lines of code. A separate
// eight-lane illustration computes issue slots for two distinct branch bodies.
export function parallel(p:Params,t:number){
  const n=p.cores!,s=p.serial!/100,total=p.seconds!,a=total*s,b=total*(1-s)/n,span=a+b,now=t*span/4
  const mask=ints(8).map(i=>!!(p.mask!>>i&1)),taken=mask.filter(Boolean).length
  const paths=Number(taken>0)+Number(taken<8),f=!b?1:Math.max(0,Math.min(1,(now-a)/b))
  const on=now>=a&&b>0&&(taken===8||paths===2&&f<.5)
  return {n,a,b,span,now,speed:total/span,max:s?1/s:Infinity,mask,taken,paths,on,f,util:100/paths}
}
export const cpus:Collection={
  reorder:lab({
    title:['分支预测与乱序执行','Branch prediction and out-of-order execution'],
    cue:/乱序(?:和|与)预测|分支预测|乱序执行|顺序提交|重排序缓冲|branch prediction|out[- ]of[- ]order execution|reorder buffer/i,
    why:['后面的加法先算完，能越过前面的慢指令，先把结果交出去吗？','A later add finishes first. Can it retire before the older load?'],
    controls:[pick('predict','预测走哪边','Predict',[['走 B','B'],['走 A','A']],1),pick('taken','实际走哪边','Actual',[['走 B','B'],['走 A','A']]),
      ctl('cycles','读取用时','Load latency',4,18,6,1,'',true),pick('ordered','执行方式','Execution',[['乱序','Out of order'],['顺序且不预测','In order, no speculation']])],
    compare:p=>p.ordered?{...p,ordered:0}:{...p,predict:1-p.predict!},...reorderFilm.clock,inline:['cycle','done','retired','value'],
    fields:[['cycle','周期','Cycle'],['done','已完成未作废','Ready'],['retired','提交数','Retired'],['value','最后输出','Final value']],
    data:(p,t)=>{const a=reorderFilm.at(p,t).now;return [a.c,a.done.filter(Boolean).length,a.committed,a.output??'—']},
    hint:['换预测方向，停在分支判明的周期。比较第 4 条的临时结果和提交结果。','Switch predictions. At branch resolution, compare the provisional and committed fourth result.'],
    assume:['简化 4 项重排序缓冲区（ROB）。读取至少 4 周期，分支依赖它。独立加法第 2 周期完成，预测路径第 4 周期完成。判错再用 2 周期。每周期按序提交 1 条，至少在完成下一拍。','Teaching ROB. Load takes at least four cycles. Branch waits for it. Speculative add and path finish at cycles 2 and 4. Redirect costs two cycles. Retire one per cycle in order after completion.'],
    source:'MIT 6.823 L09, speculative and out-of-order execution. Latencies for illustration.',
  }),
  mesi:lab({
    title:['MESI 与伪共享','MESI and false sharing'],
    cue:/MESI|缓存一致性|缓存行争用|伪共享|假共享|false sharing|cache coheren(?:ce|cy)/i,
    why:['两个核各改自己的数，为什么仍然能把对方的缓存挤掉？','How can two cores invalidate each other while updating different counters?'],
    controls:[pick('split','x 和 y 的位置','Placement',[['同一行','Same line'],['不同的行','Separate lines']]),ctl('rounds','各写几次','Writes each',1,12,2,1,'',true)],
    compare:['split',0,1],...mesiFilm.clock,
    fields:[['lost','失效副本数','Invalidations'],['x','x','x'],['y','y','y'],['bus','总线事务','Bus action']],
    data:(p,t)=>{const a=mesiFilm.at(p,t).now;return [a.invalid,...a.data,a.bus]},
    inline:['lost','x','y','bus'],
    hint:['分开 x 和 y，再看两个核的 M、E、S、I 和失效次数。','Separate x and y. Watch M, E, S, I and count invalidations.'],
    assume:['两个私有写回 cache，先各读后交替加 1，不逐出。M 已修改，E 独占，S 共享，I 失效。失效计数只算有效副本变为 I。','Two private write-back caches. Read once each, then alternate increments. No eviction. Modified, exclusive, shared, invalid. Count valid copies invalidated.'],
    source:'Cornell CS3410 cache coherence. UT Austin CS377P MESI.',
  }),
  speedup:lab({
    title:['Amdahl 定律与 SIMD 分支','Amdahl’s law and SIMD divergence'],
    cue:/阿姆达尔定律|阿姆达定律|并行加速比|SIMD|SIMT|GPU.{0,6}(?:分支|并行)|Amdahl|warp divergence|parallel speedup/i,
    why:['100 个核跑一项工作，哪一段仍然只能用 1 个核？','With 100 cores, which part of a fixed job must still run serially?'],
    controls:[domain(ctl('cores','核数','Cores',1,128,100,1,'',true),1,1e9,'positive integer workers'),
      ctl('serial','串行时间占比','Serial time',0,100,10,1,'%'),domain(ctl('seconds','单核总时长','One-core time',1,200,100,1,'s'),1e-6,1e9,'positive duration'),
      ctl('mask','8 道分支掩码','8-lane mask',0,255,15,1,'',true)],
    compare:['cores',1,100],duration:4,inline:['speed','total','serial','parallel','use'],
    fields:[['speed','理想加速比','Ideal speedup'],['total','总时长','Time','s'],['serial','串行','Serial','s'],['parallel','并行','Parallel','s'],['use','示例有效道占比','Example lane utilization','%']],
    data:(p,t)=>{const a=parallel(p,t);return [a.speed,a.span,a.a,a.b,a.util]},
    marks:p=>{const a=parallel(p,0);return [{key:'start',zh:'开始',en:'Start',t:0},{key:'divide',zh:'开始并行',en:'Parallel entry',t:4*(a.a/a.span)},{key:'end',zh:'收工',en:'Done',t:4}]},
    frame:(p,t)=>Number(parallel(p,t).now.toPrecision(5))+' s',
    hint:['拖串行分界。再点下方各道切换分支，比较全走同一路和分两路。','Drag the serial boundary. Flip lanes below. Compare uniform and divergent branches.'],
    note:['上面按理想均分算时间。下方单独看同时发射的 8 道，分两路要各执行一轮。','The upper timing assumes perfect balance. Separately, eight lanes following two branches need two masked issues.'],
    assume:['固定工作量，无通信开销。下图是独立的 8 道锁步模型，两路各 1 条等长指令，不模拟具体 GPU。下图利用率不乘入上图。','Fixed work without overhead. Separate eight-lane lockstep example with two equal instructions, not a specific GPU. Utilization does not enter the upper ideal timing.'],
    math:[tex`S_N=\frac{1}{s+(1-s)/N}`],
    source:'Cornell Virtual Workshop, Amdahl’s Law. NVIDIA CUDA programming model, SIMT.',
  }),
}
