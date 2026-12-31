import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params, Text } from './lab-kit.js'
import { ctl, lab, pick } from './lab-kit.js'
import { completion,film, ints, type Page } from './step-film.js'

export const vertices=['S','A','B','T']
export const namePath=(ids:number[])=>ids.map(i=>vertices[i]).join(' → ')
const pairs=[[0,1],[0,2],[2,1],[1,3],[2,3]] as const
const keys=['sa','sb','ba','atCost','bt']
export function edges(p:Params) {
  return pairs.map(([u,v],i)=>({u,v,key:keys[i]!,weight:p[keys[i]!]!,id:i}))
}
type Edge=ReturnType<typeof edges>[number]
function controls(init:number[],allowNegative:boolean) {
  return edges(Object.fromEntries(keys.map((key,i)=>[key,init[i]!]))).map(({u,v,key,weight})=>{
    const pair=vertices[u]+(allowNegative?'→':'–')+vertices[v]
    return domain(ctl(key,'边权 '+pair,'Cost '+pair,allowNegative?-10:0,16,weight,.25),allowNegative?-1e6:0,1e6,
      allowNegative?'finite signed cost in this acyclic graph':'nonnegative cost for comparison with undirected shortest walks')
  })
}

// 独立验算。4 个点的图只有少数简单路径，逐条枚举，不借用待查算法的前驱表。
export function shortest(graph:Edge[],directed:boolean) {
  let best={cost:Infinity,path:[] as number[],ids:[] as number[]}
  function go(u:number,cost:number,path:number[],ids:number[]){
    if(u===3){if(cost<best.cost)best={cost,path,ids};return}
    for(const edge of graph){
      const to=edge.u===u?edge.v:!directed&&edge.v===u?edge.u:-1
      if(to>=0&&!path.includes(to))go(to,cost+edge.weight,[...path,to],[...ids,edge.id])
    }
  }
  go(0,0,[0],[])
  return best
}
type DPage = Page & {dist:number[];done:number[];edge:number;changed:boolean;missed:boolean;parent:number[];finish:boolean}
export function dijkstraSteps(p:Params) {
  const graph=edges(p),dist=[0,Infinity,Infinity,Infinity],parent=[-1,-1,-1,-1],done:number[]=[],out:DPage[]=[]
  let missed=false
  function emit(line:Text,edge=-1,changed=false,mark?:Page['mark'],finish=false){
    out.push({dist:[...dist],done:[...done],edge,changed,missed,parent:[...parent],line,finish,...(mark?{mark}:{})})
  }
  emit(['起点 S 的距离为 0，其他点还不知道。','Only S has a known distance, zero.'])
  while(done.length<4){
    const u=ints(4).filter(v=>!done.includes(v)).sort((a,b)=>dist[a]!-dist[b]!)[0]!
    done.push(u)
    emit([`暂定距离最小的是 ${vertices[u]}，把它定下来。`,`Settle ${vertices[u]}, the smallest tentative distance.`],-1,false,
      done.length===2?['second','第 2 个定点','Next settled']:undefined)
    for(const e of graph.filter(edge=>edge.u===u)){
      const d=dist[u]!+e.weight,improved=d<dist[e.v]!,locked=done.includes(e.v)
      const pair=vertices[u]+' → '+vertices[e.v]
      if(improved&&!locked){dist[e.v]=d;parent[e.v]=u}
      if(improved&&locked)missed=true
      const line:Text=improved&&locked?[`${pair} 能缩短距离，可终点已经定下，算法不会回去改。`,
        `${pair} would shorten a settled distance. This algorithm ignores it.`]:
        improved?[`走 ${pair} 更近，更新终点。`,`${pair} is cheaper. Update the distance.`]:
        [`走 ${pair} 没有更近。`,`${pair} offers no improvement.`]
      emit(line,e.id,improved&&!locked,e.id===2?['cross','检查 B → A','Check B → A']:undefined)
    }
  }
  const check=shortest(graph,true)
  const wrong=check.cost<dist[3]!-1e-10
  emit(wrong?['负边让已定的点出现更短的走法。虚线逐条核算。','A negative edge improved a settled node. Dashes show the checked shortest path.']:
    graph.some(e=>e.weight<0)?['这次到 T 的数碰巧相同。有负边就不能依赖定点规则。','The distance to T happens to match. Negative edges void the guarantee.']:
      ['边权非负。定下的距离之后不会变小。','With nonnegative costs, settled distances cannot decrease.'],
    -1,false,completion('核对路径','Check paths'),true)
  return out
}
export const dijkstraFilm=film(dijkstraSteps)

type TreePage=Page&{picked:number[];used:number[];edge:number;rejected:boolean;cost:number;finish:boolean}
export function spanning(p:Params){
  const graph=edges(p),picked:number[]=[],used=[0],out:TreePage[]=[]
  const labels=ints(4)
  let cost=0
  const snap=(edge:number,rejected:boolean,line:Text,mark?:Page['mark'],finish=false)=>
    out.push({picked:[...picked],used:[...used],edge,rejected,cost,finish,line,...(mark?{mark}:{})})
  snap(-1,false,p.method?['按边权从小到大试。','Try edges from lowest cost to highest.']:['从 S 开始，每次接入 1 个新点。','Start at S and grow by one vertex.'])
  while(picked.length<3){
    const e=graph.filter(e=>!picked.includes(e.id)&&(p.method||used.includes(e.u)!==used.includes(e.v)))
      .sort((a,b)=>a.weight-b.weight||a.id-b.id)[0]!
    const u=labels[e.u]!,v=labels[e.v]!,name=vertices[e.u]+'–'+vertices[e.v]
    if(u===v) {
      snap(e.id,true,[`${name} 两端已经相连，再加会成环。`,`${name} would close a cycle. Skip it.`])
      graph.splice(graph.indexOf(e),1)
      continue
    }
    picked.push(e.id)
    for(const i of ints(4))if(labels[i]===v)labels[i]=u
    for(const i of [e.u,e.v])if(!used.includes(i))used.push(i)
    cost+=e.weight
    snap(e.id,false,[`选 ${name}，总边权增加 ${e.weight}。`,`Add ${name} at cost ${e.weight}.`],
      picked.length===1?['first','选第 1 条边','First edge']:picked.length===3?['tree','连好 4 个点','All connected']:undefined)
  }
  snap(-1,false,['连通所有点的总价最小。虚线只问 S 到 T 哪条路最短。','Minimize total cost to connect all vertices. Dashes minimize just the S to T trip.'],completion('比较 S 到 T','Compare S to T'),true)
  return out
}
export const treeRoad=film(spanning)
export const graphModels:Collection={
  dijkstra:lab({
    cue:/dijkstra|迪杰斯特拉|狄克斯特拉|最短路(?:径)?(?:算法|问题)?/i,
    title:['Dijkstra 最短路','Dijkstra shortest paths'],
    why:['已经定下来的距离，后来还能更小吗？','Can a settled distance become smaller later?'],
    controls:controls([2,5,-4,2,5],true),compare:['ba',1,-4],...dijkstraFilm.clock,inline:['settled','tentative','best','path'],
    fields:[['settled','已定点','Settled'],['tentative','算法到 T','Algorithm to T'],['best','核对到 T','Checked to T'],['path','最短路','Shortest path']],
    data:(p,t)=>{
      const a=dijkstraFilm.at(p,t).now,b=shortest(edges(p),true)
      return [a.done.map(i=>vertices[i]).join(' ')||'—',Number.isFinite(a.dist[3])?a.dist[3]!:'∞',a.finish?b.cost:'—',a.finish?namePath(b.path):'—']
    },
    hint:['上下拖 B → A 的边权，把负数改成正数再核对。','Drag the B → A weight vertically and replace it with a positive value.'],
    assume:['有向无环图，边权同单位。定点版 Dijkstra 只保证非负边正确。有负边时演示错误风险，另枚举全部 S 到 T 的路径核对。','Weighted DAG. Dijkstra settles each vertex once. With negative edges this is a cautionary trace only. Check all S to T paths separately.'],
    math:['d(v)\\gets\\min(d(v),d(u)+w_{uv})'],source:'Princeton Algorithms §4.4 · Dijkstra with settled vertices',
  }),
  spanning:lab({
    cue:/最小(?:代价)?生成树|克鲁斯卡尔|普里姆算法|minimum spanning tree|\b(?:prim|kruskal|MST)\b/i,
    title:['最小生成树 · Prim 与 Kruskal','Minimum spanning tree · Prim and Kruskal'],
    why:['把 4 个点都连起来最便宜，沿树从 S 到 T 也一定最近吗？','Does the cheapest network also give the shortest S to T trip?'],
    controls:[pick('method','算法','Method',[['Prim','Prim'],['Kruskal','Kruskal']]),...controls([4,7,3,4,2],false)],
    compare:['method',1,0],...treeRoad.clock,inline:['cost','treePath','edges','best'],
    fields:[['cost','已选边总价','Tree cost so far'],['treePath','树上 S 到 T','S to T on tree'],['best','全图最短路长','Graph distance'],['edges','选边顺序','Selected edges']],
    data:(p,t)=>{
      const a=treeRoad.at(p,t).now,e=edges(p)
      return [a.cost,a.picked.length===3?shortest(e.filter(g=>a.picked.includes(g.id)),false).cost:'—',
        a.finish?shortest(e,false).cost:'—',a.picked.map(id=>vertices[e[id]!.u]+'–'+vertices[e[id]!.v]).join(' ')||'—']
    },
    hint:['拖动边上的价格，看看哪条边会被换掉。','Drag an edge cost and watch which edge gets replaced.'],
    assume:['无向连通图，非负边权，便于比较两点的最短路。Prim 从 S 出发。相等时按 SA、SB、BA、AT、BT 顺序。','Connected undirected graph. Nonnegative costs for path comparison. Prim starts at S. Break ties in SA, SB, BA, AT, BT order.'],
    math:['\\min_{T\\text{ spanning tree}}\\sum_{e\\in T} w_e'],source:'Princeton Algorithms §4.3 · Minimum Spanning Trees',
  }),
}
