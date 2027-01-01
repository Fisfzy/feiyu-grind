import { renderToString } from 'katex'
import { describe, expect,it } from 'vitest'

import { checkSteps } from '../../../../src/core/model/lecture/check.js'
import { matches } from '../../../../src/core/model/lecture/physics/choose.js'
import { moments } from '../../../../src/core/model/lecture/physics/moments.js'
import { comparePosition, predictionFits, scaleOf } from '../../../../src/core/model/lecture/physics/prediction.js'
import { checkModel, experimentFacts, modelOf, settings, stopTime, studies, tuned } from '../../../../src/core/model/lecture/physics/registry.js'
import { StepSchema } from '../../../../src/core/model/lecture/schema.js'
import type { PhysicsAction } from '../../../../src/core/model/lecture/types.js'
import { modelLine } from '../../../../src/core/protocols/physics.js'
import { lesson, topics as offline } from '../fixtures/tools/lessons/labs/cases.js'
import { examples as physics } from '../fixtures/tools/lessons/labs/physics.js'
import { examples } from '../fixtures/tools/lessons/labs/subjects.js'
import { examples as bioenergetics } from './labs/bioenergetics.js'
import { examples as biomol } from './labs/biomol.js'
import { examples as bjtguide } from './labs/bjtguide.js'
import { examples as dynamicsys } from './labs/dynamicsys.js'
import { examples as mathlens } from './labs/mathlens.js'
import { examples as mechanisms } from './labs/mechanisms.js'
import { examples as signalguide } from './labs/signalguide.js'
import { examples as sysarch } from './labs/sysarch.js'

const added = { ...bioenergetics, ...biomol, ...bjtguide, ...dynamicsys, ...mathlens, ...mechanisms, ...signalguide, ...sysarch }
const topics = { ...physics, ...examples, ...added }
it('学科实验不能覆盖旧物理课的模型编号',()=>{
  expect(Object.keys(offline)).toHaveLength(426)
  expect(Object.keys(added)).toHaveLength(34)
  expect(Object.keys(topics)).toHaveLength(460)
  expect(Object.keys({...offline,...added}).sort()).toEqual(Object.keys(topics).sort())
  expect(Object.keys(examples).filter(key=>Object.hasOwn(physics,key))).toEqual([])
})

describe('离线试讲、本地模型、导师回执', () => {
  it.each(Object.keys(topics))('%s 一套题、一套数、同一个终点', name => {
    const spec = modelOf(name)!, study = studies[name]!
    expect(modelLine(name)).toContain(study.whyEn)
    expect(matches(spec.title)).toContain(name)
    expect(matches(spec.en)).toContain(name)
    expect(study.source).toBeTruthy()
    expect(study.source).not.toContain('`')
    for (const formula of study.tex) expect(renderToString(formula, {throwOnError:true})).toContain('katex')
    for (const zh of [true,false]) {
      const {steps} = lesson(name,zh,topics)
      const bad = checkSteps({steps,kind:'lesson',checkTex:()=>null,onBoard:new Map()})
      expect(bad).toEqual([])
      let action: PhysicsAction | undefined
      for (const step of steps) {
        const a=StepSchema.parse(step).do!
        if (a.type==='physics') action=a
        else if (a.type==='tune') action=tuned(action!,a)
        else continue
        expect(checkModel(action)).toEqual([])
        const facts = experimentFacts(action)
        expect(facts).not.toMatch(/NaN|Infinity|undefined/)
        const p=settings(spec,action), t=stopTime(action,p,spec)
        // 焦点要在这一刻有数。接下来的步骤才得到的读数不能提前拿来当讲解重点。
        if(action.focus&&action.focus!=='trace'){
          const i=spec.focuses!.indexOf(action.focus)
          expect(spec.sample(p,t,zh).metrics[i]!.value,step.say).not.toBe('—')
        }
        if (action.guess && study.forecast) {
          const value=study.forecast.read(p,t)
          expect(predictionFits(action,[value])).toBe(true)
          expect(comparePosition(action,[value],zh?'zh':'en')).toMatchObject({close:true})
          const scale=scaleOf(name,p)!
          const miss=value>(scale.max+scale.min)/2?scale.min:scale.max
          expect(comparePosition(action,[miss],zh?'zh':'en').text).toContain(study.forecast.explain(p,t,zh))
          expect(predictionFits(action,[scale.max+1])).toBe(false)
        }
      }
    }
    for (const mode of ['min','initial','max'] as const) {
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[mode]]))
      const end=spec.duration(p), marks=moments(name,p,end), pair=study.compare!(p)
      expect(end).toBeGreaterThan(0)
      expect(spec.controls.filter(c=>pair[c.key]!==p[c.key])).toHaveLength(1)
      expect(checkModel({type:'physics',id:'try',model:name,params:Object.entries(pair).map(([key,value])=>({key,value}))})).toEqual([])
      for(const t of [0,end/2,...marks.map(m=>m.t),end]) {
        expect(t).toBeGreaterThanOrEqual(0)
        expect(t).toBeLessThanOrEqual(end+1e-8)
        for(const line of study.traces??[]) expect(Number.isFinite(line.read(p,t))).toBe(true)
        const sample=spec.sample(p,t,true)
        spec.sample(pair,0,false)
        for(const value of sample.metrics.map(m=>m.value)){
          expect(typeof value==='string'?!!value.trim():Number.isFinite(value)).toBe(true)
        }
        expect(sample).toEqual(spec.sample(p,t,true))
      }
    }
  })
})
