/** 验收样题，不接入导师。例题的迎面误解和数值，跟课堂用同一个模型。 */
import { modelOf, studies } from '../../../../../../../src/core/model/lecture/physics/registry.js'
import type { Segment, Step } from '../../../../../../../src/core/model/lecture/types.js'

export type Pair = [string,string]
type Cue = [string, string, string | number | undefined, string | undefined, Record<string,number>?]
export interface Example {
  p?: Record<string,number>
  setup?: Pair
  ask?: Pair
  lecture: Cue[]
}
import { examples as physics } from './physics.js'
import { examples as other } from './subjects.js'
const examples = { ...physics, ...other }
export { subject } from './subjects.js'
export const topics: Record<string,Pair> = Object.fromEntries(Object.keys(examples).map(name=>{
  const spec = modelOf(name)!
  return [name,[spec.title,spec.en]]
}))
export function lesson(name:string,zh:boolean,from=examples): Segment {
  const example = from[name]!, study = studies[name]!
  const key = zh?0:1
  const steps = example.lecture.map<Step>((cue,i)=>{
    const [,,at,focus,update]=cue
    const base={...(at===undefined?{}:{at}), ...(focus?{focus}:{})}
    const conditions=i===0?example.p:update
    const params = conditions && Object.entries(conditions).map(([key,value])=>({key,value}))
    return { say:cue[key], do:i===0 ? {type:'physics', id:'main',model:name,...(params?{params}:{}),
      ...(example.ask?{guess:example.ask[key]}:{}),...base} : {type:'tune',target:'main',...(params?{params}:{}),...base} }
  })
  if (example.ask && example.setup) {
    const line = example.setup[key]
    steps.unshift({say:line, do:{type:'write',id:'given',text:line}})
  }
  return {v:1,id:name,sessionId:'offline',seq:1,kind:'lesson',title:zh?study.why:study.whyEn,steps,createdAt:'2026-12-27T00:00:00Z'}
}
export const lessons = Object.fromEntries(Object.keys(topics).map(name=>[name,lesson(name,true)]))
