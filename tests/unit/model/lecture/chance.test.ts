/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {chain,conditioning,distribution,sampleMean} from '../../../../src/core/model/lecture/labs/chance.js'
import {induction,relation} from '../../../../src/core/model/lecture/labs/chance-relations.js'
import {setup,topics} from './lab-examples.js'
it('固定共同原因消掉关联，选择共同结果引入关联，缺行不报 0',()=>{
  const p=setup('causal'),c={...p,collider:1}
  expect(conditioning(p,0).difference).toBeCloseTo(.36)
  expect(conditioning(p,4).difference).toBeCloseTo(0)
  expect(conditioning(c,0).difference).toBeCloseTo(0)
  expect(conditioning(c,4).difference).toBeCloseTo(-.2)
  expect(conditioning({...c,group:1},4).difference).toBeNull()
  for(const collider of [0,1])for(const rate of [0,.3,1]){
    const get=(group:number)=>conditioning({...p,collider,rate,group},4)
    expect(get(1).total+get(2).total).toBeCloseTo(1,12)
    expect(get(0).total).toBeCloseTo(1,12)
  }
})
it('理论期望不必在取值集合中。样本重放，方差按定义复算',()=>{
  const p=setup('expectation')
  expect(sampleMean(p,5)).toMatchObject({mean:3.5,variance:35/12,average:3.25})
  expect(sampleMean(p,3)).toEqual(sampleMean({...p},3))
  for(const size of [1,6,200])for(const kind of [0,1,2])for(const rate of [0,.31,1]){
    const a=distribution({size,kind,rate})
    expect(a.mass.reduce((s,v,j)=>s+(j+a.begin-a.mean)**2*v,0)).toBeCloseTo(a.variance,9)
    expect(a.mass.reduce((s,v,j)=>s+(j+a.begin)*v,0)).toBeCloseTo(a.mean,9)
  }
})
it('平稳流量、吸收和周期二链',()=>{
  const p=setup('steady',{initial:.4}),a=chain(p,6)
  expect(a).toMatchObject({flowAB:.12,flowBA:.12,moves:6,a:.4})
  expect(chain({...p,out:0,back:0},6)).toMatchObject({steady:null,moves:0,a:.4})
  expect(chain({...p,out:1,back:1,steps:3},6).probs).toEqual([.4,.6,.4,.6])
  expect(chain(p,3).track).toEqual(a.track.slice(0,11))
  for(const q of a.probs)expect(q*10).toBeCloseTo(4,12)
})
it('穷举 3×3 关系，3³ 个函数和 3! 个双射。缩集合时仍检查目标',()=>{
  const p=setup('mapping')
  expect(relation(p,4).bad).toBe(1)
  expect(relation({...p,targets:2,r1:2,r2:2},4)).toMatchObject({fn:true,injective:false,onto:true})
  expect(relation({...p,size:2,r1:2},4)).toMatchObject({fn:true,injective:true,onto:false})
  let f=0,b=0
  for(let i=0;i<512;i++){
    const a=relation({...p,r0:i&7,r1:(i>>3)&7,r2:i>>6},4)
    f+=+a.fn;b+=+a.both
    expect(a.cols.reduce((x,y)=>x+y,0)).toBe(a.rows.flat().length)
  }
  expect([f,b]).toEqual([27,6])
})
it('归纳步与起点独立。枚举的真值和实际能由证明推出的项不同',()=>{
  const p=setup('domino'),q=induction(p,5)
  expect(q.entries.filter(x=>x.proven).map(x=>x.n)).toEqual([1,3,5,7,9])
  expect(induction({...p,stride:0},5).all).toBe(true)
  expect(induction({...p,claim:1},5).base).toBe(false)
  expect(induction({...p,base:0},5).entries.some(x=>x.proven)).toBe(false)
  for(const cut of [1,5,9]){
    const a=induction({...p,stride:0,claim:2,cut},5*cut/9)
    expect(a.now).toMatchObject({sum:(cut+1)**2,trueAt:false,link:false})
  }
})
it('识别平稳分布和归纳法等短题目',()=>topics({
  causal:['因果推断','混杂变量','collider bias'],expectation:['数学期望','二项分布','expected value'],
  steady:['马尔可夫链','stationary distribution'],mapping:['单射','双射','surjective'],domino:['数学归纳法','proof by induction'],
},['鱼龙混杂','隐马尔可夫模型','单射频天线','结构归纳法']))
