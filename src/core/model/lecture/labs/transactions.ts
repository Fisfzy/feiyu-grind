import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,type Page} from './step-film.js'
import {network} from './transactions-network.js'

// Course → room. SC joins CR without loss. SC joins SR on student instead
// only when the data happens to reconstruct, not by that dependency.
export function decompose(p:Params){
  const room=p.same?'1':'2',data=[['甲','A','1'],['甲','B',room],['乙','B',room]]
  if(!p.both)data.splice(1,1)
  const common=p.byStudent?0:1
  const left=data.map(row=>row.slice(0,2)),right=[...new Set(data.map(row=>row[common]!+row[2]!))].map(s=>[...s])
  const joined=left.flatMap((x,i)=>right.flatMap(([y,z],j)=>{
    if(x[common]!==y)return []
    const result=[...x,z!],extra=!data.some(r=>r.join()===result.join())
    return [{i,j,result,extra}]
  }))
  return {data,left,right,joined,common,extra:joined.filter(r=>r.extra).length}
}
function decomposition(p:Params){
  const a=decompose(p)
  function row(i:number,line:Text,mark?:Page['mark']){return {i,line,...(mark?{mark}:{})}}
  return [
    row(-2,['每门课固定一间教室。每行记录一个人选的课和教室。','A course has a fixed room. Each row records one student, course and room.']),
    row(-1,p.byStudent?['保留谁上什么课、谁去哪些教室，丢掉了课程和教室的配对。','Keep student-course and student-room. The course-room pairing can be lost.']:
      ['保留选课表，再把每门课对应的教室单独存一次。','Keep enrollments. Store each course and its room once.'],['split','拆开','Split']),
    ...a.joined.map((r,i)=>row(i,r.extra?['公共列相等就能拼出这一行。回看原表，找不到它。','The shared column agrees, yet the original relation lacks this row.']:
      ['这一行在原表里能找到。','This row also appears in the original.'],i===a.joined.findIndex(x=>x.extra)?['extra','首个多余行','First extra']:undefined)),
    row(a.joined.length,a.extra?[`重新连接多出 ${a.extra} 行。这种拆法不保证还原。`,`Rejoining creates ${a.extra} extra rows. This decomposition is lossy.`]:
      p.byStudent?['这组数据恰好没多行。让同一人选两门不同教室的课再试。','This instance happens to agree. Try one student in courses with different rooms.']:
      ['共同列是课程，它决定教室，所以每条选课恰好找回自己的教室。','Course determines room. Each enrollment rejoins exactly its own room.'],completion('核对原表','Compare')),
  ]
}
export const decompFilm=film(decomposition)

// A and C are unique by key. B contributes f rows per key. A and C contain
// the first a and c keys respectively; no correlation assumption is needed.
export function nestedCost(p:Params){
  const n=p.groups!,f=p.fanout!,r=Math.min(n,p.a!),s=n*f,t=Math.min(n,p.c!),out=Math.min(r,t)*f
  const head=p.right?t:r,tail=p.right?r:t,inter=head*f,first=head*s,next=inter*tail
  return {r,s,t,out,head,tail,inter,first,next,cost:first+next,side:p.right?'C':'A',last:p.right?'A':'C'}
}
function planTrace(p:Params){
  const a=nestedCost(p),v=p.right?'B ⋈ C':'A ⋈ B'
  function step(i:number,line:Text,mark?:Page['mark']){return {i,line,...(mark?{mark}:{})}}
  return [
    step(0,['3 张表按同一个键做内连接。先看筛选后的行数。','Three inner join inputs share a key. Start with their filtered counts.']),
    step(1,[`先算 ${v}，逐对比 ${a.head} × ${a.s} = ${a.first} 次，保留 ${a.inter} 行。`,`Join ${v} first: ${a.head} × ${a.s} = ${a.first} checks give ${a.inter} rows.`],['first','第一轮连接','Intermediate']),
    step(2,[`把中间结果和 ${a.last} 逐对比，再查 ${a.inter} × ${a.tail} = ${a.next} 次。`,`Compare the intermediate result with ${a.last}: another ${a.inter} × ${a.tail} = ${a.next} checks.`]),
    step(3,[`结果 ${a.out} 行，共比较 ${a.cost} 次。换连接顺序看什么没变。`,`Return ${a.out} rows after ${a.cost} checks. Switch the order and compare.`],completion('结果','Result')),
  ]
}
export const joinFilm=film(planTrace)
type LogState=Page&{i:number;disk:number;ram:number|null;lsn:number;log:number;ack:boolean;redo:boolean;phase:Text}
export function recovery(p:Params){
  const cut=p.cut!,before=p.base!,after=before+p.change!,rows:LogState[]=[]
  function snap(i:number,phase:Text,line:Text,mark?:Page['mark']){
    const flushed=(i>=6?cut:i),log=flushed>=3?2:flushed>=2?1:0
    const redo=i===7&&log===2&&cut<5,lsn=Number(flushed>=5||redo)
    const disk=lsn?after:before,ram=i===6?null:i===7?disk:i>0?after:before
    rows.push({i,phase,line,disk,ram,lsn,log,ack:flushed>=4,redo,...(mark?{mark}:{})})
  }
  snap(0,['初始页','Original page'],['日志和数据页分开。先只看这一笔事务。','Separate the log from the page. Follow one transaction.'])
  if(cut>=1)snap(1,['只在内存','Dirty page'],['改动先在缓存里，持久页仍是旧值。','Update the buffer. The durable page still holds the old value.'])
  if(cut>=2)snap(2,['更新日志落盘','Update durable'],['更新记录已持久化，提交记录还没有。','The update record is durable. No commit yet.'])
  if(cut>=3)snap(3,['提交记录落盘','Durable commit'],['提交已经持久化。即使回复还没发出，恢复时也要保留改动。','The commit is durable even before its acknowledgement is sent.'])
  if(cut>=4)snap(4,['收到提交回复','Commit acknowledged'],['已确认提交，数据页仍可以是旧值。','The client received confirmation. The page can still be old.'])
  if(cut>=5)snap(5,['数据页落盘','Page flushed'],['写回数据页，同时记下页上已有的更新序号。','Flush the data page with its update sequence number.'])
  snap(6,['断电','Crash'],['易失内存清空。只剩持久化的页和日志能用于恢复。','Volatile memory is gone. Only durable pages and records can help recovery.'],['cut','断电','Crash'])
  snap(7,['重启恢复','Recover'],cut<3?['没有持久化的提交，原页也从未写入未提交值，保留旧值。','No durable commit. No uncommitted data reached disk. Keep the old value.']:cut<5?
    ['提交记录在，页的序号较旧。按更新日志重做一次。','Commit present. Page LSN is older, so redo the update.']:
    ['页已含这次更新，不再重复做。','Page already has the update. Skip redo.'],completion('恢复后','Recovered'))
  return rows
}
export const walFilm=film(recovery)
const rowsCtl=(key:string,cn:string,en:string,v:number)=>domain(ctl(key,cn,en,0,20,v,1,'',true),0,100000,'row counts, up to 100000 for exact integer products')
export const models:Collection={
  ...network,
  normalform:lab({
    title:['数据库范式与无损分解','Database normalization and lossless decomposition'],
    cue:/数据库范式|关系范式|函数依赖|无损分解|第三范式|第二范式|BCNF|\b3NF\b|数据库规范化|database normali[zs]ation|functional dependenc(?:y|ies)|lossless decomposition/i,
    why:['每个字段都存下来了，两张表连回去就一定没多行吗？','If all columns survive, can a join still invent rows?'],
    controls:[pick('byStudent','共同列','Shared column',[['课','Course'],['人','Student']],1),
      pick('both','甲选几门','S1 courses',[['1','1'],['2','2']],1),pick('same','教室','Rooms',[['分开','Different'],['同一间','Same']])],
    compare:['byStudent',0,1],...decompFilm.clock,inline:['n','joined','extra'],
    fields:[['n','原表行数','Original rows'],['joined','已拼出的行数','Rejoined'],['extra','多余的行','Spurious']],
    data:(p,t)=>{const a=decompose(p),i=decompFilm.at(p,t).now.i,k=Math.max(0,Math.min(a.joined.length,i+1))
      return [a.data.length,k,a.joined.slice(0,k).filter(v=>v.extra).length]},
    hint:['选共同列。把两门课安排到同一间教室，再检查一次是否多行。','Pick the common column. Put both courses in the same room. Is that instance enough to guarantee losslessness?'],
    assume:['按集合语义，自然连接。唯一给定的非平凡依赖为课程决定教室。候选键是人和课。按课程拆成两表后都满足 BCNF。','Set semantics. Natural join. The only given nontrivial dependency is course to room. Key: student and course. Splitting on course gives BCNF.'],
    source:'Purdue CS348 normalization and Kansas State CC520 lossless decomposition.',
  }),
  joincost:lab({
    title:['查询优化与连接顺序','Query optimization and join order'],
    cue:/查询优化|连接顺序|多表连接代价|查询执行计划|join order|query optimi[sz]ation|join cost/i,
    why:['同一条查询得到同样多的行，查找时要比较的次数也相同吗？','Can identical results require different numbers of pairwise comparisons?'],
    controls:[pick('right','先连哪两张表','First join',[['A ⋈ B','A ⋈ B'],['B ⋈ C','B ⋈ C']]),
      rowsCtl('groups','B 的键数','Keys in B',8),rowsCtl('fanout','每键的 B 行数','B rows per key',10),
      rowsCtl('a','A 保留前几键','First keys kept by A',8),rowsCtl('c','C 保留前几键','First keys kept by C',1)],
    compare:['right',0,1],...joinFilm.clock,inline:['first','mid','total','result'],
    fields:[['first','第一轮比较','First checks'],['mid','中间行数','Intermediate rows'],['total','累计比较','Total checks'],['result','结果行数','Rows out']],
    data:(p,t)=>{const a=nestedCost(p);return [t>=1?a.first:0,t>=1?a.inter:0,t>=2?a.cost:t>=1?a.first:0,t>=2?a.out:'…']},
    hint:['点先连接的两张表。把筛选最强的一侧换过来，看哪棵计划树省比较。','Pick the first join. Swap selectivity to see when the cheaper plan changes.'],
    assume:['3 张表同键内连接。A、C 从共同键域取前若干键，每键 1 行，B 每键固定行数。无索引朴素嵌套循环，只算行对比较，不含 IO，也不代表真实优化器的耗时。','Same-key inner joins. A and C keep prefixes of the same key universe, one row per key. B repeats each key. Count only naive nested-loop checks without indexes, not actual execution time.'],
    math:[tex`C=|R||S|+|R\bowtie S||T|`],source:'PostgreSQL, controlling the planner with explicit JOIN clauses.',
  }),
  writelog:lab({
    title:['预写日志 WAL 与崩溃恢复','Write-ahead logging and crash recovery'],
    cue:/\bWAL\b|预写日志|写前日志|先写日志|数据库崩溃恢复|日志先行|write[- ]ahead log|database crash recovery/i,
    why:['提交已经回了成功，此时断电，磁盘数据页一定写好了吗？','Must the data page be on disk when the client receives a successful commit?'],
    controls:[ctl('cut','第几步后断电','Crash after step',0,5,4,1,'',true),
      domain(ctl('base','原值','Initial value',0,200,100,1,'',true),-1e9,1e9,'integer units'),
      domain(ctl('change','增量','Delta',-100,100,30,1,'',true),-1e9,1e9,'integer units')],
    compare:['cut',2,4],...walFilm.clock,inline:['disk','cache','ack','redo'],
    fields:[['disk','持久页','Disk page'],['cache','内存页','Buffer'],['log','持久日志序号','Durable log LSN'],['ack','收到回复','Acknowledged'],['redo','已重做','Redone']],
    data:(p,t)=>{const a=walFilm.at(p,t).now;return [a.disk,a.ram??'—',a.log,Number(a.ack),Number(a.redo)]},
    hint:['点第 2、3、4、5 步后断电。比较客户端收到的回复、持久日志和恢复值。','Crash after step 2, 3, 4 or 5. Compare acknowledgement, durable log and recovered page.'],
    assume:['预写日志（WAL），同步提交，1 页 1 事务。提交前不刷脏页，提交时不强制刷页。日志带新值。页写原子，序号 1 是更新，2 是提交。未实现完整 ARIES。','Synchronous commit. One transaction and page. No steal, no force. Atomic pages and update after-image. LSN 1 update, 2 commit. Not a full ARIES implementation.'],
    source:'CMU 15-445 lecture 20, logging schemes. PostgreSQL introduction to WAL.',
  }),
}
