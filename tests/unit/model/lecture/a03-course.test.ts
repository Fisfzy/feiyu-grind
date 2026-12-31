/* eslint-disable vitest/no-conditional-expect, vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { checkSteps } from '../../../../src/core/model/lecture/check.js'
import { checkNumbers } from '../../../../src/core/model/lecture/check-numbers.js'
import { checkTex } from '../../../../src/core/model/lecture/check-tex.js'
import { checkModel, experimentFacts, modelOf, settings, stopTime, tuned } from '../../../../src/core/model/lecture/physics/registry.js'
import { TeachArgsSchema } from '../../../../src/core/model/lecture/schema.js'
import { trialFacts } from '../../../../src/core/model/lecture/trial.js'
import type { LectureView, PhysicsAction } from '../../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../../src/core/protocols/demos.js'
import { measurements, modelLine } from '../../../../src/core/protocols/physics.js'
import { engineering } from '../fixtures/tools/lessons/labs/engineering/index.js'
import { wording } from '../fixtures/tools/lessons/labs/engineering/wording.js'

const course=engineering()
const ids=Object.keys(wording)
const blank=(topic:string):LectureView=>({lecture:{v:1,topic,locale:'zh',sessionId:'offline',createdAt:''},segments:[]})

it('8 个方向各 3 个目标，每个目标都有原题、变式和迁移，原话选到本题所需的实验',()=>{
  expect(course.groups.slice(1)).toHaveLength(8)
  expect(ids).toHaveLength(72)
  expect([...course.questions.keys()].sort()).toEqual([...ids].sort())
  for(const group of course.groups.slice(1)){
    expect(group.keys).toHaveLength(9)
    const prefix=group.keys[0]!.split('-')[0]
    for(const goal of [1,2,3])for(const letter of 'ABC'){
      const id=`${prefix}-${goal}-${letter}`
      expect(group.keys).toContain(id)
      const q=course.questions.get(id)!,word=wording[id]!
      const prompt=demosFor(blank(word),undefined,undefined)
      expect(prompt.split('\n'),id).toContain(modelLine(q.model))
      expect(prompt.length,id).toBeLessThan(3600)
      if(id.startsWith('OPT-2-'))expect(prompt).toContain('u2=d−v1')
      if(id.startsWith('OPT-3-'))expect(prompt).toContain('circular stop')
    }
  }
})

it('原题与讲解使用真实讲课动作、时间和学生实验回报，两个语言版本都能播放',()=>{
  for(const id of Object.keys(course.topics))for(const zh of [true,false]){
    const segment=course.lesson(id,zh)
    const {steps}=TeachArgsSchema.parse({kind:'lesson',title:segment.title,steps:segment.steps})
    expect(checkSteps({kind:'lesson',steps,onBoard:new Map(),checkTex}),id).toEqual([])
    expect(checkNumbers([],steps),id).toEqual([])
    if(!zh||!course.questions.has(id))continue
    const view=blank(wording[id]!)
    view.segments.push(segment)
    const report=measurements(steps)
    let action:PhysicsAction|undefined
    const frames:string[]=[]
    for(const [i,{do:a}] of steps.entries()){
      if(a?.type==='physics')action=a
      else if(a?.type==='tune'&&action)action=tuned(action,a)
      else continue
      expect(checkModel(action),id).toEqual([])
      const spec=modelOf(action.model)!,p=settings(spec,action),time=stopTime(action,p,spec)
      const facts=experimentFacts(action)
      frames.push(`step ${i+1}, main: ${facts}`)
      const trial=trialFacts(view,{at:`${id}:${i}`,setups:[{time,values:spec.controls.map(c=>p[c.key]!)}]})
      expect(trial,id).toContain(facts)
    }
    expect(frames.length,id).toBeGreaterThan(0)
    expect(report,id).toHaveLength(frames.length)
    frames.forEach((entry,i)=>{
      if(id.startsWith('NET-1-')){
        const times:Record<string,number[]>={'NET-1-A':[1.2,10,11.2],'NET-1-B':[.6,10,10.6],'NET-1-C':[1.2,5,6.2]}
        expect(report[i],id).toBe(entry+', '+['sent','bit','reply'][i]+'='+times[id]![i]+'ms')
      }else expect(report[i],id).toBe(entry)
    })
  }
})
