/** 离散操作。第 i 步在 t=i 提交。两步之间只移动画面，读数取最近一次已提交的状态。 */
import { domain } from '../physics/controls.js'
import type { Params, Text } from './lab-kit.js'
import { clamp, ctl, stop } from './lab-kit.js'

export type Page = { line:Text; mark?:[key:string,zh:string,en:string] }
export function film<T extends Page>(make:(p:Params)=>T[]) {
  function at(p:Params,t:number) {
    const frames=make(p), end=frames.length-1
    const i=Math.floor(clamp(t,0,end))
    return {now:frames[i]!,next:frames[Math.min(i+1,end)]!,i,end,f:clamp(t-i)}
  }
  const note=(p:Params,t:number,zh:boolean)=>at(p,t).now.line[zh?0:1]
  return {
    at,
    clock:{
      duration:(p:Params)=>make(p).length-1,
      marks:(p:Params)=>make(p).flatMap(({mark},i)=>mark?[stop(...mark,i)]:[]),
      frame:(p:Params,t:number,zh:boolean)=>{
        const {i,end}=at(p,t)
        return (zh?'第 ':'Step ')+i+' / '+end+(zh?' 步':'')
      },
      note, feedback:note,
    },
  }
}
export const ints=(n:number,first=0)=>Array.from({length:n},(_,i)=>i+first)
export const keyInput=(key:string,zh:string,en:string,v:number)=>
  domain(ctl(key,zh,en,-10,30,v,1,'',true),-99999,99999,'signed integer keys of up to 5 digits in this hand trace')
export const listControls=(ns:number[])=>ns.map((v,i)=>keyInput('v'+(i+1),'输入 '+(i+1),'Input '+(i+1),v))
export const inputs=(p:Params,n:number)=>ints(n,1).map(i=>p['v'+i]!)
export const say=(zh:boolean,a:string,b:string)=>zh?a:b
export const completion=(zh:string,en:string):[string,string,string]=>['end',zh,en]
