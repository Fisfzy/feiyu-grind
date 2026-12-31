import type { Collection } from './definitions.js'
import type { Params, Text } from './lab-kit.js'
import { ctl, lab, pick } from './lab-kit.js'
import type { Page } from './step-film.js'
import { completion, film, ints } from './step-film.js'
import { linearModels } from './structures-linear.js'
import { treeModels } from './structures-tree.js'

// C06. 合并集合改一条根指针。压缩只把已经属于这棵树的节点改指向它的根。
export const joins=[[0,1],[2,3],[4,5],[6,7],[0,2],[4,6],[0,4]] as const
export function ancestors(parent:number[],key:number) {
  const path=[key]
  while(parent[key]!==key) {
    key=parent[key]!
    path.push(key)
  }
  return path
}
export const roots=(parent:number[])=>parent.map((_,i)=>ancestors(parent,i).at(-1)!)
type UFPage=Page & {parent:number[];path:number[];hops:number;used:number;stage:'join'|'find'|'compress'|'again'}
export function unionSteps(p:Params):UFPage[] {
  const parent=ints(8), sizes=Array<number>(8).fill(1), events:UFPage[]=[]
  let used=0, hops=0
  function snap(stage:UFPage['stage'],path:number[],line:Text,mark?:Page['mark']){
    events.push({stage,parent:[...parent],path,used,hops,line,...(mark?{mark}:{})})
  }
  snap('join',[],['每个点自成一组。','Each node starts in its own set.'])
  for(const [x,y] of joins.slice(0,p.joins)) {
    let a=ancestors(parent,x).at(-1)!,b=ancestors(parent,y).at(-1)!
    if(sizes[a]!<sizes[b]!) [a,b]=[b,a]
    parent[b]=a;sizes[a]=sizes[a]!+sizes[b]!;used++
    snap('join',[b,a],[`根 ${b} 接到根 ${a}。这一组有 ${sizes[a]} 个点。`,`Link root ${b} to root ${a}. Its set has ${sizes[a]} nodes.`])
  }
  const path=ancestors(parent,p.key!),root=path.at(-1)!
  snap('find',[p.key!],[`从 ${p.key} 出发，沿父指针找根。`,`Start at ${p.key} and follow parents to the root.`],['before','沿指针找','Find'])
  for(const n of path.slice(1)) {
    hops++
    snap('find',path.slice(0,hops+1),[`走到 ${n}。`,`Visit ${n}.`])
  }
  snap('find',path,[`根是 ${root}，走了 ${hops} 条边。`,`Root ${root}, reached in ${hops} hops.`],['root','找到根','Root found'])
  if(p.compress) for(const n of path.slice(0,-2)) {
    parent[n]=root
    snap('compress',[n,root],[`${n} 直接指向 ${root}。它原来就属于这个集合。`,
      `Point ${n} straight to ${root}. It was already in this set.`])
  }
  const again=ancestors(parent,p.key!)
  snap('again',again,[`再从 ${p.key} 找 ${root}，走 ${again.length-1} 条边。组员没变。`,
    `Find ${root} again from ${p.key} in ${again.length-1} hops. Membership is unchanged.`],completion('再找一次','Find again'))
  return events
}
export const unionFilm=film(unionSteps)
export const models:Collection={
  ...treeModels,...linearModels,
  disjoint:lab({
    cue:/并查集|不相交集合|路径压缩|加权快速合并|union[- ]find|disjoint[- ]set|path compression/i,
    title:['并查集 · 合并与路径压缩','Union–find and path compression'],
    why:['把 7 直接接到根，原来和它在一组的点会少吗？','If 7 points straight to the root, does its set lose any members?'],
    controls:[pick('compress','找完后','After find',[['保留原指针','Keep parents'],['压缩路径','Compress path']],1),
      ctl('joins','合并几次','Unions',0,7,7,1,'',true),ctl('key','从哪点找','Starting node',0,7,7,1,'',true)],
    compare:['compress',0,1],...unionFilm.clock,inline:['sets','members','before','distance'],
    fields:[['sets','组数','Sets'],['before','首次经过的边','First hops'],['distance','现在到根的边数','Current hops'],['members','同组编号','Same set']],
    data:(p,t)=>{
      const a=unionFilm.at(p,t).now,r=roots(a.parent)
      return [new Set(r).size,a.hops,ancestors(a.parent,p.key!).length-1,ints(8).filter(i=>r[i]===r[p.key!]).join(' ')]
    },
    hint:['点一个编号再找它的根。对比压缩前后，下面哪几个编号换组了？','Tap a node. Compare the members before and after compression. Did any change sets?'],
    assume:['并查集（union–find），8 个点，按 01、23、45、67、02、46、04 合并。小树接大树，同样大时右接左。只压缩查询走过的路径。','Eight nodes. Union 01, 23, 45, 67, 02, 46, 04 by size. Attach right to left on ties. Only the queried path is compressed.'],
    source:'Sedgewick & Wayne · Algorithms §1.5 · WeightedQuickUnionPathCompressionUF',
  }),
}
