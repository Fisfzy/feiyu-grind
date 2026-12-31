/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {cosine,feed,pairLanguage} from '../../../../src/core/model/lecture/labs/assessments.js'
import {balls,lengthTrace,primeDemo} from '../../../../src/core/model/lecture/labs/assessments-proof.js'
import {frameSpec,overlap,proposals,reference,spectrum} from '../../../../src/core/model/lecture/labs/assessments-signal.js'
import {setup,topics} from './lab-examples.js'
it('复杂度、交互、视觉、语音、推荐与语言不混用',()=>{
  topics({randspace:['空间复杂度','随机化算法','Miller–Rabin'],challenge:['零知识证明','zero-knowledge proof'],
    nms:['IoU','NMS','目标检测','非极大值抑制'],windowed:['声谱图','语谱图','STFT','spectrogram'],
    recommender:['协同过滤','推荐系统','collaborative filtering'],wordpairs:['n-gram','bigram','词向量相似度','加一平滑']},
  ['网络管理系统 NMS','推荐系统设置','Instagram'])
})
it('C92 轮换不改前缀长度，两个固定整数与独立轮上界',()=>{
  const p=setup('randspace')
  expect(lengthTrace(p,6).slots).toBe(35)
  expect(lengthTrace({...p,roll:1},6).slots).toBe(10)
  for(const words of [0,1,2])for(let i=0;i<=24;i++){
    const a=lengthTrace({...p,roll:1,words},i/4),b=lengthTrace({...p,roll:0,words},i/4)
    expect(a.value).toBe(b.value);expect(a.store[a.position]).toEqual(b.store[b.position])
    if(i===24)expect(a.value).toBe(words===1?0:4)
  }
  const m=primeDemo(p,6)
  expect(m.rows[0]).toEqual({a:6,residues:[6,2,4,16],pass:true})
  expect(m.limit).toBe(1/64)
  expect(primeDemo(p,0).rows).toHaveLength(0)
  expect(primeDemo({...p,number:1},6).rejected).toBe(true)
  expect(primeDemo(p,6)).toEqual(m)
})
it('C93 换同一批球，逐轮几率减半；抽样次数和全对概率分开',()=>{
  const p=setup('challenge')
  expect(balls(p,6).blind).toBe(.125);expect(balls(p,6).count).toBe(1)
  for(let rounds=1;rounds<=32;rounds++){
    const a=balls({...p,rounds},6),b=balls({...p,rounds,sees:1},6)
    expect(b.count).toBe(rounds);expect(b.rows.map(v=>v.switched)).toEqual(a.rows.map(v=>v.switched))
    expect(a.blind).toBe(balls({...p,rounds},6*(rounds-1)/rounds).blind/2)
  }
})
it('C94 相切面积、并集对称与严格阈值、链式抑制',()=>{
  const p=setup('nms'),a=proposals(p,6)
  expect(a.pair.iou).toBe(.6)
  expect(overlap(reference,{...reference,x:60}).iou).toBe(0)
  expect(overlap(a.boxes[1]!,a.boxes[0]!)).toEqual(a.pair)
  expect(a.against[1]).toBe(1);expect(a.kept).toEqual([0,2])
  expect(proposals({...p,cut:.6},6).kept).toEqual([0,1,2])
  expect(proposals({...p,winner:1},6).kept).toEqual([1])
})
it('C95 归一化窗增益、相同频率边界和换音前的能量',()=>{
  const p=setup('windowed'),long={...p,samples:256},a=frameSpec(long,4)
  expect(a.span).toBe(64);expect(a.delta).toBe(15.625)
  expect(a.a).toBeCloseTo(.5,12);expect(a.b).toBeCloseTo(.5,12)
  expect(a.midpoint).toBe(0)
  expect(frameSpec({...long,tone:625.1},4).midpoint).toBeGreaterThan(0)
  expect(frameSpec(p,4).midpoint).toBeGreaterThan(.95)
  expect(frameSpec({...p,tone:500},4).a).toBeCloseTo(1,12)
  expect(frameSpec({...long,tone:1000,kind:1},3.6).b).toBeCloseTo(.26251711,7)
  expect(frameSpec({...p,tone:1000,kind:1},3.6).b).toBe(0)
  expect(spectrum(long)[20]![16]).toBeCloseTo(a.a,13)
})
it('C96 首次曝光、相同偏好与抽样、无点击边界',()=>{
  const p=setup('recommender'),a=feed(p,8),b=feed({...p,offer:1},8)
  expect(feed(p,0).b).toBeCloseTo(.75,13);expect(a.shown).toBe(0);expect(b.shown).toBe(8)
  expect(a.rows.map(r=>r.u)).toEqual(b.rows.map(r=>r.u))
  const c=feed({...p,b:0,c:0,offer:1},8)
  expect(c.shown).toBe(1);expect(c.clicks).toBe(0)
  for(const d of [a,b,c])expect(d.clicked).toBeLessThanOrEqual(d.shown)
})
it('C97 伪计数、概率归一、零向量和上下文余弦',()=>{
  const p=setup('wordpairs')
  expect(pairLanguage(p,0).conditional).toBe(0)
  expect(pairLanguage({...p,alpha:1},6).conditional).toBe(1/7)
  expect(cosine([0],[2])).toBeNull()
  for(const prev of [0,1,2])for(const alpha of [0,.01,1,1e6]){
    const a=pairLanguage({...p,prev,alpha},6)
    expect(a.ps.reduce((s,x)=>s+x,0)).toBeCloseTo(1,13)
    expect(a.sim).toBeCloseTo(2/Math.sqrt(221),13)
    expect(cosine(a.a,a.b)).toBe(cosine(a.b,a.a))
  }
})
