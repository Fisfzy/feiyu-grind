import type {Collection} from './definitions.js'
import {lab,type Params,pick,stop,type Text} from './lab-kit.js'
export const links=[[0,1],[1,2],[2,0],[0,3],[1,3],[2,3]] as const
export const linkKey=(i:number)=>links[i]!.map(x=>'abcd'[x]).join('')
const colors:Text[]=[['圆','Circle'],['方','Square'],['三角','Triangle'],['菱形','Diamond']]
export function walk(p:Params,t:number){
  const degrees=[0,0,0,0],used=[0,0,0,0]
  const active:number[]=[],chosen:number[]=[],conflicts:number[]=[]
  links.forEach(([u,v],i)=>{
    const kind=p[linkKey(i)]!
    if(!kind)return
    degrees[u]!++;degrees[v]!++;active.push(i)
    if(kind===2){chosen.push(i);used[u]!++;used[v]!++}
    if(p['color'+u]===p['color'+v])conflicts.push(i)
  })
  const match=(edges:number[])=>new Set(edges.flatMap(i=>[...links[i]!])).size===edges.length*2
  const paths=(i:number,seen:number[]):number[]=>{
    let best=seen
    for(const e of active){
      const [a,b]=links[e]!
      if(!seen.includes(e)&&(a===i||b===i)){
        const trial=paths(i===a?b:a,[...seen,e])
        if(trial.length>best.length)best=trial
      }
    }
    return best
  }
  // 四点六边穷举，给出可核对的见证。孤点不妨碍经过全部边。
  const trials=degrees.map((_,i)=>paths(i,[])),route=trials[p.start!]!
  const visited=[p.start!]
  for(const e of route){const [a,b]=links[e]!;visited.push(visited.at(-1)===a?b:a)}
  const best=trials.findIndex(r=>r.length===active.length)
  const odd=degrees.filter(n=>n%2===1).length,advance=Math.min(route.length,Math.floor(t*route.length/6+1e-9))
  const maximum=active.some(i=>active.some(j=>match([i,j])))?2:active.length?1:0
  return {active,chosen,conflicts,degrees,used,maximum,match:match(chosen),route,advance,odd,visited,best}
}
const label=(b:boolean,zh:boolean)=>b?(zh?'是':'Yes'):(zh?'否':'No')
const walkNote=(p:Params,t:number,zh:boolean)=>{
  const a=walk(p,t)
  if(p.mode===1)return zh?'同一条边的两端不能同色。形状相同也表示同色。':'Adjacent vertices need different colors. Equal shapes mean equal colors.'
  if(p.mode===2)return zh?'选中的两条边不能共用端点。再试能不能选到更多条。':'Selected edges cannot share a vertex. Can you include more?'
  if(!a.active.length)return zh?'图里没有边，留在起点就走完了。':'No edges. The empty trail suffices.'
  if(a.best<0)return a.odd>2?(zh?'有 4 个奇度点，只有起点和终点可以落单。':'Four odd vertices. Only the start and finish can be unpaired.'):
    (zh?'带边的部分断开了，无法一笔连通。':'Edges lie in disconnected components.')
  return a.route.length===a.active.length?(zh?'每条边经过 1 次，顶点允许再经过。':'Each edge exactly once. Vertices may repeat.'):
    (zh?'图能一笔画完，换个奇度点作起点。':'A trail exists. Try an odd-degree start or a non-isolated vertex.')
}
export const graphs:Collection={
  eulerwalk:lab({
    inline:['odd','path','bad','size'],
    cue:/欧拉路|欧拉回路|欧拉通路|一笔画|图的?着色|图的?匹配|最大匹配|完美匹配|euler(?:ian)? (?:path|circuit|trail)|graph colou?ring|graph matching|maximum matching/i,
    title:['欧拉路、着色与匹配','Euler paths, graph coloring and matching'],
    why:['4 个点两两相连，从哪个点出发能把每条边只走一次？','Four vertices are all linked to each other. Where can you start to traverse every edge exactly once?'],
    controls:[pick('mode','任务','Task',[['一笔画','Trail'],['着色','Color'],['匹配','Match']]),
      pick('start','起点','Start',Array.from('ABCD',x=>[x,x])),
      ...links.map((_,i)=>{const k=linkKey(i);return pick(k,k.toUpperCase(),k.toUpperCase(),[['无边','Absent'],['有边','Present'],['选中','Chosen']],1)}),
      ...[0,1,2,3].map(i=>pick('color'+i,'ABCD'[i]+' 的颜色','Color '+'ABCD'[i],colors,i%3))],
    duration:6,compare:['ab',0,1],
    fields:[['draw','存在一笔画法','Euler trail exists'],['odd','奇度点个数','Odd vertices'],['path','已走边数','Traversed'],['bad','同色边数','Color conflicts'],['match','匹配合法','Valid matching'],['size','最大匹配边数','Maximum matching size']],
    data:(p,t,zh)=>{const a=walk(p,t);return [label(a.best>=0,zh),a.odd,a.advance,a.conflicts.length,label(a.match,zh),a.maximum]},
    marks:()=>[stop('start','原图','Graph',0),stop('part','走到一半','Halfway',3),stop('end','结果','Result',6)],
    hint:['点边中点改图，点顶点换起点。着色时点顶点换颜色。匹配时点边选择或撤回。','Tap a midpoint to toggle an edge. Tap a vertex to change start or color. In matching mode tap edges to choose or release.'],
    note:walkNote,feedback:walkNote,
    assume:['4 个顶点的无向简单图。穷举当前起点不重复用边的最长走法，另查所有起点。匹配看不共享顶点的边。','Simple undirected graph with four vertices. Search edge-simple trails exhaustively from each start. Matching requires disjoint endpoints.'],
    source:'Levin · Euler Paths and Circuits, Coloring · MathWorld Matching',
  }),
}
