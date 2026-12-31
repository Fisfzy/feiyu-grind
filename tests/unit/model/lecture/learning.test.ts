/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {irq,tokenDemo} from '../../../../src/core/model/lecture/labs/learning.js'
import {classify,cloud,dist2,lloyd,polynomial} from '../../../../src/core/model/lecture/labs/learning-fit.js'
import {matches} from '../../../../src/core/model/lecture/physics/choose.js'
import {setup,topics} from './lab-examples.js'
it('多项式按样本投影，噪声去掉后二次足够，有噪声时训练误差下降不保证验证误差降',()=>{
  const p=setup('fitting')
  expect(polynomial(p,0).predict(1)).toBeCloseTo(27/7)
  expect(polynomial(p,6).valid).toBeCloseTo(5.34765625)
  expect(polynomial(p,2).valid).toBeLessThan(.06)
  expect(polynomial({noise:0},2).valid).toBeLessThan(1e-24)
  for(const noise of [0,1,100]){
    let last=Infinity
    for(let i=0;i<=6;i++){
      const a=polynomial({noise},i)
      expect(a.train).toBeLessThanOrEqual(last+1e-9);last=a.train
      expect(a.training.reduce((s,v)=>s+a.predict(v.x)-v.y,0)).toBeCloseTo(0,8)
      if(i===6)expect(last).toBeLessThan(1e-19)
    }
  }
})
it('k-means 同分和空组确定，指派与更新都不会增大代价',()=>{
  expect(lloyd(setup('kmeans'))[2]!.centers).toEqual([[.5,2],[6,2]])
  expect(lloyd({left:0,right:12}).at(-1)!.score).toBeCloseTo(30.8)
  for(let left=-1;left<=12;left++)for(let right=-1;right<=12;right++){
    const a=lloyd({left,right}),v=a.at(-1)!
    if(!v.stable||a.some((s,i)=>i>1&&s.score>a[i-1]!.score+1e-9))throw Error('non-monotone')
    expect(v.owner).toEqual(cloud.map(q=>Number(dist2(q,v.centers[0]!)>dist2(q,v.centers[1]!))))
  }
})
it('验证点不与训练重合，分类只用训练数据。去掉错标后三者在该网格都能分开',()=>{
  const p=setup('decision')
  for(const method of [0,1,2]){
    const a=classify({...p,method}),b=classify({...p,method,swap:0})
    expect([a.bad.length,a.miss.length]).toEqual(method?[0,12]:[2,0])
    expect(b.miss).toHaveLength(0)
    for(const pt of a.validation){
      expect(a.training.some(v=>v.x===pt.x&&v.y===pt.y)).toBe(false)
      expect(b.read(pt.x,pt.y)+b.read(-pt.x,-pt.y)).toBe(1)
    }
  }
})
it('BPE 不改原字串，向量来自 12 对上下文，方向完全相同时余弦为 1',()=>{
  for(const sweet of [0,1,3,4])for(let t=0;t<=5;t++){
    const a=tokenDemo({sweet,other:0},t)
    expect(a.parts.join('')).toBe('苹果香蕉饼干')
    expect(a.parts.length).toBe(6-Math.min(3,t))
    expect(a.vectors.flat().reduce((s,v)=>s+v,0)).toBe(12)
    expect(a.cosine).toBeCloseTo(sweet/Math.hypot(sweet,4-sweet))
  }
  expect(tokenDemo({sweet:3,other:1},5).cosine).toBeCloseTo(1/Math.sqrt(10))
})
it('中断到达和解除屏蔽取较晚者，等于截止线不算迟',()=>{
  const p=setup('realtime')
  expect(irq(p)).toMatchObject({start:6,finish:9,due:8,slack:-1,response:7})
  expect(irq({...p,mask:5}).slack).toBe(0)
  for(const mask of [0,2,10000]){
    const a=irq({...p,mask})
    expect(a.response).toBe(a.latency+3)
    expect(a.slack+a.response).toBe(p.deadline)
  }
})
it('短题名与误配过滤',()=>topics({
  fitting:['过拟合','欠拟合','overfitting'],kmeans:['k-means','k均值聚类'],decision:['逻辑回归','kNN','决策树','decision boundary'],
  tokenizer:['token','词嵌入','embedding','BPE'],realtime:['中断','实时调度','interrupt latency'],
},['网络中断','会议中断','access token','token bucket','游戏决策树']))

it('新增的相邻课题只命中对应实验',()=>{
  expect(matches('编译器的 token')).toEqual(['parsing'])
})
