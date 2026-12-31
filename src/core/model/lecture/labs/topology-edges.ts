import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {ints} from './step-film.js'

export const edgeID=(a:number,b:number)=>Math.max(a,b)*(Math.max(a,b)-1)/2+Math.min(a,b)
const neighbors=(n:number,v:number)=>ints(n).filter(k=>k!==v)
const pairs=(n:number)=>n*(n-1)/2
export function party(p:Params){
  const n=5+p.six!,v=p.pivot?p.pivot-1:n-1,around=neighbors(n,v)
  const red=(a:number,b:number)=>!!(p.pattern! & (1<<edgeID(a,b)))
  const friends=around.filter(i=>red(v,i)),others=around.filter(i=>!red(v,i)),major=friends.length>=others.length?friends:others
  const edges=ints(n).flatMap(b=>ints(b).map(a=>({a,b,red:red(a,b),index:edgeID(a,b)})))
  const triangles:number[][]=[]
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++)
    if(red(i,j)===red(j,k)&&red(j,k)===red(k,i))triangles.push([i,j,k])
  const same=pairs(friends.length)+pairs(others.length)
  // 优先展示从枢纽选出的三个同色邻居给出的见证。
  let witness:number[]=[]
  if(major.length>=3){
    const abc=major.slice(0,3)
    witness=triangles.find(row=>row.includes(v)&&row.every(x=>x===v||abc.includes(x)))??abc
  }else witness=triangles[0]??[]
  return {edges,n,v,around,red,friends,others,major,witness,triangles,same}
}

export const lanes=[[0,1],[0,2],[1,3],[2,3],[1,2]] as const
const paths=[[1,5,4],[1,3],[2,4],[2,-5,3]]
export function flows(p:Params,t:number){
  const cap=['sa','sb','at','bt','ab'].map(k=>p[k]!),values=cap.map(()=>0)
  const order=p.cross?[0,1,2,3]:[1,2,0,3],stage=Math.min(4,Math.floor(t))
  const steps=order.map((ix,j)=>{
    const path=paths[ix]!,supply=path.map(edge=>edge<0?values[-edge-1]!:cap[edge-1]!-values[edge-1]!)
    const add=Math.max(0,Math.min(...supply))
    if(j<stage)for(const edge of path){
      const i=Math.abs(edge)-1
      values[i]=values[i]!+Math.sign(edge)*add
    }
    return {path,add}
  })
  const cuts=ints(4).map(mask=>{
    const S=[true,!!(mask&1),!!(mask&2),false]
    const edges=lanes.map(([u,v])=>S[u]&&!S[v])
    return {S,edges,size:edges.reduce((s,e,i)=>s+(e?cap[i]!:0),0)}
  })
  const cut=cuts.reduce((a,b)=>a.size<b.size?a:b)
  return {cap,values,stage,last:steps[stage-1],cut,cuts,total:values[0]!+values[1]!}
}

export const combinatorics:Collection={
  party:lab({
    cue:/拉姆齐|拉姆赛定理|鸽巢原理|抽屉原理|鸽笼原理|生成函数(?:计数|与|怎么|$)|组合生成函数|Ramsey(?: theory| number| theorem|'s)|pigeonhole principle|(?:ordinary )?generating function/i,
    title:['拉姆齐定理、鸽笼原理与生成函数','Ramsey theory, pigeonhole principle and generating functions'],
    why:['每对人之间的线随你涂两种颜色。5 个人可以没有同色三角形，6 个人还能吗？','Color every pair with one of two colors. Five people can avoid a monochromatic triangle. Can six?'],
    controls:[pick('six','人数','People',[['5 人','Five'],['6 人','Six']],1),
      pick('pivot','从谁开始','Start at',[['末位','Last'],...ints(5).map(i=>[String.fromCharCode(65+i),String.fromCharCode(65+i)] as [string,string])]),
      ctl('pattern','配色编号','Coloring index',0,32767,3685,1,'',true)],
    duration:4,compare:['six',0,1],
    fields:[['tri','同色三角形','Single-color triangles'],['red','实线邻居','Solid neighbors'],['blue','虚线邻居','Dashed neighbors'],['coeff','同类邻居对数','Same-color neighbor pairs']],
    inline:['tri','coeff'],
    data:(p,t)=>{const a=party(p);return[t===4?a.triangles.length:'—',a.friends.length,a.others.length,a.same]},
    marks:()=>[stop('all','全部连线','All edges',0),stop('split','分两类','Two bins',1),stop('pick','同色邻居','Common color',2),stop('end','找三角形','Triangles',4)],
    hint:['点一个人，再点下面的连线名换色。把人数从 5 加到 6，试着拆掉所有同色三角形。','Pick a person. Tap a pair below to switch its color. Try removing all single-color triangles with five then six people.'],
    note:(p,_t,zh)=>p.six?(zh?'5 条线分 2 色，至少 3 条同色。三个邻居之间有这种颜色就和中心成三角形，否则他们自己成另一色。':'Among five edges at least three match. Either a pair of their endpoints completes a triangle with the center, or all three pairwise links use the other color.'):
      zh?'4 条线可以各分 2 条。沿五边形用一种颜色、对角线用另一种，就没有同色三角形。':'Four lines can split equally. Color the pentagon one way and all its diagonals the other to avoid a matching triangle.',
    assume:['完全图，无向边。每条边用 1 位选色。r 与 b 为起点的两色边数。生成函数中 x² 系数数出同色邻居对，三角形另逐一枚举。','Complete undirected graph. One bit per edge. r and b count the two colors at the pivot. The x² coefficient counts same-color neighbor pairs. Triangles enumerated separately.'],
    math:[tex`[x^2]\big((1+x)^r+(1+x)^b\big)=\binom r2+\binom b2`,tex`R(3,3)=6`],
    source:'Ohio State Ximera · Ramsey Theory · Yale CS, Generating Functions',
  }),
  maxflow:lab({
    cue:/最大流|最小割|网络流|增广路|network flow|福特.{0,2}富尔克森|残量网络|max(?:imum)?.flow|min(?:imum)?.cut|Ford.Fulkerson|residual network/i,
    title:['网络流与最大流最小割','Network flow, max flow and min cut'],
    why:['第一步把中间那条边用满，后面还能收回它，改走两条路吗？','If the first path fills the middle edge, can we undo that choice and use two routes instead?'],
    controls:[pick('cross','先走哪条路','First route',[['直走','Direct'],['过中间','Cross']],1),...['sa','sb','at','bt','ab'].map(k=>
      domain(ctl(k,k.toUpperCase()+' 容量',k.toUpperCase()+' capacity',0,10,1,.5),0,1e9,'nonnegative edge capacities'))],
    duration:5,compare:['cross',0,1],
    inline:['flow','ab','min'],
    fields:[['flow','总流量','Total flow'],['ab','中间边流量','Middle flow'],['min','最小割容量','Min cut']],
    data:(p,t)=>{const a=flows(p,t);return[a.total,a.values[4]!,t===5?a.cut.size:'—']},
    marks:()=>[stop('start','容量','Capacities',0),stop('first','第一条路','First path',1),stop('direct','试完正向','Forward paths',3),
      stop('reverse','试反向','Reverse edge',4),stop('end','核对割','Check cut',5)],
    frame:(_p,t)=>Math.floor(t)+' / 5',
    hint:['换第一条路。点边上的数，给这条边加 1 单位容量。看 B 到 A 的回退能腾出多少空间。','Change the first route. Tap a capacity to add one unit. Watch the B to A cancellation.'],
    note:(_p,t,zh)=>t<5?(zh?'分子为流量，分母为容量。反向边表示撤销原来从 A 到 B 的一部分流量。':'Labels are flow over capacity. A reverse step cancels flow previously sent from A to B.'):
      zh?'列出 4 种割，最小容量等于此时流量，任何路都不能再增加总量。':'The smallest of four cuts equals the total flow. No path can raise it further.',
    assume:['固定四点五条有向边，非负容量，流量用同一单位。按所选顺序检查本图的 4 条简单路径含残量反向。','Fixed four-node five-edge directed graph. Nonnegative capacities in a common unit. Check four simple paths in the chosen order, including residual cancellation.'],
    math:[tex`c_f(u,v)=c(u,v)-f(u,v),\quad c_f(v,u)=f(u,v)`,tex`\max|f|=\min_S c(S,\bar S)`],
    source:'MIT 6.854 · Network Flows and Max-Flow Min-Cut',
  }),
}
