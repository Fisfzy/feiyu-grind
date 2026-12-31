import type { Params } from './lab-kit.js'
import { ints } from './step-film.js'

// C37. 7 个样本，0–6 次多项式投影。重正交化两遍，避免正规方程放大误差。
type Sample={x:number;y:number}
export function polynomial(p:Params,t:number){
  const deg=Math.floor(t),training=ints(7,-3).map((x,i)=>({x,y:x*x+p.noise!*(i%2?1:-1)}))
  const validation=ints(6,-3).map(v=>({x:v+.5,y:(v+.5)**2}))
  const basis:number[][]=[],coefs=ints(7).map(()=>0)
  const val=(c:number[],x:number)=>c.reduceRight((y,v)=>y*x/3+v,0)
  const dot=(c:number[],fn:(v:Sample)=>number)=>training.reduce((s,v)=>s+val(c,v.x)*fn(v),0)
  for(let i=0;i<=deg;i++){
    let u=ints(i+1).map<number>(j=>Number(i===j))
    for(let step=0;step<2;step++)for(const b of basis){
      const factor=dot(u,v=>val(b,v.x))
      u=u.map((a,j)=>a-factor*(b[j]??0))
    }
    const mag=Math.sqrt(dot(u,v=>val(u,v.x)))
    u=u.map(a=>a/mag)
    basis.push(u)
    const factor=dot(u,v=>v.y)
    u.forEach((a,j)=>{coefs[j]=coefs[j]!+factor*a})
  }
  const predict=(x:number)=>val(coefs,x)
  const error=(a:Sample[])=>a.reduce((s,v)=>s+(v.y-predict(v.x))**2,0)/a.length
  // 7 个互异的横坐标决定唯一的 6 次以内插值多项式。无噪声时 2 次已能精确表示 x²。
  const exact=deg>=2&&p.noise===0
  return {training,validation,deg,predict,coefficients:coefs,train:exact||deg===6?0:error(training),valid:exact?0:error(validation)}
}

// C38. 质心当前位置决定分组。空组保持原位，等距归第一个中心。
export const cloud=[[0,1],[1,3],[2,2],[5,1],[6,3],[11,2]] as const
export type Point=readonly [number,number]
export const dist2=(a:Point,b:Point)=>(a[0]-b[0])**2+(a[1]-b[1])**2
// 输入是有限小数，均值是坐标和除以点数。分组用这两个分数交叉相乘，
// 图上的等距圈也读取同一次比较。质心位置和平方和仍用原坐标计算。
type Center={point:Point;x:bigint;y:bigint;den:bigint}
function startCenter(x:number):Center{
  const [v,e='0']=String(x).split('e')
  const den=10n**BigInt((v!.split('.')[1]?.length??0)-Number(e))
  return {point:[x,2],x:BigInt(v!.replace('.','')),y:2n*den,den}
}
function mean(points:readonly Point[],fallback:Center):Center{
  const n=points.length
  if(!n)return fallback
  const x=points.reduce((s,p)=>s+p[0],0),y=points.reduce((s,p)=>s+p[1],0)
  return {point:[x/n,y/n],x:BigInt(x),y:BigInt(y),den:BigInt(n)}
}
function groups([a,b]:[Center,Center]){
  const ties:number[]=[]
  const owner=cloud.map(([x,y])=>{
    const d=(c:Center)=>(c.x-BigInt(x)*c.den)**2n+(c.y-BigInt(y)*c.den)**2n
    const left=d(a)*b.den**2n,right=d(b)*a.den**2n
    if(left===right)ties.push(x)
    return Number(left>right)
  })
  return {owner,ties}
}
export function lloyd(p:Params) {
  let pair:[Center,Center]=[startCenter(p.left!),startCenter(p.right!)]
  let next=groups(pair)
  function step(owner:number[],moved:boolean,stable:boolean){
    const centers=pair.map(c=>c.point)
    const score=owner.reduce((s,j,i)=>s+dist2(cloud[i]!,centers[j]!),0)
    return {centers,owner,score,moved,stable,ties:next.ties}
  }
  const rows=[step([],false,false)]
  for(;;){
    const {owner}=next
    rows.push(step(owner,false,false))
    const update=(j:0|1)=>mean(cloud.filter((_,k)=>owner[k]===j),pair[j])
    pair=[update(0),update(1)]
    next=groups(pair)
    const stable=next.owner.every((j,i)=>j===owner[i])
    rows.push(step(owner,true,stable))
    if(stable)return rows
  }
}

// C39. 两类各 6 个点。成对互换两个外侧标签。验证点取另一组网格，干净规则为 x>0。
type Item={x:number;y:number;label:number}
type Classifier=(x:number,y:number)=>number
export function samples(swap:boolean){
  return [-2,-1,1,2].flatMap(x=>[-1.5,0,1.5].map(y=>{
    const flip=swap&&Math.abs(x)===2&&y===0
    return {x,y,label:Number((x>0)!==flip)}
  }))
}
function logistic(items:Item[]):Classifier {
  // 从零开始，整批平均逻辑损失，固定做 80 步。只在这组给定例子上计算。
  let a=0,b=0,c=0
  for(let i=0;i<80;i++){
    let da=0,db=0,dc=0
    for(const v of items){
      const e=1/(1+Math.exp(-(a*v.x+b*v.y+c)))-v.label
      da+=e*v.x;db+=e*v.y;dc+=e
    }
    const step=.4/items.length
    a-=step*da;b-=step*db;c-=step*dc
  }
  return (x,y)=>Number(a*x+b*y+c>=0)
}
function nearest(items:Item[],k:number):Classifier{
  return (x,y)=>{
    const top=items.map(v=>({d:(v.x-x)**2+(v.y-y)**2,label:v.label})).sort((a,b)=>a.d-b.d).slice(0,k)
    return Number(top.reduce((s,v)=>s+v.label,0)>k/2)
  }
}
function grow(items:Item[],depth:number):Classifier{
  const n=items.length,ones=(a:Item[])=>a.reduce((s,v)=>s+v.label,0)
  const cost=(a:Item[])=>2*ones(a)*(a.length-ones(a))/a.length
  let best=cost(items),winner:{axis:'x'|'y';cut:number;left:Item[];right:Item[]}|undefined
  if(depth&&best)for(const axis of ['x','y'] as const){
    const sorted=[...new Set(items.map(v=>v[axis]))].sort((a,b)=>a-b)
    for(let j=1;j<sorted.length;j++){
      const cut=(sorted[j-1]!+sorted[j]!)/2
      const left=items.filter(v=>v[axis]<=cut),right=items.filter(v=>v[axis]>cut)
      const score=cost(left)+cost(right)
      if(score<best-1e-12){best=score;winner={axis,cut,left,right}}
    }
  }
  if(!winner)return ()=>Number(ones(items)>n/2)
  const {axis,cut,left,right}=winner,low=grow(left,depth-1),high=grow(right,depth-1)
  return (x,y)=>(axis==='x'?x:y)<=cut?low(x,y):high(x,y)
}
export function classify(p:Params) {
  const training=samples(!!p.swap)
  const k=2*p.neighbors!+1
  const validation=ints(10).flatMap(i=>ints(8).map(j=>{
    const x=i*.5-2.25
    return {x,y:j*.5-1.75,label:Number(x>0)}
  }))
  const read=p.method===0?logistic(training):p.method===1?nearest(training,k):grow(training,p.depth!)
  const errors=(a:Item[])=>a.filter(v=>read(v.x,v.y)!==v.label)
  return {training,validation,read,bad:errors(training),miss:errors(validation),k}
}
