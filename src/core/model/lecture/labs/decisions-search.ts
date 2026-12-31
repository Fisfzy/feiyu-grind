import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,tex,type Text} from './lab-kit.js'
import {completion,film,ints,type Page} from './step-film.js'

type NodeCost={id:number;g:number;h:number;path:number[]}
type Search=Page&{frontier:NodeCost[];path:number[];done:number[];winner:NodeCost|null}
export function mapEdges(p:Params){
  return [[0,1,p.sa!],[0,2,p.sb!],[1,3,p.ag!],[2,3,p.bg!]] as const
}
export function searchA(p:Params){
  const h=[0,p.ha!,p.hb!,0],done:number[]=[],steps:Search[]=[]
  let frontier:NodeCost[]=[{id:0,g:0,h:0,path:[0]}]
  const order=(a:NodeCost,b:NodeCost)=>(a.g+a.h)-(b.g+b.h)||a.id-b.id
  function add(path:number[],line:Text,mark?:Page['mark'],winner:NodeCost|null=null){
    steps.push({path,line,done:done.slice(),frontier:[...frontier].sort(order),winner,...(mark?{mark}:{})})
  }
  add([0],['每次取出已走代价加剩余估计最小的点。到达目标并取出时才结束。','Pop the smallest cost plus estimate. Stop only when the goal is popped.'])
  while(frontier.length){
    frontier.sort(order)
    const cur=frontier.shift()!
    done.push(cur.id)
    if(cur.id===3){
      const best=Math.min(p.sa!+p.ag!,p.sb!+p.bg!)
      add(cur.path,cur.g>best?
        ['小路的剩余代价被高估了。先取出的目标比另一条路贵。','Overestimating the cheaper route made this goal come out before a cheaper path.']:
        p.ha!>p.ag!||p.hb!>p.bg!?
          ['这次虽有高估，仍取到了最短路。高估会失去保证，未必每次选错。','An estimate overshoots but this result is optimal. Overestimating removes a guarantee, not necessarily the optimum.']:
          ['两条支路都没高估，取出目标时这条路的代价最小。','Neither branch estimate overstates the cost. This goal has minimum cost.'],completion('取出目标','Pop goal'),cur)
      break
    }
    for(const [from,to,cost] of mapEdges(p)){
      if(from!==cur.id)continue
      const g=cur.g+cost,old=frontier.find(v=>v.id===to)
      if(!old||g<old.g){
        frontier=frontier.filter(v=>v.id!==to)
        frontier.push({id:to,g,h:h[to]!,path:[...cur.path,to]})
      }
    }
    add(cur.path,cur.id===0?['把 A、B 放进候选。横着读每一项，已走加估计。','A and B enter the frontier. Read each score as cost plus estimate.']:
      ['把经此支路能达到的目标代价放回候选。已有更低代价就保留它。','Put the goal cost through this branch on the frontier. Keep an existing lower cost.'],
      done.length===1?['open','候选','Frontier']:done.length===2?['found','发现目标','Find goal']:undefined)
  }
  return steps
}
export const astarFilm=film(searchA)

type Result=Page&{at:number;seen:number[];skip:number[];mins:(number|null)[];alpha:number|null;best:number|null}
export const payoffs=(p:Params)=>ints(6).map(j=>p['leaf'+j]!)
export function game(p:Params){
  const leaves=payoffs(p),seen:number[]=[],skip:number[]=[],rows:Result[]=[],mins:(number|null)[]=[null,null]
  let alpha:number|null=null,best:number|null=null
  function step(at:number,line:Text,mark?:Page['mark']){
    rows.push({at,seen:seen.slice(),skip:skip.slice(),mins:mins.slice(),alpha,best,line,...(mark?{mark}:{})})
  }
  step(-1,['上层选大，下一层对手选小。数字是上层的收益。','The root maximizes its payoff. The opponent minimizes it.'])
  for(const branch of [0,1]){
    const order=ints(3,3*branch)
    if(p.reverse)order.reverse()
    let value=Infinity
    for(const [j,k] of order.entries()){
      seen.push(k)
      value=Math.min(value,leaves[k]!)
      mins[branch]=value
      if(p.prune&&j<2&&alpha!==null&&value<=alpha){
        skip.push(...order.slice(j+1))
        step(k,['对手能把右枝压到左枝保底值以内，再看只会持平或更小。','The opponent can hold this branch to the current guarantee or less. More leaves cannot raise its minimum.'],['skip','剪枝','Prune'])
        break
      }
      step(k,['对手在已经看到的叶子里，保留最小的收益。','The minimizing player keeps the smallest payoff seen here.'])
    }
    if(alpha===null||value>alpha){alpha=value;best=branch}
    step(-1,branch===0?['左枝已全看完。上层至少能拿到这个值。','With all left leaves examined the root can guarantee this value.']:
      ['上层选能保证更大收益的一枝。被剪的一枝只需知道上界。','Take the better guarantee. A cut branch only needs an upper bound.'],
      branch===0?['left','左侧保底','Left bound']:completion('落子','Choose'))
  }
  return rows
}
export const gameFilm=film(game)
const cost=(key:string,name:string,init:number)=>domain(ctl(key,name,name,0,12,init,.5),0,1e5,'nonnegative edge costs and heuristic estimates on this graph')
export const gameTree:Collection={
  astar:lab({
    inline:['path','cost','next'],
    title:['A* 搜索与启发函数','A* search and heuristics'],
    cue:/\bA\s*\*(?!\s*\d)|\bA[- ]star search|A星(?:搜索|算法|寻路)|启发式搜索|启发函数|heuristic search/i,
    why:['把估计代价调大，A* 会不会更快找到更贵的路？','Can a larger estimate make A* stop on a more expensive route?'],
    controls:[cost('sa','S → A',2),cost('ag','A → G',2),cost('sb','S → B',1),cost('bg','B → G',6),cost('ha','h(A)',8),cost('hb','h(B)',5)],
    ...astarFilm.clock,compare:['ha',2,8],
    fields:[['path','刚取出','Popped path'],['cost','目标代价','Goal cost'],['next','候选最小分','Next score']],
    data:(p,t)=>{
      const a=astarFilm.at(p,t).now,s=a.frontier[0]
      return [a.done.length?a.path.map(k=>'SABG'[k]).join(' → '):'—',a.winner?.g??'—',s&&!a.winner?fmt(s.g+s.h,5):'—']
    },
    hint:['上下拖 A 的估计。先发现目标时别停，等它从候选中被取出。','Drag the estimate at A. Keep going after discovery until the goal is popped.'],
    assume:['4 点有向图，边非负，起点与终点估计为 0。并列先 A 再 B 再 G。图中距离不代表代价。','Directed diamond with nonnegative costs, zero start and goal estimates. Ties prefer A, B, G in that order. Distances are schematic.'],
    math:[tex`f(v)=g(v)+h(v)`],source:'UC Berkeley CS188 1.4, Informed Search.',
  }),
  minimax:lab({
    inline:['seen','skip','value'],
    title:['Minimax 与 α–β 剪枝','Minimax and alpha-beta pruning'],
    cue:/\bminimax\b|极小化极大|极大极小|最大最小搜索|博弈树|α\s*[-–]?\s*β\s*剪枝|alpha[- ]beta pruning|game trees?/i,
    why:['对手还剩 2 个选择没看，就能确定自己该走哪边吗？','Can we choose a move with two of the opponent’s replies still unseen?'],
    controls:[...[4,8,6,2,7,9].map((n,j)=>domain(ctl('leaf'+j,'叶 '+(j+1),'Leaf '+(j+1),-10,10,n,1,'',true),-9999,9999,'integer leaf payoffs within four digits')),
      pick('prune','搜索','Search',[['全看','Full'],['剪枝','Prune']],1),pick('reverse','叶子顺序','Leaf order',[['从左','Left first'],['从右','Right first']])],
    ...gameFilm.clock,speed:1.8,compare:['prune',0,1],
    fields:[['seen','读过的叶子','Visited'],['skip','跳过的叶子','Skipped'],['value','上层保底','Root bound']],
    data:(p,t)=>{const a=gameFilm.at(p,t).now;return [a.seen.length,a.skip.length,a.alpha??'—']},
    hint:['上下拖叶子改分，换成从右读。核对最终结果和实际看过的片数。','Drag a payoff and reverse the leaf order. Compare the final move and leaves visited.'],
    assume:['两层零和、完全信息博弈。上层先看左枝，同分选左。只调整各枝内部读取顺序。','Two-level perfect-information zero-sum tree. Left root action first, left wins ties. Only the order within branches changes.'],
    math:[tex`V=\max_i\min_j v_{ij}`],source:'UC Berkeley CS188 3.2, Minimax and Alpha-Beta Pruning.',
  }),
}
