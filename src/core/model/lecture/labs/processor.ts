import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import { ctl, lab, type Params,pick, stop, tex } from './lab-kit.js'
import { operating } from './processor-os.js'
import { ints } from './step-film.js'

// C21. 小型累加器机，数据与指令空间分离。只重建固定 3 条指令的状态。
export function machine(p:Params,t:number) {
  const i=Math.floor(t),addr=p.address!,n=p.inc!,codes=[64+addr,128+(n+64)%64,192+addr]
  const pc=Math.ceil(i/3),stage=(i+2)%3,ir=codes[pc-1]
  const op=ir===undefined?0:ir>>6,low=ir===undefined?0:ir&63
  const arg=op===2&&low>=32?low-64:low
  const words=['','LD','ADDI','ST']
  const reg=i<3?0:i<6?p.x!:(p.x!+n+256)%256,mem=i<9?p.x!:reg
  return {codes,pc,stage,ir,op,arg,reg,mem,addr,method:words[op]!,now:Math.max(pc-1,0)}
}
const cycleNote=(p:Params,t:number,zh:boolean)=>{
  const {pc,method,arg,stage}=machine(p,t)
  if(!pc)return zh?'从 PC 指向的第 0 条指令开始。':'Start at instruction 0, where PC points.'
  if(!stage)return zh?'取出这一字节，PC 指向下一条。':'Fetch one byte and advance PC.'
  if(stage===1)return zh?`高 2 位给出 ${method}，低 6 位读作 ${arg}。`:`The top two bits select ${method}. The lower six encode ${arg}.`
  return (zh?['','把数据读到寄存器。','加完只改寄存器。','现在才写回内存。']:['','Load data into the register.','Addition changes only the register.','Only the store updates memory.'])[pc]!
}

// C22. 五段，读寄存器在 ID，存数也在 EX 接收旁路。IF 和 ID 同时冻结。
export function pipe(p:Params) {
  const dep=!!p.dependency,forward=!!p.forward
  const code=dep?['LD R1','ADDI R1','ST R1']:['LD R1','ADDI R2','ST R3']
  const rows:{fetch:number;decode:number;exec:number;end:number;delay:number;states:string[]}[]=[]
  for(let i=0;i<3;i++){
    const prev=rows[i-1],fetch=prev?prev.decode:1,decode=prev?prev.exec:2
    // WB 先写后读。无旁路时最早在生产者 WB 的下一拍执行。
    const need=prev&&dep?prev.exec+(forward?(i===1?2:1):3):0
    const exec=Math.max(decode+1,need),end=exec+2
    const states=ints(end,1).map(c=>c<fetch?'':c===fetch?'IF':c<decode?'·':c===decode?'ID':c<exec?'!':c===exec?'EX':c===exec+1?'M':'W')
    rows.push({fetch,decode,exec,end,delay:exec-decode-1,states})
  }
  return {code,rows,end:rows[2]!.end,stalls:rows.reduce((v,r)=>v+r.delay,0)}
}
function pipeState(p:Params,t:number){
  const a=pipe(p),c=Math.floor(t)
  return {c,done:a.rows.filter(r=>r.end<=c).length,waiting:a.rows.some(r=>r.states[c-1]==='!'),
    stalls:a.rows.reduce((n,r)=>n+r.states.slice(0,c).filter(v=>v==='!').length,0)}
}

// C23. 用字寻址，每一行相邻，行尾可以有填充。未命中时整块替换。
export function scan(p:Params,t:number) {
  const side=p.side!,lines=p.lines!,block=p.block!,stride=side+p.pad!,total=side**2
  const contents=ints(lines).map(()=>-1)
  let hits=0
  const log=ints(Math.min(total,Math.floor(t))).map(i=>{
    const major=Math.floor(i/side),minor=i%side
    const row=p.order?minor:major,col=p.order?major:minor
    const addr=row*stride+col,id=Math.floor(addr/block),slot=id%lines,old=contents[slot]!,hit=old===id
    if(hit)hits++
    contents[slot]=id
    return {row,col,addr,id,slot,old,hit}
  })
  const misses=log.length-hits
  return {total,log,hits,misses,cycles:log.length+p.penalty!*misses,now:log.at(-1),contents}
}
const scanNote=(p:Params,t:number,zh:boolean)=>{
  const a=scan(p,t).now
  if(!a)return zh?'cache 起初是空的。':'The cache starts empty.'
  const {id,slot,old,hit}=a
  return zh?`块 ${id} 映到行 ${slot}，${hit?'命中':old<0?'第一次装入':'换出块 '+old}。`:
    `Block ${id} maps to line ${slot}. ${hit?'Hit':old<0?'First fill':'Replace block '+old}.`
}
export const models:Collection={
  fetchcycle:lab({
    cue:/取指|指令周期|CPU(?:执行|工作|运行|是怎么|怎么|$)|指令译码|fetch[- ,/]+decode|instruction cycle|how (?:a |the )?cpu works/i,
    title:['取指、译码、执行','Fetch, decode and execute'],
    why:['给内存里的 x 加 1，算完加法时内存里的值已经变了吗？','When adding 1 to x in memory, has memory changed as soon as the addition ends?'],
    controls:[domain(ctl('x','数据初值','Initial byte',0,16,5,1,'',true),0,255,'unsigned byte'),
      ctl('address','数据地址','Data address',0,63,8,1,'',true),ctl('inc','加数','Immediate',-32,31,1,1,'',true)],
    compare:['x',255,5],duration:9,inline:['mem','reg','pc','ir'],
    fields:[['mem','内存里的值','Memory byte'],['reg','累加器 R1','Register R1'],['pc','下一条 PC','Next PC'],['ir','指令寄存器','Instruction byte']],
    data:(p,t)=>{const a=machine(p,t);return [a.mem,a.reg,a.pc,a.ir??'—']},
    marks:()=>[stop('fetch','取指','Fetch',1),stop('decode','译码','Decode',2),stop('load','读入','Load',3),stop('add','加完','Add',6),stop('store','写回','Store',9)],
    hint:['点指令跳到它执行完的那一步，盯住内存和 R1。','Select an instruction to finish it. Compare memory with R1.'],
    note:cycleNote,feedback:cycleNote,
    assume:['8 位教学 CPU。固定的 3 个指令字节，前 2 位是操作码，后 6 位是数据地址或有符号加数。数据加法按 256 回绕。一步表示一个阶段。','Teaching CPU. Three fixed instruction bytes with 2 opcode bits and 6 address or signed immediate bits. Data wrap modulo 256. One step per phase.'],
    source:'MIT Computation Structures L13 · Building the Beta. Custom 8-bit encoding',
  }),
  pipeline:lab({
    cue:/指令流水|流水线(?:与冒险|技术|的?冒险|是|怎么|$)|数据冒险|CPU\s*流水线|instruction pipelin|cpu pipelin|pipeline hazards?|load.use hazard/i,
    title:['指令流水线与数据冒险','Instruction pipeline hazards'],
    why:['5 级流水线刚开始工作，第一条指令第几拍才走完？','In an empty five-stage pipeline, when does the first instruction leave?'],
    controls:[pick('dependency','指令关系','Dependency',[['相互独立','Independent'],['后面要用前面的值','Read prior result']],1),
      pick('forward','数据旁路','Forwarding',[['等写回','Wait for WB'],['有旁路','Bypass']],1)],
    compare:['forward',0,1],duration:p=>pipe(p).end,inline:['done','cycle','stalls'],
    fields:[['done','走完的指令','Finished'],['cycle','时钟周期数','Cycles'],['stalls','累计停顿','Stall cycles']],
    data:(p,t)=>{const a=pipeState(p,t);return [a.done,a.c,a.stalls]},
    marks:(_p,e)=>[stop('decode','读寄存器','Read',3),stop('wait','检查依赖','Check',4),stop('first','首条完成','First out',5),stop('end','排空','Drained',e)],
    frame:(_,t,zh)=>(zh?'周期 ':'Cycle ')+Math.floor(t),
    hint:['点一列停在那一拍。关掉旁路，看下一条在哪儿等。','Pick a cycle. Disable forwarding and find where the consumer waits.'],
    note:(p,t,zh)=>pipeState(p,t).waiting?(zh?'ID 等数据，前面的取指也暂停。':'ID waits for data and fetch freezes.'):(zh?'对齐同一列，看看有几条指令同时工作。':'Read down one column to see overlapping work.'),
    assume:['顺序单发射，取指、译码、执行、访存、写回各 1 拍。先写后读寄存器。旁路送到 EX，含存数。无分支，访存不缺失。ST 占最后一拍但不写寄存器。','In order, single issue. IF, ID, EX, MEM and WB each take one cycle. Write before read. Forward into EX including store data. No branches or misses. Store occupies WB without a register write.'],
    source:'MIT Computation Structures L15 · Pipelining the Beta',
  }),
  cache:lab({
    cue:/缓存命中|高速缓存|直接映射|(?:空间|时间)局部性|局部性原理|按行.{0,5}按列|\bcache\b|cache命中|cache映射|cache局部性|row.major order/i,
    title:['cache 命中与空间局部性','Direct-mapped cache locality'],
    why:['同一个矩阵，按列读和按行读，访问次数一样，缺失次数也一样吗？','Do row and column scans with equal access counts miss equally often?'],
    controls:[ctl('side','矩阵边长','Side',2,16,4,1,'',true),pick('order','扫描','Scan',[['按行','Rows'],['按列','Columns']]),
      ctl('block','每块字数','Words per block',1,16,4,1,'',true),ctl('lines','cache 行数','Cache lines',1,16,2,1,'',true),
      ctl('pad','行尾填充','Padding per row',0,32,0,1,'',true),domain(ctl('penalty','缺失额外周期','Extra miss cycles',0,30,10,1,'',true),0,1e6)],
    compare:['order',1,0],duration:p=>p.side!**2,inline:['miss','hit','cost','addr'],
    fields:[['miss','缺失次数','Misses'],['hit','命中次数','Hits'],['cost','累计周期','Elapsed cycles'],['addr','当前字地址','Word address']],
    data:(p,t)=>{const a=scan(p,t);return[a.misses,a.hits,a.cycles,a.now?.addr??'—']},
    marks:(p,e)=>[stop('first','第一次读','First',1),stop('stripe','扫完一行或列','First strip',p.side!),stop('next','换行或列','Next strip',p.side!+1),stop('end','读完','Done',e)],
    hint:['点矩阵里任一格，看这一读把哪个块挤出了 cache。','Pick a matrix cell to inspect the block it evicts.'],
    note:scanNote,feedback:scanNote,
    assume:['行主序，从字地址 0 开始。直接映射，空 cache，整块取回。每次读 1 周期，缺失另加指定周期。无预取和重叠。','Row-major from word address 0. Cold, direct-mapped, whole block fill. One cycle per read plus extra miss cost. No prefetch or overlap.'],
    math:[tex`b=\lfloor a/B\rfloor,\quad i=b\bmod L`],
    source:'MIT Computation Structures L14 · Memory hierarchy',
  }),
  ...operating,
}
