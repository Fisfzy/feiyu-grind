/** 每科只写条件和读数；题面、讲课工具、圈选和保存复用同一份定义。 */
import { digits } from '../physics/controls.js'
import type { Moment } from '../physics/moments.js'
import type { Control, Forecast, Params, Study, Trace } from '../physics/types.js'
import type { LessonLab } from './definitions.js'
export type { Forecast, Moment,Params }
export type Text = [string,string]
export type Data = (p:Params,t:number,zh:boolean)=>(number|string)[]
export type Fields = [string,string,string,string?,number?][]
export const ctl=(key:string,label:string,en:string,min:number,max:number,initial:number,step:number,unit='',count=false):Control=>
  ({key,label,en,min,max,initial,step,unit,count})
export const stop=(key:string,zh:string,en:string,t:number):Moment=>({key,zh,en,t})
export const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
/** 非零小量用有效数字，避免显示成 0。 */
export const fmt=(v:number,d=3)=>d>0 && v!==0 && Math.abs(v)<10**-d
  ? digits(v) : String(Number(v.toFixed(d)))
export const tex=String.raw
export function trend(key:string,label:string,en:string,unit:string,tone:Trace['tone'],read:Trace['read'],steps=false): Trace {
  return {key,label,en,unit,tone,read,steps}
}
export const pick=(key:string,label:string,en:string,choices:Text[],initial=0):Control=>
  ({...ctl(key,label,en,0,choices.length-1,initial,1,'',true),choices})
export type Definition = {
  constraints?: (p:Params,zh:boolean)=>string[]
  cue:RegExp
  title:Text
  why:Text
  controls:Control[]
  fields:Fields
  data:Data
  marks:LessonLab['moments']
  hint:Text
  note:Text|((p:Params,t:number,zh:boolean)=>string)
  assume:Text
  source:string
  math?:string[]
  compare:[string,number,number] | ((p:Params)=>Params)
  pairHeight?:number
  primary?:string
  duration?:number|((p:Params)=>number)
  speed?:number
  sharedEnd?:boolean
  trace?:Trace[]
  frame?:Study['frame']
  forecast?:Forecast & {at:string;direct?:boolean}
  given?:LessonLab['given']
  feedback?:LessonLab['feedback']
  still?:LessonLab['still']
  caption?:Text
  art?:string[]
  inline?:string[]
}
export const progress=(t:number,end:number,zh:boolean)=>zh?`演示 ${Math.round(100*t/end)}%`:`${Math.round(100*t/end)}%`
export function lab(o:Definition):LessonLab {
  const {duration:span,compare,forecast:q,constraints}=o
  const duration=typeof span==='function'?span:()=>span??4
  const primary=o.primary??(typeof compare==='function'?o.controls[0]!.key:compare[0])
  const other=typeof compare==='function'?compare:(p:Params)=>({...p,[compare[0]]:p[compare[0]]===compare[1]?compare[2]:compare[1]})
  const frame=o.frame??((p,t,zh)=>progress(Math.min(t,duration(p)),duration(p),zh))
  return {
    ...(constraints?{constraints:(p:Params)=>constraints(p,false)}:{}),
    cue:o.cue, hint:o.hint, moments:o.marks, ...(o.art?{art:o.art}:{}),
    ...(o.given?{given:o.given}:{}), ...(o.feedback?{feedback:o.feedback}:{}),...(o.still?{still:o.still}:{}),
    spec:{
      title:o.title[0], en:o.title[1],controls:o.controls,duration,speed:o.speed??1,...(o.sharedEnd?{sharedEnd:true}:{}),
      focuses:o.fields.map(row=>row[0]),...(q?{predictAt:q.at}:{}),
      sample(p,t,zh){
        // 学生自己拖参数也要像备课时一样检查组合条件。保留输入，让原来的控件能把它调回来。
        const issue=constraints?.(p,zh).join(' ')
        const data=issue?[]:o.data(p,t,zh)
        const metrics=o.fields.map(([,label,en,unit='',digits=3],i)=>({label,en,value:issue?'—':data[i]!,unit,digits}))
        if(issue)return {metrics,issue,note:issue,formula:''}
        return {metrics,note:typeof o.note==='function'?o.note(p,t,zh):o.note[zh?0:1],formula:o.math?.join(' · ')??''}
      },
    },
    study:{
      why:o.why[0],whyEn:o.why[1],primary,frame,compare:other,oneReading:true,...(o.pairHeight?{pairHeight:o.pairHeight}:{}),...(o.inline?{inline:o.inline}:{}),source:o.source,
      assumption:o.assume[0],assumptionEn:o.assume[1],tex:o.math??[],
      // 猜题默认以第 1 项为目标，图线按量名取精度。两者都允许单独指定。
      ...(q?{forecast:{digits:o.fields[0]?.[4]??3,...q},directMark:q.direct??false}:{}),
      ...(o.trace?{traces:o.trace.map(row=>({digits:o.fields.find(f=>f[0]===row.key)?.[4]??3,...row}))}:{}),
      ...(o.caption?{sketch:o.caption[0],sketchEn:o.caption[1]}:{}),
    },
  }
}
