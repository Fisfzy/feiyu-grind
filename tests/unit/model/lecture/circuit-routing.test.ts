/* eslint-disable vitest/valid-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { checkSteps } from '../../../../src/core/model/lecture/check.js'
import { checkNumbers } from '../../../../src/core/model/lecture/check-numbers.js'
import { checkTex } from '../../../../src/core/model/lecture/check-tex.js'
import { matches,selectModels } from '../../../../src/core/model/lecture/physics/choose.js'
import { TeachArgsSchema } from '../../../../src/core/model/lecture/schema.js'
import type { LectureView } from '../../../../src/core/model/lecture/types.js'
import { demosFor } from '../../../../src/core/protocols/demos.js'
import { measurements,modelLine } from '../../../../src/core/protocols/physics.js'
import { lesson } from '../fixtures/tools/lessons/labs/cases.js'
const blank=(topic:string):LectureView=>({lecture:{v:1,topic,locale:'zh',sessionId:'offline',createdAt:''},segments:[]})
const cases:Record<string,string[]>={
  rcswitch:['RC 半途换路','RC 电路换路后电容电压会突变吗','电容充到一半改为放电','RC circuit switching'],
  acphasor:['交流电路','交流电路相量','串联 RLC 各个电压表读数怎么合成','Series AC phasors and RMS voltage'],
  slipmotor:['异步电机负载与转差','异步电动机','为什么三相异步电机的旋转磁场比转子快？','induction motor slip'],
  opamp:['同相运算放大器','运放饱和后虚短还成立吗','non-inverting amplifier'],
  diodeload:['二极管的负载线','为什么二极管压降不总是 0.7 V','diode operating point'],
  cmosgate:['CMOS 反相器','CMOS inverter transfer curve','互补 MOS 非门'],
}
it('电路课题先匹配能演示原题的课堂，中文自然问法与英文都进入导师提示',()=>{
  const missed=[]
  for(const [key,topics] of Object.entries(cases))for(const topic of topics){
    const hits=matches(topic),prompt=demosFor(blank(topic),undefined,undefined)
    if(hits[0]!==key||!prompt.includes(modelLine(key)))missed.push({topic,key,hits,ready:prompt.includes(modelLine(key))})
  }
  expect(missed).toEqual([])
  for(const [topic,key] of [['电容器充电','rcflow'],['串联谐振','rlcprobe'],['三相旋转磁场','rotatingfield'],['串并联','currentprobe']] as const)
    expect(matches(topic)[0],topic).toBe(key)
  for(const [topic,key] of [['反相放大器','opamp'],['CMOS 与非门','cmosgate'],['三相交流相量图','acphasor'],['并联 RLC 相量图','acphasor'],['雪崩二极管的负载线','diodeload'],['异步电机堵转','slipmotor'],['电感电流换路定律','rcswitch']] as const)
    expect(matches(topic),topic).not.toContain(key)
  expect(selectModels(['工作点'],['二极管'])).toContain('diodeload')
  expect(selectModels(['转差'],['异步电机'])).toContain('slipmotor')
})
it('新实验的中英文讲稿通过导师的出稿校验，每一步按已注册的参数求值',()=>{
  for(const id of Object.keys(cases))for(const zh of [true,false]){
    const s=lesson(id,zh),{steps}=TeachArgsSchema.parse({kind:s.kind,title:s.title,steps:s.steps})
    expect(checkSteps({kind:'lesson',steps,onBoard:new Map(),checkTex}),id).toEqual([])
    expect(checkNumbers([],steps),id).toEqual([])
    const a=measurements(steps)
    expect(a.length,id).toBeGreaterThan(1)
    expect(a.join('\n')).not.toMatch(/NaN|undefined|Infinity/)
  }
})
