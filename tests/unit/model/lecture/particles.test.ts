/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {alphaZ,beta,fieldOscillator,mu,mz,runningAt,scaleRun,vertices} from '../../../../src/core/model/lecture/labs/particles.js'
import {breaking,channel} from '../../../../src/core/model/lecture/labs/particles-checks.js'
import {setup,topics} from './lab-examples.js'
it('场论与粒子物理的短题及提问，避开学习法、图片量化和标准模型训练',()=>{
  topics({fieldmode:['场的量子化','量子场论','field quantization'],vertex:['费曼图','虚光子','Feynman diagram'],
    running:['重整化','跑动耦合','running coupling'],reaction:['标准模型','重子数','lepton number'],
    higgs:['希格斯机制','自发对称破缺','Higgs mechanism']},['标准模型训练','费曼学习法','图片量化','工作场合'])
})
it('P62 模式正交，真空与节点没有新增方差，积分新增方差为 n/ω',()=>{
  const p=setup('fieldmode'),a=fieldOscillator(p)
  expect(a.energy).toBeCloseTo(Math.SQRT2)
  expect(a.excess[2]).toBe(0)
  expect(a.excess[1]).toBeCloseTo(1/(6*Math.SQRT2))
  expect(fieldOscillator({...p,quanta:0}).total).toEqual(a.vacuum)
  for(const mode of a.grid){
    const b=fieldOscillator({...p,mode,quanta:4,mass:0})
    expect(b.excess.reduce((s,v)=>s+v)*b.freq).toBeCloseTo(4,11)
    for(const k of b.grid){
      const c=fieldOscillator({...p,mode:k})
      expect(b.profile.reduce((s,v,i)=>s+v*c.profile[i]!,0)).toBeCloseTo(Number(k===mode),11)
    }
  }
})
it('P63 换线、阈值与转角，四动量平方与 μ 子壳条件一致',()=>{
  const p=setup('vertex',{incoming:0})
  expect(vertices(p).virtual).toBe(62500)
  expect(vertices({...p,outgoing:2}).allowed).toBe(false)
  expect(vertices({...p,beam:mu}).mom).toBe(0)
  expect(vertices({...p,beam:mu-.001}).mom).toBeNull()
  for(const theta of [0,21,90,180]){
    const v=vertices({...p,theta})
    expect(v.px!**2+v.py!**2+mu**2).toBeCloseTo(p.beam!**2,8)
    expect(v.virtual).toBe(v.cm**2)
  }
})
it('P64 参考点、两端、往返换标及倒数的线性关系',()=>{
  const p=setup('running')
  expect(scaleRun(p,0).value).toBeCloseTo(.118)
  expect(scaleRun(p,6).value).toBeCloseTo(.173083636,8)
  for(const scale of [5,10,mz,160,170]){
    const a=runningAt(alphaZ,scale)
    expect(1/a-1/alphaZ).toBeCloseTo(beta*Math.log(scale/mz)/(2*Math.PI),12)
    expect(1/(1/a+beta*Math.log(mz/scale)/(2*Math.PI))).toBeCloseTo(alphaZ,12)
    expect(scaleRun({...p,scale},3).q**2).toBeCloseTo(scale*mz,8)
  }
})
it('P65 入射 p+e，光子与中微子不同，边界光子应有正能，交换出射槽不改结果',()=>{
  const p=setup('reaction'),a=channel(p)
  expect(a.diff).toEqual([0,0,-1])
  expect(channel({...p,second:5}).ok).toBe(true)
  expect(channel({...p,second:5,energy:a.threshold}).open).toBe(false)
  expect(channel({...p,second:5,energy:939}).ok).toBe(false)
  for(let first=0;first<10;first++)for(let second=0;second<10;second++){
    const q=channel({...p,first,second}),r=channel({...p,first:second,second:first})
    expect(q.diff).toEqual(r.diff)
    expect(q.ok).toBe(r.ok)
  }
})
it('P66 规范耦合为 0 时即使破缺也无规范质量，势能镜面对称，曲率独立验证',()=>{
  const p=setup('higgs')
  expect(breaking(p)).toMatchObject({v:1,min:-.25,vector:.5,curvature:2})
  expect(breaking(p).valence).toBeCloseTo(9.02)
  expect(breaking({...p,charge:0}).vector).toBe(0)
  for(const squared of [-2,0,2]){
    const q=breaking({...p,squared}),f=q.potential,h=.0001
    expect(f(-q.v)).toBe(q.min)
    expect((f(q.v+h)+f(q.v-h)-2*q.min)/h**2).toBeCloseTo(q.radial**2,6)
  }
})
