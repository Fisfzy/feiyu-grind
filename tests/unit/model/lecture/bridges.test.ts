/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {align,amplify} from '../../../../src/core/model/lecture/labs/bridges.js'
import {armState,planArm} from '../../../../src/core/model/lecture/labs/bridges-arm.js'
import {release} from '../../../../src/core/model/lecture/labs/bridges-delivery.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import {setup,topics} from './lab-examples.js'

it('灰度、机械臂、全局对齐和振幅放大的中英文课题',()=>{
  topics({canary:['CI/CD','灰度发布','canary release','持续集成'],robotarm:['机械臂','逆运动学','robot kinematics'],
    alignment:['序列比对','Needleman–Wunsch','global alignment'],grover:['Grover','量子搜索','amplitude amplification']},
    ['灰度图片','多序列比对','local sequence alignment','量子化学'])
  expect(matches('inverse kinematics')).toEqual(['robotarm'])
})
it('C103 窗口期望相加与混合错误率相符，严格越线才撤回',()=>{
  const p=setup('canary')
  expect(release(p,2).rows[0]!.mixed).toBeCloseTo(.3)
  expect(release({...p,gate:2},5).failed).toBe(false)
  expect(release({...p,tests:0},5)).toMatchObject({requests:0,extra:0,total:0})
  for(const plan of [0,1,2]){
    const a=release({...p,plan},5)
    expect(a.extra).toBeCloseTo([10,200,260][plan]!,12)
    expect(a.total-a.extra).toBeCloseTo(60,10)
    expect(a.rows.filter(r=>r.rollback)).toHaveLength(1)
  }
})
it('C104 两个肘、切触、中心和不可达处。每条杆的长度在每步保持',()=>{
  const p=setup('robotarm')
  expect(armState(p,6).other!.ex).toBeCloseTo(3,12)
  expect(armState(p,6).other!.ey).toBeCloseTo(0,12)
  expect(armState(p,3).pose).toBeNull()
  expect(armState({...p,x:5,y:0},6).count).toBe(1)
  expect(armState({...p,x:6},6).count).toBe(0)
  expect(planArm(p).clear).toBe(false)
  expect(planArm({...p,arc:1}).clear).toBe(true)
  const equal={...p,lower:3}
  expect(armState(equal,3).center).toBe(true)
  expect(armState(equal,3.000001).pose!.ex).toBeCloseTo(armState(equal,2.999999).pose!.ex,4)
  for(const arc of [0,1])for(const sweep of [0,60,180])for(let t=0;t<=24;t++){
    const a=armState({...p,arc,sweep},t/4)
    for(const v of [a.pose,a.other])if(v){
      expect(Math.hypot(v.ex,v.ey)).toBeCloseTo(3,11)
      expect(Math.hypot(a.x-v.ex,a.y-v.ey)).toBeCloseTo(2,11)
    }
  }
})
it('C105 对齐去空位后还原原文。回溯得分等于右下角且优于或等于靠左对齐',()=>{
  const p=setup('alignment')
  expect(align(p,8)).toMatchObject({naive:-9,optimal:7,top:'–RAIN',bottom:'TRAIN'})
  expect(align({...p,pair:4},8).optimal).toBe(-3)
  expect(align(p,.5).table[1]![2]).toBe(1)
  for(const pair of [0,1,2,3,4])for(const gap of [0,.5,3,7]){
    const a=align({...p,pair,gap},8)
    expect(a.top.replaceAll('–','')).toBe(a.a)
    expect(a.bottom.replaceAll('–','')).toBe(a.b)
    const score=[...a.top].reduce((v,x,i)=>v+(x===a.bottom[i]?2:x==='–'||a.bottom[i]==='–'?-gap:-2),0)
    expect(score).toBe(a.optimal)
    expect(a.optimal).toBeGreaterThanOrEqual(a.naive)
  }
})
it('C106 变号不改概率，反射保持归一，和二维旋转计算一致',()=>{
  const p=setup('grover')
  expect(amplify(p,0).prob).toEqual(amplify(p,1).prob)
  expect(amplify(p,4).success).toBeCloseTo(121/128,12)
  for(let marked=1;marked<=8;marked++)for(let t=0;t<=8;t+=2){
    const a=amplify({...p,marked,start:7},t)
    expect(a.success).toBeCloseTo(Math.sin((t+1)*Math.asin(Math.sqrt(marked/8)))**2,12)
    expect(a.prob.reduce((v,b)=>v+b,0)).toBeCloseTo(1,12)
  }
})
