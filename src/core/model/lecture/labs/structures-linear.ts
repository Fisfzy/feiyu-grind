import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params,Text } from './lab-kit.js'
import { ctl, fmt,lab, pick, tex } from './lab-kit.js'
import type { Page } from './step-film.js'
import { completion,film, inputs, ints, keyInput, listControls } from './step-film.js'

// C03. 一个键可能检查好几格。扩容后对新容量重新取模，不能照搬原下标。
type Table=Map<number,number>
export const home=(key:number,m:number)=>((key%m)+m)%m
type HashPage=Page & {
  cells:Table; cap:number; old:Table; prior:number; stage:'put'|'resize'|'get'; key:number
  trail:number[]; hit:boolean; probes:number; moved:number
}
export function hashSteps(p:Params):HashPage[]{
  const events:HashPage[]=[], keys=inputs(p,5)
  let cap=p.slots!, cells:Table=new Map(), prior=0
  let old:Table=new Map(), moved=0, stage:HashPage['stage']='put', key=keys[0]!, trail:number[]=[]
  function save(line:Text,hit=false,mark?:Page['mark']){
    events.push({cells:new Map(cells),old:new Map(old),cap,prior,stage,key,trail:[...trail],probes:stage==='get'?trail.length:0,
      hit,moved,line,...(mark?{mark}:{})})
  }
  save(['从每个键除以表长的余数开始。','Start at the remainder after division by table length.'])
  function probe(v:number) {
    key=v
    trail=[]
    for (let i=0;i<cap;i++) {
      const j=(home(key,cap)+i)%cap
      trail.push(j)
      if (!cells.has(j) || cells.get(j)===v) return j
      save([`第 ${j} 格里是 ${cells.get(j)}。再查右边 1 格，到头就绕回来。`,
        `Slot ${j} holds ${cells.get(j)}. Try the next slot, wrapping around.`])
    }
    throw Error('Load policy requires a free slot')
  }
  let count=0
  for(const v of keys) {
    const limit=p.limit===1 ? .75 : .5
    if(![...cells.values()].includes(v) && count+1>limit*cap) {
      stage='resize';old=cells;prior=cap;cap*=2;cells=new Map();trail=[];key=v
      save([`再添 1 项就超过 ${limit*100}%。表长翻倍。`,`One more key would exceed ${limit*100}%. Double the table.`],
        false,events.some(x=>x.mark?.[0]==='grow')?undefined:['grow','扩容','Resize'])
      for(const [i,a] of [...old.entries()].sort(([i],[j])=>i-j)) {
        const j=probe(a)
        cells.set(j,a);old.delete(i);moved++
        save([`${a} 重新取模，从第 ${home(a,cap)} 格开始，到第 ${j} 格。`,
          `Rehash ${a}. Probe from ${home(a,cap)} to ${j}.`])
      }
      old=new Map();prior=0
    }
    stage='put'
    const j=probe(v),present=cells.has(j)
    if(!present) count++
    cells.set(j,v)
    save(present?[`第 ${j} 格已有 ${v}，不添新项。`,`Key ${v} is already at ${j}. No new entry.`]:
      [`${v} 放到第 ${j} 格。`,`Put ${v} in slot ${j}.`])
  }
  stage='get';key=p.key!;trail=[]
  save([`找 ${key}，先看第 ${home(key,cap)} 格。`,`Look for ${key}. Start at slot ${home(key,cap)}.`],false,['lookup','开始查找','Search'])
  const j=probe(p.key!), hit=cells.get(j)===p.key
  save(hit?[`查了 ${trail.length} 格，才在第 ${j} 格找到 ${key}。`,`Found ${key} in slot ${j} after ${trail.length} probes.`]
    :[`第 ${j} 格为空。这里没删过键，可以停止。`,`Slot ${j} is empty. With no deletions, the search stops here.`],hit,completion('查找结果','Result'))
  return events
}
export const hashFilm=film(hashSteps)

// C04. 两条记录用同一串进出操作，比较编号而非数值。空结构不出项。
type LanePage=Page & {used:number;stack:number[];queue:number[];popped:number[];served:number[];kind:'in'|'out'|'wait'}
export function lanes(p:Params):LanePage[]{
  const stack:number[]=[],queue:number[]=[],popped:number[]=[],served:number[]=[],out:LanePage[]=[]
  let used=0
  function snap(kind:LanePage['kind'],line:Text,mark?:Page['mark']){
    out.push({kind,used,stack:[...stack],queue:[...queue],popped:[...popped],served:[...served],line,...(mark?{mark}:{})})
  }
  const take=()=>{
    popped.push(stack.pop()!); served.push(queue.shift()!)
    const a=popped.at(-1)!+1,b=served.at(-1)!+1
    snap('out',[`栈取第 ${a} 项，队列取第 ${b} 项。`,`Stack takes item ${a}. Queue takes item ${b}.`],
      popped.length===1?['first','第一次取','First out']:popped.length===5?completion('取完','Empty'):undefined)
  }
  snap('wait',['依次放进 5 项。','Send the same 5 items to both structures.'])
  for (const i of ints(5)) {
    stack.push(i);queue.push(i);used++
    snap('in',[`第 ${used} 项进栈顶，也进队尾。`,`Item ${used} enters at the top and the tail.`],
      used===p.after?['ready','取之前','Before removal']:undefined)
    if (used===p.after) take()
  }
  while (stack.length) take()
  return out
}
export const laneFilm=film(lanes)

// C05. 每次扩容都另开一排，不把「复制」和「把新项写下去」算成同一步。
type ArrayPage=Page & {size:number;cap:number;prior:number;copied:number;writes:number;moving:boolean}
export function arraySteps(p:Params):ArrayPage[]{
  let size=0,cap=p.cap!,prior=0,copied=0,writes=0,moving=false
  const frames:ArrayPage[]=[]
  const push=(line:Text,mark?:Page['mark'])=>frames.push({size,cap,prior,copied,writes,moving,line,...(mark?{mark}:{})})
  push([`先留 ${cap} 格，里面还没有元素。`,`Reserve ${cap} slots. No items yet.`])
  // 大数组保留首次、末次扩容和里程碑，不为 10⁶ 次追加分配 10⁶ 帧。
  const limit=p.n!
  while(size<limit) {
    if (limit>32 && cap-size>3 && limit-size>3) {
      size=Math.min(cap,limit)-1;writes=1;prior=0
      push([`连续填到第 ${size} 项，期间不用搬动。`,`Fill up to item ${size}. No copies in between.`])
    }
    if (limit>32 && p.growth===1 && copied>0 && size===cap && limit-size>2) {
      const u=limit-1
      copied+=(u-size)*(u+size-1)/2
      writes=u;size=u;cap=u;prior=u-1
      push([`每次都要搬，快进到第 ${u} 项。`,`Every append copies. Skip forward to item ${u}.`])
    }
    prior=0;writes=0
    if (size===cap) {
      if (p.growth===2) {
        push(['固定数组已满。没有新空间，追加失败。','The fixed array is full. The append fails.'],completion('没有空位','Full'))
        return frames
      }
      prior=cap;cap=p.growth===1?cap+1:cap*2;moving=true
      push([`原来 ${size} 格都满了，另开 ${cap} 格。`,`All ${size} slots are full. Allocate ${cap} new slots.`],
        !copied?['grow','第 1 次扩容','First resize']:undefined)
      copied+=size;writes=size
      push([`复制原来的 ${size} 项。新项还没写。`,`Copy the existing ${size} items before writing the new one.`],
        copied===size?['copy','搬完旧项','Copied']:undefined)
    }
    moving=false;size++;writes++
    push([`写入第 ${size} 项。这次一共写了 ${writes} 格。`,`Append item ${size}. This operation took ${writes} writes.`],
      size===p.n?completion('最后一次','Last append'):size===p.cap?['full','用完原空间','Initial block full']:undefined)
  }
  return frames
}
export const arrayFilm=film(arraySteps)
export const linearModels:Collection={
  probing:lab({
    cue:/哈希表|散列表|线性探测|开放寻址|散列冲突|哈希冲突|装填因子|hash[ -]?(?:map|table|collision)|linear probing/i,
    title:['哈希表 · 线性探测与扩容','Hash table with linear probing'],
    why:['知道一个键的哈希值，就只查 1 格吗？','Does knowing the hash guarantee a single probe?'],
    controls:[domain(ctl('slots','起始表长','Initial slots',2,16,8,1,'',true),2,1000000,'at least two initial buckets for this linear probe trace'),pick('limit','装填上限','Load limit',[['50%','50%'],['75%','75%']]),
      keyInput('key','查找键','Lookup key',19),...listControls([3,11,19,5,7])],
    compare:['limit',1,0],...hashFilm.clock,inline:['size','probes','path'],
    fields:[['probes','查找探测次数','Lookup probes'],['load','新表装填因子','Active load'],['size','表长','Capacity'],['moved','重放键数','Rehashed keys'],['path','经过的格','Probed slots']],
    data:(p,t)=>{const a=hashFilm.at(p,t).now;return [a.probes,fmt(a.cells.size/a.cap),a.cap,a.moved,a.trail.join(' → ')||'—']},
    hint:['点表里一个键来查它。把装填上限换成 75%，再查同一个键。','Tap a key to find it. Raise the load limit to 75% and look it up again.'],
    assume:['整数键的哈希表（hash table），下标从 0 开始。无删除，重复键不占新格。新键会超上限时先加倍。表长超过 16 只列已占和当前探测的格。','Integer keys, zero-based linear probing. No deletion or duplicate entry. Double before exceeding the load limit. Over 16 slots, show occupied and probed indices only.'],
    math:[tex`h(k)=k\bmod m,\quad h_i=(h(k)+i)\bmod m`,tex`\alpha=n/m`],
    source:'Sedgewick & Wayne · Algorithms §3.4 · Hash Tables',
  }),
  lifo:lab({
    cue:/栈和队列|栈与队列|栈、队列|入栈|出栈|先进先出|后进先出|入队和出队|(?<![客技满仓堆用])栈(?:的|是|怎么|结构|$)|(?<!优先|消息|任务|阻塞|单调)队列(?:的|是|怎么|结构|$)|\b(?:LIFO|FIFO queues?|stacks? and queues?|stack vs queue)\b|^(?:stack|queue)$/i,
    title:['栈与队列 · 取出顺序','Stack and queue order'],
    why:['同一排数依次放进去，栈和队列会先拿出同一个吗？','Given the same arrivals, will a stack and a queue return the same item first?'],
    controls:[ctl('after','放几个后先取 1 个','First removal after',1,5,5,1,'',true),...listControls([1,2,3,4,5])],
    compare:['after',2,5],...laneFilm.clock,inline:['stack','queue'],
    fields:[['firstId','栈先取出的输入编号','First popped ID','',0],['stack','栈出项','Stack output'],['queue','队列出项','Queue output'],['waiting','各自还剩','Remaining in each']],
    data:(p,t)=>{const a=laneFilm.at(p,t).now,v=inputs(p,5);return [a.popped.length?a.popped[0]!+1:'—',a.popped.map(i=>v[i]).join(' ')||'—',a.served.map(i=>v[i]).join(' ')||'—',a.stack.length]},
    forecast:{direct:true,at:'first',label:'栈先取出的输入编号',en:'First item popped',unit:'',digits:0,
      scale:()=>({min:1,max:5,start:1,step:1}),read:(p,t)=>(laneFilm.at(p,t).now.popped[0]??-1)+1,
      explain:(_,__,zh)=>zh?'栈从刚放入的那端取；队列从等得最久的那端取。':'A stack removes the latest arrival. A queue removes the earliest.'},
    given:(p,zh)=>zh?`按编号从左到右放，放完 ${p.after} 个先取 1 个。标输入编号。`:`Insert left to right. Remove one after ${p.after} arrivals. Mark its input ID.`,
    hint:['在上排点一个编号，改成放到这里就先取 1 个。','Tap an input to remove one immediately after that arrival.'],
    assume:['栈（stack）和队列（queue）都从空开始。先取 1 个，放完余下的再全部取出。编号按到达顺序，允许值相同。','Empty stack and queue. Remove one, add the remaining inputs, then drain both. IDs follow arrival order, even for equal values.'],
    source:'Sedgewick & Wayne · Algorithms §1.3 · Bags, Queues, and Stacks',
  }),
  growing:lab({
    cue:/动态数组|数组.{0,6}(?:扩容|追加)|数组与动态数组|数组的均摊|可变长数组|^(?:数组|arrays?)$|dynamic array|array (?:growth|resizing)|resizing array|arraylist/i,
    title:['动态数组扩容','Dynamic array growth'],
    why:['空着 1 格时追加 1 项，和刚好满了再追加，分别要写几格？','Does an append cost the same just before and just after the array fills?'],
    controls:[domain(ctl('n','要追加几项','Appends',1,32,9,1,'',true),1,1000000),domain(ctl('cap','起始格数','Initial slots',1,16,4,1,'',true),1,1000000),
      pick('growth','满时怎么办','When full',[['容量翻倍','Double'],['多开 1 格','Add one'],['固定长度','Fixed']])],
    compare:['growth',1,0],...arrayFilm.clock,inline:['copied','writes'],
    fields:[['copied','累计搬动','Total copies'],['writes','本次写入','Writes this append'],['count','已放入','Length'],['capacity','容量','Capacity'],['total','总写入','All writes']],
    data:(p,t)=>{const a=arrayFilm.at(p,t).now;return [a.copied,a.writes,a.size,a.cap,a.copied+a.size]},
    hint:['拖下方的点改追加次数。对比每次只多开 1 格，累计要多搬几项？','Drag the bottom dot. Compare copying with a growth of just one slot.'],
    assume:['动态数组（dynamic array）另开连续空间，每搬 1 项算 1 次写入。固定数组满时停止。不计分配和释放。超过 32 次追加快进，格子多时用长度表示。','Allocate a fresh contiguous block. Count one write per copied element. Fixed arrays stop at capacity. Exclude allocation. Above 32 appends, skip runs. Large blocks use lengths.'],
    caption:['长数组用条长表示占比，超过 32 次追加会跳过连续操作。','Long arrays show occupancy. Over 32 appends, repeated steps are grouped.'],
    math:[tex`W=n_{\rm stored}+\sum_{\rm resizes}n_{\rm old}`],
    source:'Pat Morin · Open Data Structures §2.1 · ArrayStack',
  }),
}
