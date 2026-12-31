import type {Collection} from './definitions.js'
import {hci} from './engineering-design.js'
import {training} from './engineering-training.js'
import {lab,type Params,pick,stop,tex} from './lab-kit.js'

export const pieces=['存储','读入','查询','导出','列表','报表']
export const components=['Store','Reader','Search','Export','List','Report']
export const impactEdges=[[0,1],[1,2],[1,3],[2,4],[3,5]] as const
// 箭头从提供方指向直接使用方。读入层把存储格式翻译成稳定的记录，能挡住自身内部的变化。
export function ripple(p:Params,t:number){
  const hops=[-1,-1,-1,-1,-1,-1],start=p.start!
  hops[start]=0
  for(const [a,b] of impactEdges){
    if(hops[a]!<0||p.local||(a===1&&p.wrap&&start===0))continue
    hops[b]=hops[a]!+1
  }
  const level=Math.floor(t/2),now=hops.map(v=>v>=0&&v<=level)
  return {hops,now,count:now.filter(Boolean).length,depth:Math.max(...hops),level}
}
type Node={id:number;path:number[];op:string[]}
// 两位客户各有 0 未查、1 已查、2 已领。是否用过名额由 2 的个数决定。
export function successors(id:number,recheck:boolean){
  const claimed=id%3===2||Math.floor(id/3)===2
  return [1,3].flatMap((u,i)=>{
    const v=Math.floor(id/u)%3
    return v===2||(claimed&&(v===0||recheck))?[]:[{id:id+u,op:'AB'[i]+(v?'!':'?')}]
  })
}
export function checkVoucher(p:Params,t:number){
  const nodes:Node[]=[{id:0,path:[0],op:[]}],edges:{from:number;to:number}[]=[]
  for(const node of nodes){
    let next=successors(node.id,!!p.recheck)
    if(!p.all)next=next.slice(0,1)
    for(const {id,op} of next){
      if(!nodes.some(n=>n.id===id))nodes.push({id,path:[...node.path,id],op:[...node.op,op]})
      edges.push({from:node.id,to:id})
    }
  }
  const limit=Math.floor(t/2),visited=nodes.filter(n=>n.op.length<=limit)
  const seen=new Set(visited.map(n=>n.id)),bad=visited.find(n=>n.id===8)
  const visible=edges.filter(e=>seen.has(e.from)&&seen.has(e.to))
  const current=bad??visited.at(-1)!
  const complete=visited.length===nodes.length
  return {nodes:visited,current,edges:visible,limit,complete,bad,proved:complete&&!bad&&!!p.all}
}
export const models:Collection={
  ...training,...hci,
  modules:lab({
    cue:/依赖.{0,4}耦合.{0,4}接口|接口.{0,4}耦合|模块耦合|低耦合|高内聚|软件(?:耦合|模块化|依赖)|依赖(?:传播|关系图|影响分析)|接口隔离|(?:模块|软件)依赖|module (?:dependencies|coupling)|software (?:design and )?coupling|change propagation|information hiding/i,
    title:['模块耦合与依赖传播','Module coupling and change propagation'],
    why:['同样拆成 6 个模块，换个存储字段，两边都得改 6 处吗？','With six modules in both designs, does renaming a stored field reach all six?'],
    controls:[pick('wrap','读入层','Reader',[['原样透传','Forward fields'],['转成固定接口','Translate']],0),
      pick('start','改动从这里开始','First change',pieces.map((n,i)=>[n,components[i]!])),
      pick('local','改什么','Change',[['改输出字段','Change output'],['只改内部','Internal only']])],
    duration:6,compare:['wrap',1,0],
    fields:[['affected','含起点需核对','Inspect including origin','',0],['safe','本轮未波及','Unreached so far','',0],['maxhop','最远影响层数','Greatest depth','',0]],
    data:(p,t)=>{const a=ripple(p,t);return [a.count,6-a.count,a.depth]},
    inline:['affected'],
    marks:()=>[stop('start','改动开始','Origin',0),stop('read','直接使用方','Direct users',2),stop('next','再传一层','Next level',4),stop('end','查到末端','Finish',6)],
    forecast:{direct:true,at:'end',label:'需核对模块',en:'Modules to inspect',unit:'',scale:()=>({min:1,max:6,start:3,step:1}),
      read:(p,t)=>ripple(p,t).count,explain:(p,_,zh)=>p.local?(zh?'内部变化没有传到外部接口。':'The public contract stayed the same.'):
        p.wrap&&!p.start?(zh?'读入层吸收了字段变化，它交给查询和导出的格式没变。':'The reader handled the rename without changing its output.'):
          (zh?'沿着实际使用改名字段的箭头，从起点数到末端。':'Count from the origin along each arrow carrying the renamed field.')},
    given:(p,zh)=>(zh?pieces:components)[p.start!]!+(p.local?(zh?'只改内部。':' changes internally.'):(zh?'改输出字段。':' renames an output field.'))+
      (p.wrap?(zh?'读入层隔开存储格式。':' Reader shields storage changes.'):(zh?'原样转交字段。':' Fields pass through.')),
    hint:['点改动的模块。对比读入层原样转交字段和转换为稳定记录时，需要核对哪些下游。','Tap a module. Compare a reader that forwards storage fields with one that maps to a stable record.'],
    note:(p,_t,zh)=>p.local?(zh?'输出约定没变，这次只查改动的模块。':'The public contract is intact. Only the changed module needs inspection here.'):
      p.wrap&&p.start===0?(zh?'读入层知道旧字段和新字段怎么对应。它仍交出同样的记录，传播到这里就停。':'The reader maps old and new field names to the same record. The change stops there.'):
        (zh?'箭头指向依赖这个字段的使用方。每传过一层，就多几处需要核对。':'Each arrow points to a user of the field. Check each reached user.'),
    assume:['示例中每条边都用到这个字段。转换只屏蔽存储格式变化。计数代表要查接口的范围，不预测工时。','Every edge consumes this field. The adapter shields only the storage format. Count inspections, not hours or certain edits.'],
    caption:['箭头从提供方指向使用方。点节点改起点。','Arrows lead from provider to consumer. Tap a node to move the origin.'],
    source:'Parnas (1972), On the Criteria To Be Used in Decomposing Systems into Modules',
  }),
  reachability:lab({
    cue:/形式化验证|模型检验|^模型检查$|模型检测|状态空间(?:穷举|搜索)|有限状态机验证|formal verification|model checking|exhaustive state search/i,
    title:['形式化验证与模型检验','Formal verification and model checking'],
    why:['2 人领 1 张券，先查再领。一直按 A 先办完来测，能排除两人都领到吗？','Two people check and then claim one coupon. Does always finishing A first rule out two claims?'],
    controls:[pick('all','看哪些顺序','Schedules',[['只跑 A 优先','A first only'],['全部可达','Explore all']],1),
      pick('recheck','领取时','At claim',[['信之前的检查','Trust check'],['原子复查再领','Recheck atomically']])],
    duration:8,compare:['recheck',1,0],
    fields:[['reached','到达的状态','Reached states','',0],['bad','双领反例','Double-claim witness'],['status','结论','Verdict']],
    inline:['reached','status','bad'],
    data:(p,t,zh)=>{
      const a=checkVoucher(p,t)
      return [a.nodes.length,a.bad?a.bad.op.join(' '):'—',verdict(a,zh)]
    },
    marks:()=>[stop('start','两人没查','Neither checked',0),stop('twice','两步之后','Two steps',4),stop('three','三步之后','Three steps',6),stop('end','找完可达状态','End of search',8)],
    hint:['只用 1 张券。切换调度范围和原子复查，看双领状态是否可达。点状态可退到第一次到达的那一层。','One coupon. Toggle schedule coverage and atomic recheck. Tap a state to seek its earliest depth.'],
    note:(p,t,zh)=>{
      const a=checkVoucher(p,t)
      if(a.bad)return zh?'两人都先查到可领。A 领完后，B 凭旧结果也领了。横纵坐标都到 2。':'Both checks passed. After A claimed, B used a stale result. Both coordinates reached 2.'
      if(!p.all)return zh?'只走 A 优先的顺序，重复多少次也没有覆盖“两人都先查”。':'Repeating A-first trials misses the order where both check first.'
      return a.proved?(zh?'所有可达状态都查过。领走时原子复查，另一人不能再领。':'All reachable states checked. The other claimant cannot pass an atomic recheck.'):
        (zh?'每层把两个人此时能走的下一步都试一遍，遇到同一状态只留一份。':'At each depth try both enabled actions. Keep one copy of each resulting state.')
    },
    assume:['每人最多成功查询、领取各 1 次，失败不改状态。只检验这 2 人、1 张券模型的安全性，不推断真实系统或是否会等太久。','Two clients, one coupon. Successful checks and claims occur at most once per person. Ignore stuttering failures. Safety only in this model.'],
    caption:['0 未查，1 查过，2 领到。? 查，! 领。横向 A，向上 B。','0 new, 1 checked, 2 claimed. ? check, ! claim. A right, B up.'],
    math:[tex`\mathbf{1}_{A=2}+\mathbf{1}_{B=2}\le1`],
    source:'Lamport, Specifying Systems, chapter 14, The TLC Model Checker',
  }),
}
export function verdict(a:ReturnType<typeof checkVoucher>,zh:boolean){
  return a.bad?(zh?'找到双领':'Double claim'):a.proved?(zh?'此模型无双领':'Safe in this model'):
    a.complete?(zh?'只查了一种顺序':'One schedule only'):(zh?'还在查':'Searching')
}
