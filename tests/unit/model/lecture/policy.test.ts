/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {explore,gridValues,transformed} from '../../../../src/core/model/lecture/labs/policy.js'
import {contextSteps,filterTokens} from '../../../../src/core/model/lecture/labs/policy-context.js'
import {setup,topics} from './lab-examples.js'
it('缓存、决策、投影的课题与同名词',()=>topics({
  kvreuse:['KV cache','上下文窗口','top-p 采样','top-k sampling'],qgrid:['Q-learning','MDP','格子世界','Markov decision process'],
  bandit:['多臂老虎机','策略梯度','policy gradient'],perspective:['先平移再旋转','透视投影','perspective projection'],
},['top-k query','摄影技巧','素描的透视投影']))
it('逐步输入与重算。概率截取后总和 1，容量和累计相等的边界',()=>{
  const p=setup('kvreuse')
  expect(filterTokens(p)).toMatchObject({n:2,token:1})
  expect(contextSteps(p).at(-1)).toMatchObject({work:4,past:3})
  expect(contextSteps({...p,cache:0}).at(-1)!.work).toBe(10)
  expect(contextSteps({...p,separate:1}).at(-1)).toMatchObject({past:0,used:1,work:1})
  expect(contextSteps({...p,window:4}).at(-1)!.generated).toBe(false)
  expect(filterTokens({...p,topk:4,topp:.7}).n).toBe(2)
  for(const topk of [1,2,3,4])for(const topp of [.001,.7,1]){
    const f=filterTokens({...p,topk,topp,draw:.999999})
    expect(f.token).toBe(f.n-1)
    expect(f.probabilities.reduce((a,b)=>a+b)).toBeCloseTo(1)
  }
})
it('短路 2 与远路 4，更新顺序影响前几步，零折扣只保留眼前奖励',()=>{
  const p=setup('qgrid'),rows=gridValues(p)
  expect(rows[3]!.values).toEqual([2,0,5])
  expect(rows[6]!.values).toEqual([2,4,5])
  expect(gridValues({...p,alpha:0}).at(-1)!.values).toEqual([0,0,0])
  for(const backward of [0,1])for(const gamma of [0,.1,1]){
    const a=gridValues({...p,backward,gamma})
    expect(a.at(-1)!.values).toEqual([2,5*gamma,5])
    expect(a[3]!.values[1]).toBe(backward?5*gamma:0)
  }
})
it('各臂固定奖励流，探索率 0 回到贪心。策略梯度按既往基线更新',()=>{
  const p=setup('bandit'),a=explore(p),b=explore({...p,mode:1})
  expect(a[2]).toMatchObject({hits:[1,0],after:0})
  expect(a.at(-1)!.total).toBe(7)
  expect(b.at(-1)).toMatchObject({tries:[6,14],total:13})
  expect(explore({...p,mode:1,epsilon:0}).map(s=>s.played)).toEqual(a.map(s=>s.played))
  const first=explore({...p,mode:2,a:1,b:1})[1]!
  expect(first.after).toBeCloseTo(1/(1+Math.exp(-p.rate!*(first.played-.5))))
  for(const data of [a,b,explore({...p,mode:2})]){
    data.forEach((s,i)=>{
      expect(s.tries[0]!+s.tries[1]!).toBe(i)
      expect(s.hits[0]!+s.hits[1]!).toBe(s.total)
      expect(s.after).toBeGreaterThanOrEqual(0)
      expect(s.after).toBeLessThanOrEqual(1)
    })
  }
})
it('旋转平移不可交换。零角度重合，深度加倍像长减半，物体各边的长度比例不随转角改变',()=>{
  const p=setup('perspective'),a=transformed(p,4),b=transformed({...p,movefirst:1},4)
  expect(a.tip).toEqual({x:1,y:.5})
  expect(b.tip.x).toBeCloseTo(0)
  expect(b.tip.y).toBe(1.5)
  expect(transformed({...p,turn:0},4).tip).toEqual(transformed({...p,turn:0,movefirst:1},4).tip)
  for(const movefirst of [0,1])for(const turn of [-150,0,70,180])for(const depth of [1,4,8]){
    const v=transformed({...p,movefirst,turn,depth},4)
    expect(Math.hypot(v.tip.x-v.origin.x,v.tip.y-v.origin.y)).toBeCloseTo(2/depth)
  }
})
