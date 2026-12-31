import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop} from './lab-kit.js'

type Simplex={at:number;vertices:number[]}
type Bar={start:number;end:number;dim:number}
// Vietoris–Rips 过滤。相同时刻先放低维单形。只算 H0、H1，三角形以上不影响它们。
export function rips(p:Params){
  const a=p.left!,b=p.right!,c=p.height!,end=Math.hypot(a+b,c)
  const points=Array.from({length:6},(_,i)=>({x:[0,a,a+b][i%3]!,y:i<3?0:c}))
  function distance(i:number,j:number){
    const u=i%3,v=j%3
    const dx=u===v?0:Math.max(u,v)===1?a:Math.min(u,v)===1?b:a+b
    return Math.hypot(dx,(i<3)===(j<3)?0:c)
  }
  const list:Simplex[]=[]
  for(let i=0;i<6;i++){
    list.push({at:0,vertices:[i]})
    for(let j=i+1;j<6;j++){
      list.push({at:distance(i,j),vertices:[i,j]})
      for(let k=j+1;k<6;k++)list.push({at:Math.max(distance(i,j),distance(i,k),distance(j,k)),vertices:[i,j,k]})
    }
  }
  list.sort((x,y)=>x.at-y.at||x.vertices.length-y.vertices.length)
  const index=new Map(list.map((v,i)=>[v.vertices.join('.'),i]))
  const columns=new Map<number,Set<number>>(),births=new Map<number,Bar>()
  for(const [i,{at,vertices}] of list.entries()){
    const col=new Set<number>()
    if(vertices.length>1)vertices.forEach((_,k)=>col.add(index.get(vertices.filter((_,j)=>j!==k).join('.'))!))
    let pivot=-1
    while(col.size){
      pivot=Math.max(...col)
      const old=columns.get(pivot)
      if(!old)break
      for(const x of old)if(col.has(x))col.delete(x);else col.add(x)
    }
    if(col.size){
      columns.set(pivot,col)
      births.get(pivot)!.end=at
    }else if(vertices.length<=2)births.set(i,{dim:vertices.length-1,start:at,end:Infinity})
  }
  const bars=[...births.values()].filter(v=>v.start<v.end)
  return {points,end,list,bars,holes:bars.filter(v=>v.dim===1)}
}
export function filtration(p:Params,t:number){
  const a=rips(p),visible=a.list.filter(s=>s.at<=t)
  const live=a.bars.filter(v=>v.start<=t&&v.end>t)
  const h0=live.filter(v=>v.dim===0).length,h1=live.length-h0
  return {...a,visible,h0,h1,edges:visible.filter(v=>v.vertices.length===2),triangles:visible.filter(v=>v.vertices.length===3)}
}
export const topology:Collection={
  persistence:lab({
    cue:/持久同调|持续同调|单纯同调|同调群|^(?:讲讲)?同调(?:怎么回事)?$|拓扑数据分析|条形码分解|persistent homology|simplicial homology|vietoris.?rips|topological data analysis/i,
    title:['单纯同调与持久同调','Simplicial and persistent homology'],
    why:['边越来越多，洞也只会越来越多吗？两条对角线补齐以后，原来的洞还在吗？','Do more edges always make more holes? What happens when diagonals complete triangles?'],
    controls:['left','right','height'].map((key,i)=>domain(ctl(key,['左宽','右宽','高度'][i]!,['Left width','Right width','Height'][i]!, .3,3,i===1?1.3:1,.1),.01,100)),
    duration:p=>Math.hypot(p.left!+p.right!,p.height!),compare:['right',1,1.3],
    fields:[['holes','一维洞数','First Betti number','',0],['pieces','连通块','Components','',0],['edges','边','Edges','',0],
      ['faces','补入三角形','Filled triangles','',0],['threshold','距离上限','Distance limit','',6]],
    inline:['holes','pieces','threshold'],
    data:(p,t)=>{const a=filtration(p,t);return [a.h1,a.h0,a.edges.length,a.triangles.length,t]},
    marks:p=>{
      const a=rips(p),events=[...new Set(a.holes.flatMap(v=>[v.start,v.end]))].sort((u,v)=>u-v)
      return [stop('start','6 个点','Six points',0),...events.map((t,i)=>stop('event'+i,'距离 '+digits(t,5),'Distance '+digits(t,5),t)),stop('end','全连通','Complete graph',a.end)]
    },
    frame:(_,t)=>'r = '+digits(t,5),
    hint:['拖距离上限，或点横条的起点、终点。对比出现的环和被三角形填掉的环。','Scrub the distance or select a bar endpoint. Compare loops with triangular fillings.'],
    note:(p,t,zh)=>{
      const a=filtration(p,t)
      return a.triangles.length?(zh?'连成三角形就补入整张面。能由这些面的边界拼出的环不算洞。':'Every clique of three gets a face. A loop that bounds a sum of faces is not a hole.'):
        (zh?'两点的距离不超过 r 就连边。还没有三角形时，一条边接通两个分块，或者合上一条环。':'Join pairs within r. Before triangles, each edge merges components or closes a cycle.')
    },
    assume:['6 点欧氏距离，Vietoris–Rips，系数 F₂。按边长阈值加单形，用边界矩阵约化算 H₀ 与 H₁。横条含出生点、不含死亡点。','Six Euclidean points, Vietoris–Rips edge threshold. Reduce boundaries over F₂ for H₀ and H₁. Intervals include birth and exclude death.'],
    caption:['填色的三角形表示面。相交的边不会凭空增加顶点。横条标出洞存在的距离范围。','Filled triangles are faces. Edge crossings add no vertices. Bars mark the lifetimes of loops.'],
    source:'GUDHI Rips complex · Dey, Persistence algorithms, boundary reduction',
  }),
}
