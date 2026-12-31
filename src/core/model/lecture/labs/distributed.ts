import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {consensus} from './distributed-consensus.js'
import {ctl,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

// Two ordered streams, one send. Only the receive creates an edge across streams.
type Stamp=Page & {node:string;local:number;v:[number,number];logical:number;received:boolean}
export function stamps(p:Params){
  let v:[number,number]=[0,0],logical=0
  const rows:Stamp[]=[]
  for(const [i,name] of ['B1','B2','A1','B3','B4'].entries()){
    const send=name==='A1',receive=name===(p.delay?'B4':'B3')
    const message=receive?rows[2]:undefined
    if(!send){
      v=[Math.max(v[0],message?.v[0]??0),v[1]+1]
      logical=Math.max(logical,message?.logical??0)+1
    }
    const line:Text=send?['A 第 1 次发消息，带上自己的时钟。','A sends its first event stamp.']:
      receive?['B 合并收到的向量，再把自己的分量加 1。','B merges by componentwise maximum and increments its own entry.']:
      ['B 本地发生一件事。没有消息，A 的分量不变。','A local event at B increments only its own entry.']
    rows.push({node:name,local:i+1+(send?0:p.offset!),v:send?[1,0]:v,logical:send?1:logical,received:receive,line})
  }
  return rows
}
export const clockFilm=film((p)=>{
  const events=stamps(p)
  return events.map((event,i):Stamp=>{
    if(i===2)return {...event,mark:['send','发出','Send']}
    if(i===3)return {...event,mark:['test','比较 A1 和 B3','Compare A1 and B3'],
      line:event.v[0]?['B3 收到 A1。哪怕 B 的表走得慢，发送仍在接收之前。','B3 receives A1. Even a slow clock at B cannot reverse this edge.']:
        ['B3 的第 1 格仍为 0。1 和 3 虽有大小，两个向量却各有一格较大，事件并发。','B3 still has zero in slot one. Despite Lamport times 1 and 3, the vectors are incomparable.']}
    if(i===4)return {...event,mark:completion('B4','B4'),line:['B4 已经知道 A1，不能据此把先前的 B3 改成已收到。','B4 now knows A1. It cannot retroactively add a receipt at B3.']}
    return event
  })
})

export function partitionTrace(p:Params){
  const value=p.newValue!,cut=!!p.cut,blocked=cut&&!!p.wait
  const step=(i:number,line:Text,mark?:Page['mark'])=>{
    const connected=!cut||i===0||i>=4,delivered=i>=2&&connected
    const read=i>=3&&(!blocked||i>=4)?blocked||!cut?value:0:null
    return {i,connected,delivered,a:i>=2?value:0,b:delivered?value:0,read,line,...(mark?{mark}:{})}
  }
  return [
    step(0,['两地都读到 0。只允许 A 写，B 接待读请求。','Both replicas hold zero. Only A writes. B serves reads.']),
    step(1,cut?['两边都在运行，消息过不去。','Both sides are running. The link is cut.']:['连接正常。','The link is up.']),
    step(2,['写者收到 A 的成功回复，接下来才去 B 读。','The writer gets success from A before a read starts at B.'],['ack','写成功','Write acknowledged']),
    step(3,blocked?['联系不到 A，B 等待。分区若一直持续，这次读就不会完成。','B waits for A. With an indefinite partition this read never completes.']:
      cut?['写已经结束，B 却返回旧值。这个次序不满足线性一致性。','B returns the old value after the write finished. This violates linearizability.']:
      ['更新已经传到 B，这次能直接读到新值。','B already has the update and returns it.'],['read','在 B 读','Read B']),
    step(4,!cut?['本次读写都完成，副本相同。','Both operations completed with matching replicas.']:
      blocked?['连通后，B 核实最新值，补完挂起的读。','When the link heals, B confirms the new value and answers the pending read.']:
      ['副本追平了，早已交给读者的旧值不会跟着变。','Replicas converge. The previous response cannot be corrected retroactively.'],completion('同步后','After sync')),
  ]
}
export const capFilm=film(partitionTrace)

// Fixed hash outputs, including wraparound. Clockwise successor owns a closed right end.
export const tokens=[0,4,8],vacant=[1,2,3,5,6,7,9,10,11]
export function relocate(p:Params){
  const nodes=[...tokens,p.slot!]
  const owner=(key:number,n:number)=>{
    const dist=nodes.slice(0,n).map(a=>(a-key+12)%12)
    return dist.indexOf(Math.min(...dist))
  }
  return ints(12).map(key=>({key,old:owner(key,3),now:owner(key,4)}))
}
export const ringFilm=film((p)=>{
  const a=relocate(p)
  return ints(13).map((n):Page&{n:number;count:number}=>{
    const hit=a[n-1]
    return {n,count:a.slice(0,n).filter(v=>v.old!==v.now).length,...(n===12?{mark:completion('全部检查','All keys')}:n===1?{mark:['first','键 0','Key 0']}:{}),
      line:!hit?['从每个键顺时针找，包含本格。原先只有 A、B、C。','Walk clockwise from a key, counting its own slot. Initially only A, B and C exist.']:
        n===12?['只有 D 和它前一个节点之间的键改了归属，包含 D 所在的格。','Only the arc after the preceding node through D changes ownership.']:
        hit.old===hit.now?['遇到的第 1 个节点没变，这份数据留下。','The first node is unchanged. Keep this key in place.']:
        ['先遇到新节点 D，把这份数据交给它。','The walk hits D first. Transfer this key.']}
  })
})

export const models:Collection={
  ...consensus,
  causalclock:lab({
    title:['逻辑时钟与向量时钟','Logical clocks and vector clocks'],
    cue:/逻辑时钟|向量时钟|因果时钟|Lamport\s*(?:时钟|clock)|happens?[- ]before relation|(?:logical|vector) clocks?/i,
    why:['B 的表上时间更早，能证明它先收到了消息吗？','Can a smaller wall-clock timestamp prove B received a message first?'],
    controls:[pick('delay','消息到达','Arrival',[['B3','B3'],['B4','B4']]),domain(ctl('offset','B 的表差','B offset',-9,9,-4,1,'s'),-9999,9999,'constant clock offset in seconds')],
    ...clockFilm.clock,compare:['delay',0,1],
    fields:[['vec','向量','Vector'],['stamp','逻辑时间','Lamport time'],['wall','本地表','Local','s']],
    data:(p,t)=>{const a=clockFilm.at(p,t).now;return ['('+a.v.join(',')+')',a.logical,a.local]},
    hint:['把接收从 B3 移到 B4，再看相同的逻辑时间能不能说明因果。','Move reception to B4. Do the same scalar timestamps show causality?'],
    assume:['两进程，只发 1 条消息。格子表示事件顺序，表上以共同原点计秒，允许负数。','Two processes, one message. Event spacing is schematic. Local seconds are signed offsets from a common origin.'],
    source:'Lamport, Time, Clocks, and the Ordering of Events (1978). Temple CIS 307, Clocks.',
    math:[tex`u\prec v\iff (\forall i,\ u_i\le v_i)\land u\ne v`],inline:['vec','stamp','wall'],
  }),
  capnet:lab({
    title:['网络分区与 CAP 定理','Network partition and CAP theorem'],
    cue:/CAP\s*(?:定理|理论|原则)|\bCAP\b|\bCAP (?:theorem|consistency)|分布式一致性|网络分区|副本一致性|最终一致性|线性一致性|network partition|eventual consistency|linearizability/i,
    why:['写成功后紧接着去另一边读。两地断联，能保证立刻读到新值吗？','Can a disconnected replica always return the new value immediately after a completed write?'],
    controls:[pick('cut','链路','Link',[['连通','Up'],['切断','Cut']],1),pick('wait','B 读策略','B reads',[['本地读','Local'],['向 A 核实','Check A']]),
      domain(ctl('newValue','新值','New value',1,15,7,1,'',true),1,999999,'positive integer distinct from the initial 0')],
    ...capFilm.clock,compare:['wait',0,1],
    fields:[['reply','这次读的答复','Read reply'],['left','A 值','A value'],['right','B 值','B value']],
    data:(p,t,zh)=>{const a=capFilm.at(p,t).now;return [a.read??(a.i<3?'—':zh?'等待':'Pending'),a.a,a.b]},
    hint:['点两地之间的线切断网络。先读本地，再让 B 等 A 的回复。','Tap the link to cut it. Compare a local read with waiting for confirmation.'],
    assume:['单写者，连接正常时在本次读前已复制。CAP 的可用性要求任意长的分区中非故障节点最终也能答复。','One writer. Connected delivery precedes this read. Availability requires eventual replies at nonfailed nodes even in a lasting partition.'],
    source:'Gilbert & Lynch, Perspectives on the CAP Theorem (2012).',inline:['reply','left','right'],
  }),
  hashring:lab({
    inline:['moved','checked'],
    title:['一致性哈希与分片','Consistent hashing and sharding'],
    cue:/一致性哈希|一致性散列|哈希环|环形分片|consistent hashing|hash ring|distributed sharding/i,
    why:['加 1 台机器，原来的 12 份数据要搬几份？','How many of twelve keys move when one machine joins?'],
    controls:[ctl('slot','D 加到哪一格','D slot',1,11,6,1,'',true)],
    constraints:(p,zh)=>tokens.includes(p.slot!)?[zh?p.slot+' 号格已有节点。点一个空格放 D。':'D needs a free slot. Positions 0, 4 and 8 already hold nodes.']:[],
    ...ringFilm.clock,speed:2,compare:['slot',6,7],
    fields:[['moved','已搬的份数','Moved'],['checked','检查的键','Checked']],
    data:(p,t)=>{const a=ringFilm.at(p,t).now;return [a.count,a.n]},
    given:(p,zh)=>(zh?'每格 1 份，顺时针找第 1 台，包含起点。D 加在 ':'One key per slot. Take the first node clockwise including that slot. D joins at ')+p.slot!,
    forecast:{direct:true,at:'end',label:'搬几份',en:'Keys moved',unit:'',scale:()=>({min:0,max:12,start:6,step:1}),read:(p,t)=>ringFilm.at(p,t).now.count,
      explain:(_,__,zh)=>zh?'只有顺时针先遇到 D 的键需要搬。':'Only keys whose first node becomes D move.'},
    hint:['点空位放 D。留意 11 号键越过环的开头会交给谁。','Place D in a free slot. Follow key eleven through the wraparound.'],
    assume:['12 个固定哈希值，每格 1 个键。每台机器 1 个位置，无副本。','Twelve fixed hash values with one key each. One token per node. No replication.'],
    source:'MIT 6.824, Distributed Hash Tables and Self Organizing Networks (2014).',
  }),
}
