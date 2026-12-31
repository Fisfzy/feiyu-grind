import type {Collection} from './definitions.js'
import {lab,type Params,pick,stop} from './lab-kit.js'

const id='01234'
const product=(s:string,t:string)=>[...t].map(k=>s[+k]).join('')
const inverse=(s:string)=>[...id].map(k=>s.indexOf(k)).join('')
function generate(gens:string[]){
  const list=[id],seen=new Set(list)
  for(const g of list)for(const h of gens){
    const v=product(g,h)
    if(!seen.has(v)){seen.add(v);list.push(v)}
  }
  return list
}
// 只缓存本页预先规定的两个置换群，不把学生操作作为缓存键。
const cache=new Map<boolean,{group:string[];orders:number[]}>()
export function series(unity:boolean){
  const known=cache.get(unity)
  if(known)return known
  const group=generate(unity?['02413']:['12340','01243']),orders=[group.length]
  let a=group
  for(let d=0;d<5&&a.length>1;d++){
    const derived=new Set<string>()
    const inv=a.map(inverse)
    for(let i=0;i<a.length;i++)for(let j=0;j<a.length;j++)
      derived.add(product(product(a[i]!,a[j]!),product(inv[i]!,inv[j]!)))
    const sub=generate([...derived])
    orders.push(sub.length)
    if(a.length===sub.length)break
    a=sub
  }
  const value={group,orders}
  cache.set(unity,value)
  return value
}
function bisect(a:number,b:number){
  const f=(x:number)=>x**5-4*x+2
  for(let j=0;j<56;j++){
    const x=(a+b)/2
    if(f(x)*f(a)<=0)b=x
    else a=x
  }
  return (a+b)/2
}
export function roots(unity:boolean){
  if(unity)return [...id].map((_,j)=>({x:Math.cos(2*Math.PI*j/5),y:Math.sin(2*Math.PI*j/5)}))
  const r=[bisect(-2,-1),bisect(0,.8),bisect(1,2)]
  const x=-r.reduce((s,v)=>s+v,0)/2,y=Math.sqrt(-2/r.reduce((s,v)=>s*v,1)-x*x)
  return [...r.map(x=>({x,y:0})),{x,y},{x,y:-y}]
}
export function permutations(p:Params,t:number){
  const unity=!!p.unity,{group,orders}=series(unity)
  const map=p.operation===0?unity?'04321':'01243':p.operation===1?unity?'02413':'12340':id
  let perm=id
  for(let k=0;k<Math.min(5,Math.floor(t));k++)perm=product(map,perm)
  return {perm,map,points:roots(unity),orders,n:group.length,solvable:orders.at(-1)===1,fixed:[...perm].filter((v,i)=>+v===i).length}
}
export const galois:Collection={
  quintic:lab({
    cue:/五次方程|一般五次|根式可解|伽罗(?:瓦|华)群|伽罗(?:瓦|华)理论|galois (?:theory|group)|quintic|solvability by radicals/i,
    title:['五次方程与伽罗瓦群','Quintic equations and Galois groups'],
    why:['一般五次方程没有统一的根式解法，这张复平面上还能找到几个根？','Without a general formula by radicals, how many roots can a quintic have in the complex plane?'],
    controls:[pick('unity','多项式','Polynomial',[['含一次项','With linear term'],['单位根','Roots of unity']]),
      pick('operation','根的置换','Permutation',[['取共轭','Conjugate'],['循环生成元','Cycle generator'],['恒等','Identity']])],
    duration:7,compare:['unity',1,0],
    fields:[['fixed','不动的根','Fixed roots','',0],['size','伽罗瓦群阶','Group order','',0],['series','导出列阶数','Derived orders'],['radicals','根式可解','Solvable by radicals']],
    inline:['fixed','series','radicals'],
    data:(p,t,zh)=>{const a=permutations(p,t);return [a.fixed,a.n,a.orders.join(' → '),a.solvable?zh?'是':'Yes':zh?'否':'No']},
    marks:()=>[stop('start','根的位置','Roots',0),stop('once','做一次','Apply once',1),stop('twice','做两次','Twice',2),stop('cycle','做五次','Five times',5),stop('end','检验群','Check group',7)],
    frame:(_,t,zh)=>t>=6?zh?'导出列':'Derived series':(zh?'置换次数 ':'Applications ')+Math.floor(t),
    hint:['点共轭和生成元，在复平面跟踪编号。对照 2 个有 5 个根的方程，查导出子群何时缩到恒等。','Apply conjugation and a generator to labels. Compare two sets of five roots and the derived subgroup orders.'],
    note:(p,_t,zh)=>p.unity?(zh?'单位根的编号乘 2 再模 5，得到 4 阶循环群。导出子群只剩恒等。':'Doubling indices modulo 5 generates a cyclic group of order four. Its derived subgroup is trivial.'):
      (zh?'2 的 Eisenstein 判别给出不可约性。群含 5 循环，共轭只交换 2 个根。它们生成 S₅，导出列停在 A₅。':'Eisenstein at 2 gives irreducibility. A 5-cycle and conjugation swapping two roots generate S₅. Its derived series stabilizes at A₅.'),
    assume:['在有理数域上。根的位置用二分、韦达关系或单位根求。群的生成元来自代数论证，不从近似坐标猜。编号按循环约定，交换子子群逐次枚举。','Over the rationals. Roots by bisection and Vieta or roots of unity. Generators follow from algebra, not approximate distances. Enumerate commutator subgroups.'],
    caption:['点的位置是数值根。下排是每个根被送往的编号，根没有沿线运动。','Dots approximate roots. Lower indices give images under a permutation, not a path in space.'],
    source:'Columbia University, Abstract Algebra lecture 20 · Galois theory and quintics',
  }),
}
