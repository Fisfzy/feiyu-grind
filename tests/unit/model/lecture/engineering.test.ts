/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {checkVoucher,ripple,successors} from '../../../../src/core/model/lecture/labs/engineering.js'
import {chartScale,fittsLaw} from '../../../../src/core/model/lecture/labs/engineering-design.js'
import {adaptStep,toolLoop} from '../../../../src/core/model/lecture/labs/engineering-training.js'
import {setup,topics} from './lab-examples.js'

it('训练、指向、图形编码、耦合和验证分别选题',()=>{
  topics({adapt:['预训练','指令微调','LoRA','fine-tuning','agent 工具循环','tool calling'],
    fitts:['菲茨定律','Fitts law'],encoding:['截断纵轴','误导的坐标轴','visual encoding'],
    modules:['模块耦合','information hiding'],reachability:['模型检验','形式化验证','model checking']},
    ['微调颜色','LoRa 无线通信','软件需求变动管理','模型检测精度'])
})
it('C98 逐位置梯度、初始等概率和权重共享。预算耗尽时没有结果',()=>{
  const p=setup('adapt')
  const a=adaptStep(p,6)
  expect(a.prob).toBeCloseTo(Math.E/(3+Math.E),12)
  expect(a.params).toBe(8)
  expect(adaptStep({...p,mode:1},6).prob).toBe(.25)
  expect(adaptStep({...p,mode:0},2).g[3]![1]).toBe(-.125)
  expect(adaptStep({...p,rate:0},6).loss).toBeCloseTo(Math.log(4),14)
  for(let rank=1;rank<=4;rank++)for(const col of adaptStep({...p,rank,rate:100},6).distribution)
    expect(col.reduce((x,y)=>x+y,0)).toBeCloseTo(1,13)
  expect(toolLoop(p,1).result).toBeNull()
  expect(toolLoop(p,6).result).toBe(56)
  expect(toolLoop({...p,budget:1},6)).toMatchObject({stop:true,result:null,attempts:1})
  expect(toolLoop({...p,fail:0,units:0},6).list).toEqual([0,1,3,4])
})
it('C99 同倍率缩放不改难度，示例预测和零斜率',()=>{
  const p=setup('fitts',{distance:240,width:80})
  expect(fittsLaw(p)).toEqual({ratio:3,id:2,ms:280})
  expect(fittsLaw({...p,distance:3,width:1})).toEqual(fittsLaw(p))
  expect(fittsLaw({...p,slope:0}).ms).toBe(80)
  expect(fittsLaw(setup('fitts')).ms).toBeCloseTo(388.7463,4)
})
it('C100 改基线不改原数。零分母不伪造比值，等面积编码先开方',()=>{
  const p=setup('encoding')
  expect(chartScale(p,4)).toMatchObject({actual:1.25,apparent:3.5,base:72})
  expect(chartScale({...p,a:0,b:0},4).apparent).toBeNull()
  expect(chartScale({...p,form:3},4).apparent).toBeCloseTo(1.5625,12)
  for(const a of [1,80,500])expect(chartScale({...p,a,form:2},4).apparent).toBeCloseTo(100/a,12)
})
it('C101 穿透的字段传 3 层。稳定接口挡住格式变动但不挡自身改名',()=>{
  const p=setup('modules')
  expect(ripple(p,6).hops).toEqual([0,1,2,2,3,3])
  expect(ripple({...p,wrap:1},6).count).toBe(2)
  expect(ripple({...p,wrap:1,start:1},6).count).toBe(5)
  for(let i=0;i<6;i++)expect(ripple({...p,start:i,local:1},6).count).toBe(1)
})
it('C102 单一路线不是穷举。最短反例、交换参与者对称、原子复查后的闭包',()=>{
  const p=setup('reachability')
  expect(checkVoucher({...p,all:0},8)).toMatchObject({complete:true,proved:false,bad:undefined})
  expect(checkVoucher(p,7.999).bad).toBeUndefined()
  expect(checkVoucher(p,8).bad!.op).toEqual(['A?','B?','A!','B!'])
  const a=checkVoucher({...p,recheck:1},8),ids=a.nodes.map(n=>n.id)
  expect(a.proved).toBe(true)
  expect(ids).toHaveLength(8)
  for(const id of ids){
    expect(ids).toContain(3*(id%3)+Math.floor(id/3))
    for(const n of successors(id,true))expect(ids).toContain(n.id)
  }
})
