/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {game,mergeCodes} from '../../../../src/core/model/lecture/labs/applied.js'
import {controller} from '../../../../src/core/model/lecture/labs/applied-control.js'
import {groups,tTail,updating} from '../../../../src/core/model/lecture/labs/applied-inference.js'
import {setup,topics} from './lab-examples.js'

it('区分信息熵、PID 控制、统计模型和其他同名事物',()=>{
  topics({huffman:['信息熵','哈夫曼编码','Huffman coding'],bestreply:['囚徒困境','博弈论','Nash equilibrium'],
    pidcontrol:['PID','PID 控制','闭环控制','PID tuning'],groupmeans:['方差分析','ANOVA','广义线性模型','GLM'],
    priorupdate:['贝叶斯更新','实验设计','时间序列自相关','Bayesian updating'],bayes:['贝叶斯公式']},
    ['进程 PID','GLM-4','演员霍夫曼','重复测量方差分析'])
})
it('M56 合并代价等于有效码长，码字前缀互斥，单符号单独处理',()=>{
  const p=setup('huffman'),a=mergeCodes(p,6)
  expect([a.entropy,a.bits,a.packed,a.raw]).toEqual([1.75,28,44,32])
  expect(mergeCodes({...p,b:0,c:0,d:0},6).bits).toBe(8)
  for(const n of [1,4,8,18,42]){
    const b=mergeCodes({...p,a:n},6),codes=Object.values(b.codes)
    for(const u of codes)expect(codes.filter(x=>x.startsWith(u))).toHaveLength(1)
    expect(b.merges.reduce((r,v)=>r+v.size,0)).toBe(b.bits)
    expect(b.average).toBeGreaterThanOrEqual(b.entropy-1e-13)
    expect(b.average).toBeLessThan(b.entropy+1)
  }
})
it('M57 单方偏离与总收益，变奖金后两方无差异条件同时满足',()=>{
  const p=setup('bestreply'),a=game(p,6),b=game({...p,row:1,col:1},6)
  expect([a.da,a.db,a.pa+a.pb,a.best]).toEqual([0,0,2,6]);expect(b.da).toBe(2)
  for(const bonus of [0,1,5,17]){
    const eq=2/(bonus+3),v=game({...p,bonus,match:1,row:eq,col:eq},6)
    expect(v.pa+v.pb).toBeCloseTo(0,14);expect(v.da+v.db).toBeCloseTo(0,13)
    expect(v.probs.reduce((a,b)=>a+b,0)).toBeCloseTo(1,13)
    expect(v.moveCol[0]).toBeCloseTo(v.moveCol[1]!,13);expect(v.moveRow[0]).toBeCloseTo(v.moveRow[1]!,13)
  }
})
it('M58 匀加速、过目标时刻、峰值、零增益和比例缩放',()=>{
  const p=setup('pidcontrol'),a=controller(p),b=controller({...p,target:3})
  expect(a.at(.1).x).toBeCloseTo(.02,14);expect(a.at(.1).v).toBe(.4)
  expect(a.at(a.first!).x).toBeCloseTo(1,13)
  expect(a.at(a.peakAt).v).toBeCloseTo(0,13)
  expect(controller({...p,kp:0,ki:0}).peak).toBe(0)
  expect(controller({...p,kp:64}).peak).toBeCloseTo(30.03859683,6)
  for(const t of [0,.1,.823,2,5.67])expect(a.at(t).x*3).toBeCloseTo(b.at(t).x,12)
})
it('M59 F(2,6)、共用组内误差的 t 检验、对称和边界成功率',()=>{
  const p=setup('groupmeans'),a=groups(p,6)
  expect(a.F).toBeCloseTo(3.63,12);expect(a.tail).toBeCloseTo(.09264525,7)
  expect(a.ps[2]).toBeCloseTo(.03584025,7)
  expect(tTail(0)).toBe(1);expect(tTail(2.446911851)).toBeCloseTo(.05,8)
  expect(groups({...p,a:1.1,c:-1.1},6).F).toBe(a.F)
  expect(groups({...p,a:0,c:0},6).tail).toBe(1)
  const uniform=groups({...p,binary:1,left:0,mid:0,right:0},6)
  expect(uniform.small).toBe(true);expect(uniform.deviance).toBe(0)
  expect(groups({...p,binary:1,left:17,right:3},6).deviance).toBeCloseTo(a.deviance,12)
})
it('M60 后验权重、前缀无方差、分配与次序、固定种子复现',()=>{
  const p=setup('priorupdate'),a=updating(p,6),b=updating({...p,block:1},6)
  expect(updating(p,0).value).toBe(.8)
  expect(updating(p,3).corr).toBeNull()
  expect([a.value,a.diff,a.corr,b.diff]).toEqual([.6,1,.85,0])
  expect(a.averages).toEqual(b.averages)
  const randomized={...p,shuffle:1},c=updating(randomized,6)
  expect(c.value).toBe(a.value);expect(c.series).toEqual(updating({...randomized},6).series)
  randomized.shuffle=0;expect(updating(randomized,3).count).toBe(0)
  expect(c.value).toBeCloseTo(c.weight*c.prior+(1-c.weight)*c.empirical,14)
})
