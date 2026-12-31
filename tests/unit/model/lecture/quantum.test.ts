/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {gaussian,stern,well} from '../../../../src/core/model/lecture/labs/quantum.js'
import {electronA} from '../../../../src/core/model/lecture/labs/quantum-constants.js'
import {expText,transmission} from '../../../../src/core/model/lecture/labs/quantum-tunnel.js'
import {setup,topics} from './lab-examples.js'
it('量子标题区分势阱、势垒和自旋',()=>topics({
  boxwell:['一维势阱','粒子在无限深势阱','particle in a box'],tunneling:['薛定谔方程','Schrödinger equation','量子隧穿'],
  packet:['高斯波包','测不准原理','Gaussian wave packet'],spinpath:['斯特恩-盖拉赫','Stern-Gerlach'],
},['有限深方势阱','电子自旋轨道耦合','含时薛定谔方程']))
it('节点、相位与区间积分，任一半概率都是一半',()=>{
  const p=setup('boxwell'),a=well(p,0),b=well(p,1)
  expect(a.E).toBeCloseTo(1.50412,5)
  expect(a.probability).toBeCloseTo(.1-Math.sin(.2*Math.PI)/(2*Math.PI),12)
  expect(a.density(.5)).toBe(0)
  expect(b.real(.25)).toBe(0)
  expect(b.density(.25)).toBeCloseTo(a.density(.25))
  for(const level of [1,2,28,10000]){
    expect(well({...p,left:100,right:50,level},2).probability).toBeCloseTo(.5,12)
    expect(well({...p,left:0,right:100,level},2).probability).toBeCloseTo(1,12)
  }
})
it('定态势垒解匹配解析式，包含等能极限和超厚势垒',()=>{
  const p=setup('tunneling'),w=.2
  expect(transmission(p,4).T).toBeCloseTo(1/Math.cosh(w/Math.sqrt(electronA))**2,10)
  expect(transmission({...p,energy:2},4).T).toBeCloseTo(1/(1+2*w*w/(4*electronA)),10)
  expect(transmission({...p,energy:3},4).T).toBeCloseTo(1/(1+Math.sin(w/Math.sqrt(electronA))**2/3),10)
  expect(transmission({...p,width:0},4).T).toBeCloseTo(1,12)
  expect(expText(transmission({...p,width:80},4).logT)).toMatch(/e-356/)
  for(const shape of [0,1])for(const energy of [.01,1,2,4]){
    const a=transmission({...p,energy,shape},4)
    expect(a.T+a.R).toBeCloseTo(1,10)
    expect(a.here).toBeCloseTo(a.logT,11)
  }
  const b=transmission({...p,shape:1},0)
  expect(b.T).toBeCloseTo(transmission({...p,shape:1},0,1024).T,5)
})
it('自由波包的最小积和自由演化，反转波数只改变均值方向',()=>{
  const p=setup('packet'),a=gaussian(p,0)
  expect(a.dk).toBe(.5)
  expect(gaussian({...p,sigma:.5},0).product).toBe(.5)
  const b=gaussian({...p,span:a.ts},4)
  expect(b.dx**2).toBeCloseTo(2)
  expect(b.dk).toBe(a.dk)
  expect(gaussian({...p,k:2},4).x).toBeCloseTo(-gaussian({...p,k:-2},4).x)
})
it('连续自旋测量按原始输入守恒，旁路和只留一路不能混淆',()=>{
  const p=setup('spinpath')
  expect(stern(p).plus).toBeCloseTo(.5)
  expect(stern({...p,keep:0}).plus).toBe(1)
  expect(stern({...p,keep:2}).plus).toBeCloseTo(.25)
  expect(stern({...p,keep:2,angle:180}).alive).toBe(0)
  for(const angle of [0,180,45,75])for(const keep of [0,1,2,3]){
    const a=stern({...p,angle,keep,final:70})
    expect(a.plus+a.minus).toBeCloseTo(a.alive,12)
  }
})
