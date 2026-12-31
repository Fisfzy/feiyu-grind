import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,type Text} from './lab-kit.js'
import {primitives} from './messaging-primitives.js'
import {completion,film,ints,type Page} from './step-film.js'

type Delivery=Page&{delivered:number;applied:number;balance:number;entries:number;ack:boolean;phase:Text}
export function deliveries(p:Params){
  let delivered=0,applied=0,entries=0,ack=false
  const rows:Delivery[]=[]
  function push(phase:Text,line:Text,mark?:Page['mark']){
    rows.push({phase,line,delivered,applied,balance:applied*p.amount!,entries,ack,...(mark?{mark}:{})})
  }
  push(['等待投递','Queued'],['只有 1 条加分消息，编号 17。','One event adds points. Its ID is 17.'])
  do{
    delivered++
    push(['第 '+delivered+' 次送达','Delivery '+delivered],['队列还没有确认，取出的仍是编号 17。','The queue has no acknowledgement for event 17.'])
    const skip=entries>0&&!!p.once
    if(!skip){
      applied++
      if(p.once)entries++
    }
    push(skip?['编号已处理','Already seen']:['写入积分','Update points'],skip?['查到 17 已处理。这次只确认，不再加分。','Event seventeen is already recorded. Acknowledge without adding.']:
      p.once?['处理记录和加分在同一事务里提交。','Record the ID and add points in one transaction.']:
      ['每次送到都加分，积分已经写入。','Apply the change on every delivery. Points are durable now.'],
      delivered===1?['first','首次写入','First write']:undefined)
    ack=delivered>(p.lost??0)
    if(!ack)push(['确认丢失','ACK lost'],['队列没收到确认。等到超时，会再投一次。','No acknowledgement reached the queue. Timeout triggers redelivery.'],
      delivered===1?['lost','超时','Timeout']:undefined)
  }while(!ack)
  push(['收到确认','ACK received'],applied===1?['这条消息只产生了 1 次效果。','This event had one effect.']:
    ['队列里的消息只有 1 条，多出来的积分来自重复处理。','There was only one logical event. Repeated handling added extra points.'],completion('停止重投','Done'))
  return rows
}
export const deliveryFilm=film(deliveries)
export function buckets(p:Params,n=4){
  const r=p.workers!,keys=[p.hot!,p.cold!,p.cold!,p.cold!]
  const cells=ints(4).map(k=>ints(r).map(j=>{
    if(k>=n)return 0
    if(k===0&&p.split)return Math.floor((keys[k]!+r-1-j)/r)
    return k%r===j?keys[k]!:0
  }))
  const loads=ints(r).map(j=>cells.reduce((sum,x)=>sum+x[j]!,0))
  const tail=p.split&&n>0?Math.min(r,keys[0]!):0
  return {keys,cells,loads,tail,full:Math.max(...loads)+tail}
}
export const shuffleFilm=film(p=>ints(7).map((i):Page&{i:number}=>{
  if(!i)return {i,line:['4 个键都按记录数计工作量。','Four keys. Each record costs one unit of work.']}
  if(i<=4)return {i,line:i===1&&p.split?
    ['把 A 分成带编号的子键，轮流发往各处，最后再合并部分和。','Distribute numbered subkeys of A in turn. Merge partial sums at the end.']:
    ['相同键送往同一个分区。看哪台还在累积任务。','Each key goes to one partition. See which worker is filling up.'],
    ...(i===4?{mark:['sent','分发完','Shuffled']}:i===1?{mark:['hot','分发 A','Route A']}:{} )}
  return i===5?{i,mark:['reduce','分区求和','Reduce'],line:['大家同时开始，最晚做完的那台决定这一轮要多久。','Run in parallel. This round takes as long as its busiest worker.']}:
    {i,mark:completion('完成','Done'),line:p.split?['分开算的 A 还需合并。拆分也有成本。','Partial sums for A must be combined. Splitting has a cost.']:
      ['原样分发没有第二轮，增加空闲节点不能拆开一个键。','No second round. Extra idle workers cannot divide a single key.']}
}))
const count=(key:string,zh:string,en:string,n:number)=>domain(ctl(key,zh,en,0,20,n,1,'',true),0,1e7,'nonnegative integer count, up to ten million')
export const models:Collection={
  ...primitives,
  redelivery:lab({
    title:['消息队列与幂等','Message queues and idempotency'],
    cue:/消息队列|重复投递|消息重投|重投.{0,4}幂等|消息幂等|幂等(?:消费|处理|性)|恰好一次|至少一次投递|message queues?|redeliver|at.least.once delivery|exactly.once delivery|idempoten(?:t consumer|cy)/i,
    why:['积分已写好，确认却丢了。重投后还能只加 1 次吗？','The points are saved but the ACK is lost. What happens on redelivery?'],
    controls:[pick('once','消费策略','Handler',[['每次都加','Every delivery'],['按编号去重','Deduplicate']]),
      ctl('lost','连续丢失确认','Lost ACKs',0,8,1,1,'',true),domain(ctl('amount','积分','Points',1,20,5,1,'',true),1,1000000,'positive integer points')],
    compare:['once',0,1],...deliveryFilm.clock,speed:1.6,
    fields:[['balance','积分','Points'],['count','投递次数','Deliveries'],['writes','加分次数','Applications']],
    data:(p,t)=>{const a=deliveryFilm.at(p,t).now;return [a.balance,a.delivered,a.applied]},
    hint:['切换去重。对比同一个编号到了几次、积分改了几次。','Toggle deduplication. Compare deliveries to point updates.'],
    assume:['至少一次投递，单一编号。去重记录和积分原子写入且不失效。逐次展示最多 8 次确认丢失。','At-least-once, one ID. Deduplication and points commit atomically with no expiry. Trace up to eight missed ACKs.'],
    source:'AWS SQS, At-least-once delivery. Apache Kafka Design, Message Delivery Semantics.',inline:['balance','count','writes'],
  }),
  shuffle:lab({
    inline:['time','peak'],
    title:['MapReduce 与数据倾斜','MapReduce shuffle and data skew'],
    cue:/map\s*reduce|数据倾斜|热键倾斜|键倾斜|shuffle 阶段|大数据.{0,5}shuffle|data skew|shuffle phase/i,
    why:['有 1 个键占掉一大半记录。机器加倍，耗时也会减半吗？','One key accounts for most records. Will twice the machines halve the time?'],
    controls:[ctl('workers','分区数','Partitions',1,8,2,1,'',true),count('hot','A 的条数','Records for A',8),count('cold','其余每键','Each other key',2),
      pick('split','键 A','Key A',[['不拆','Keep'],['拆开再合','Split then sum']])],
    compare:['workers',4,2],...shuffleFilm.clock,
    fields:[['time','已用工作单位','Elapsed units'],['peak','最大负载','Max load'],['tail','额外合并','Merge work']],
    data:(p,t)=>{const i=shuffleFilm.at(p,t).now.i,a=buckets(p,Math.min(i,4));return [i<5?0:i===5?a.full-a.tail:a.full,Math.max(...a.loads),i===6?a.tail:0]},
    hint:['从 2 台改成 4 台。把 A 拆开后要把部分和再相加，核对总用时。','Switch from two to four workers. Split A and count the extra merge.'],
    assume:['4 个键按 0 到 3 编号，取余分区。1 台负责 1 区，按每条输入 1 单位计串行求和，合并 A 另开一轮，不计传输。','Four zero-based key IDs partitioned by remainder. One worker per partition. One unit per record for each serial sum. A merges in a second round. Transfer omitted.'],
    source:'Dean & Ghemawat, MapReduce (OSDI 2004). Apache Hadoop MapReduce Tutorial, Shuffle and Sort.',
  }),
}
