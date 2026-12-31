/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {classAxes,cloudFrame,diffuse,jacobian,posterior} from '../../../../src/core/model/lecture/labs/learners.js'
import {lookup} from '../../../../src/core/model/lecture/labs/learners-context.js'
import {setup,topics} from './lab-examples.js'
it('机器学习与语言模型的课题',()=>topics({
  axesfit:['主成分分析','SVM','PCA'],unroll:['梯度消失','残差连接','RNN'],diffusion:['扩散模型','DDPM','diffusion models'],
  entropy:['气体扩散模型'],retrieval:['RAG','检索增强生成','document chunking']
},['rag doll','PCA 镇痛']))
it('整体旋转不改变投影方差。标签轴垂直两排，特征值相同则固定取沿排方向',()=>{
  const p=setup('axesfit')
  expect(classAxes(p)).toMatchObject({vx:6,vy:1,kept:0})
  expect(classAxes({...p,gap:Math.sqrt(6)}).tied).toBe(true)
  for(const svm of [0,1])for(const gap of [1,3])for(const angle of [-180,0,40,90]){
    const a=classAxes({...p,svm,angle,gap})
    expect(a.variance).toBeCloseTo(a.points.reduce((v,u)=>v+(u.x*a.f+u.y*a.g)**2,0)/6)
    expect(a.kept).toBe(svm||gap>2?3:0)
  }
})
it('标量梯度连乘，负号奇偶与零边界',()=>{
  const p=setup('unroll')
  expect(+jacobian(p,10).text).toBeCloseTo(1/1024,8)
  expect(+jacobian({...p,residual:1},10).text).toBeCloseTo(57.665,3)
  expect(jacobian({...p,weight:0},1).log).toBeNull()
  for(const weight of [-1,0,.5,1])for(const residual of [0,1])for(const n of [0,1,2,5,10])
    expect(+jacobian({weight,residual},n).text).toBeCloseTo((weight+residual)**n,3)
})
it('二点先验的后验对称，反向随机性与正向隔离。终点只在支持集内',()=>{
  const p=setup('diffusion'),a=diffuse(p),b=diffuse({...p,resample:6})
  expect(posterior(0,1,.3,8)).toBe(.5)
  for(let k=1;k<=8;k++)expect(posterior(1,1,.3,k)+posterior(-1,1,.3,k)).toBeCloseTo(1,12)
  expect(cloudFrame(p,8).prob).toBeCloseTo(.607829219,8)
  expect(a.slice(0,9)).toEqual(b.slice(0,9))
  expect([a[16]![0]!.x,b[16]![0]!.x]).toEqual([-1,1])
  for(const beta of [.0001,.9999])expect(diffuse({...p,beta})[16]!.every(v=>v.y===0&&Math.abs(v.x)===1)).toBe(true)
})
it('检索与截断分别造成依据缺失。检索输出有序，片段内部顺序不变',()=>{
  const p=setup('retrieval')
  expect(lookup(p)).toMatchObject({indices:[0,1,2],found:false})
  expect(lookup({...p,chunk:4,budget:3})).toMatchObject({found:true,complete:false})
  expect(lookup({...p,chunk:4})).toMatchObject({visible:[4,5,6,7],complete:true})
  for(let chunk=1;chunk<=8;chunk++){
    const a=lookup({...p,chunk,budget:1,top:8})
    expect(new Set(a.indices).size).toBe(8)
    expect(a.complete).toBe(false)
  }
})
