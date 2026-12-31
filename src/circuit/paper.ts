/** 每个元件按接线端定位，主图、复习题、可编辑纸面都从这里取坐标。 */
import type { Circuit, Layout, Lead,Part } from '@/core/model/circuit/plan.js'
import { meter, pin, resistive, xOf, yOf } from '@/core/model/circuit/plan.js'

export interface XY{x:number;y:number}
export interface Box extends XY{w:number;h:number}
export interface Note extends XY{lines:string[];size:number;fit:number}
export interface Glyph extends XY{part:Part;angle:number;length:number;flat:boolean}
const X=116,Y=110,G=70,T=52
export const point=(q:string)=>({x:G+xOf(q)*X,y:T+yOf(q)*Y})
export const gridPoint=({x,y}:XY)=>pin(Math.max(0,Math.min(4,Math.round((x-G)/X))),Math.max(0,Math.min(5,Math.round((y-T)/Y))))

export function label(p:Part){
  if(!resistive(p)&&p.kind!=='source')return ''
  const val=p.value,unit=p.kind==='source'?'V':'Ω'
  if(val===undefined)return '? '+unit
  const [k,m]=val>=1e6?[1e6,'M'] as const:val>=1000?[1000,'k'] as const:val<.001?[1e-6,'μ'] as const:val<1?[.001,'m'] as const:[1,''] as const
  const small=String(Number((val/k).toPrecision(10)))
  return Number(small)*k===val&&small.length<8?small+' '+m+unit:val+' '+unit
}

function glyph(part:Part):Glyph{
  const a=point(part.a),b=point(part.b)
  return {part,x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,
    length:Math.hypot(b.x-a.x,b.y-a.y),flat:a.y===b.y}
}

export function route(l:Lead,g:Layout){
  const start=point(l.a),end=point(l.b)
  const sign=Math.sign(end.x-start.x)
  if(!sign)return `M${start.x} ${start.y}V${end.y}`
  const jumps=g.bridges.filter(j=>j.wire===l.wire)
    .map(j=>point(j.at).x).filter(x=>(x-start.x)*sign>0&&(end.x-x)*sign>0).sort((a,b)=>(a-b)*sign)
  const y=start.y
  return `M${start.x} ${y}`+jumps.map(x=>`H${x-sign*9}c0 -12 ${18*sign} -12 ${18*sign} 0`).join('')+`H${end.x}`
}

const rect=(x:number,y:number,w:number,h:number):Box=>({x:x-w/2,y:y-h/2,w,h})
const hit=(r:Box,s:Box)=>Math.max(0,Math.min(r.x+r.w,s.x+s.w)-Math.max(r.x,s.x))*Math.max(0,Math.min(r.y+r.h,s.y+s.h)-Math.max(r.y,s.y))
const span=(text:string)=>[...text].reduce((s,c)=>s+(c===' '?0.28:/[1-9.0]/.test(c)?.55:.69),0)

export function page(d:Circuit,g:Layout,grid=false){
  const positions=g.points.map(point)
  if(!positions.length)grid=true
  const minX=grid?G:Math.min(...positions.map(p=>p.x)),maxX=grid?G+4*X:Math.max(...positions.map(p=>p.x))
  const minY=grid?T:Math.min(...positions.map(p=>p.y)),maxY=grid?T+5*Y:Math.max(...positions.map(p=>p.y))
  const l=minX-G,r=maxX+G,u=minY-T,b=maxY+T
  const W=r-l,H=b-u
  const base=Math.max(18,Math.min(24,W/23))
  const items=d.parts.map(glyph)
  const avoid=g.dots.map(q=>rect(point(q).x,point(q).y,20,20))
  const taken:Box[]=[]
  for(const {x,y,length,flat,part} of items){
    const wide=meter(part)||part.kind==='lamp'||part.kind==='source'||part.kind==='switch'?54:32
    avoid.push(rect(x,y,flat?length+3:9,flat?9:length+3),rect(x,y,flat?64:wide,flat?wide:64))
  }
  for(const line of g.leads){
    const a=point(line.a),b=point(line.b)
    avoid.push(rect((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(a.x-b.x)+9,Math.abs(a.y-b.y)+9))
  }
  for(const bridge of g.bridges){
    const {x,y}=point(bridge.at);avoid.push(rect(x,y-6,27,22))
  }
  const put=(lines:string[],size:number,limit:number,choices:(w:number,h:number)=>number[][]):Note=>{
    const raw=Math.max(...lines.map(span))*size
    const fit=Math.min(limit,raw),w=fit+7,h=size*lines.length+6
    let item:Note|undefined,loss=Infinity
    choices(w,h).forEach(([cx,cy],i)=>{
      const x=cx!,y=cy!,box=rect(x,y,w,h)
      const spill=Math.max(0,l+1-box.x,box.x+box.w-r+1,u+1-box.y,box.y+box.h-b+1)
      const score=i*.05+spill*1000+avoid.reduce((s,q)=>s+hit(box,q),0)*6+taken.reduce((s,q)=>s+hit(box,q),0)*16
      if(score<loss){loss=score;item={x,y,lines,size,fit:raw>limit?limit:0}}
    })
    const note=item!
    taken.push(rect(note.x,note.y,w,h))
    return note
  }
  const names=new Map((d.nodes??[]).map(n=>{
    const {x,y}=point(n.at)
    const side=x===maxX?-1:1,vert=y===minY?-1:1
    return [n.at,put([n.name],base,38,(w,h)=>[vert,-vert].flatMap(s=>
      [[x+side*(w/2+7),y+s*(h/2+6)],[x-side*(w/2+7),y+s*(h/2+6)],[x,y+s*(h/2+10)]]))] as const
  }))
  const captions=new Map(items.map(({part:p,x,y,flat,length})=>{
    const word=label(p),caption=word?[p.id,word]:[p.id]
    const gap=meter(p)||p.kind==='lamp'||p.kind==='source'?27:p.kind==='switch'?28:16
    const direction=x<(maxX+minX)/2?-1:1
    if(flat){
      const vert=y===maxY?1:-1
      const row=caption.join(' · ')
      return [p.id,put([row],base,Math.min(length-16,132),(_,h)=>[vert,-vert].flatMap(s=>
        [[x,y+s*(h/2+gap)],[x,y+s*(h/2+gap+11)]]))] as const
    }
    return [p.id,put(caption,base,Math.min(63,66-gap-3),(w,h)=>[0,-h*.42,h*.42,-h*.85,h*.85].flatMap(dy=>
      [direction,-direction].map(s=>[x+s*(gap+w/2),y+dy])))] as const
  }))
  return {box:`${l} ${u} ${W} ${H}`, W,H,items,names,captions,base}
}
