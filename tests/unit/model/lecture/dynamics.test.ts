/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {direction,kernel,membrane,portrait} from '../../../../src/core/model/lecture/labs/dynamics.js'
import {bifurcations,escapeSet,levels,logistic,orbitMap} from '../../../../src/core/model/lecture/labs/dynamics-map.js'
import {setup,topics} from './lab-examples.js'
it('偏微分方程、动力系统和分形按短课题选用',()=>{
  topics({heatkernel:['热方程','热传导方程','heat equation','扩散方程'],membrane:['波动方程','调和函数','Laplace equation'],
    phaseplane:['双稳态','相平面','捕食者与猎物','predator-prey'],logistic:['logistic 映射','分岔图','logistic map'],fractal:['分形','Mandelbrot 集','Sierpinski triangle']},
    ['热核反应','形状分组'])
})
it('M27 正时间有正尾部，脉冲归一，远处极小值仍有读数',()=>{
  const p=setup('heatkernel'),a=kernel(p,4)
  expect(a.relative(2)).toBeCloseTo(Math.exp(-1),13)
  expect(a.density).toBe('0.10378')
  expect(kernel(p,0).density).toBe('0')
  expect(kernel(p,.04).density).toBe('1.049e-43')
  expect(kernel({...p,x:100},.04).density).not.toBe('0')
  let area=0
  for(let i=-1200;i<=1200;i++)area+=a.relative(i/100)*Math.exp(a.logpeak)/100
  expect(area).toBeCloseTo(1,11)
  expect(a.peakAt).toBe(2)
})
it('M28 固定边界，调和解有限差分的和为零，波峰突破上界',()=>{
  const p=setup('membrane'),a=membrane(p,2),b=membrane({...p,wave:1},2)
  expect(a.z).toBe(0);expect(b.z).toBe(.5)
  for(const u of [0,.2,.5,.8,1]){
    expect(a.u(1,u)).toBe(b.u(1,u))
    expect(a.u(u,0)).toBe(b.u(u,0))
    expect(a.u(u,.6)+a.u(u,.4)+a.u(u-.1,.5)+a.u(u+.1,.5)).toBeCloseTo(4*a.u(u,.5),13)
  }
  expect(membrane({...p,wave:1},6).z).toBeCloseTo(-b.z,13)
})
it('M29 正初值守恒，鞍点稳定流形与两侧吸引域分开',()=>{
  const p=setup('phaseplane')
  expect(direction(false,1.6,1)[1]).toBeCloseTo(.6,12)
  expect(Math.abs(portrait(p,10).drift)).toBeLessThan(1e-8)
  expect(portrait({...p,x:1},10).x).toBe(1)
  expect(portrait({...p,x:1,y:2,double:1},10).x).toBe(1)
  expect(portrait({...p,x:.8,double:1},10).x+portrait({...p,x:1.2,double:1},10).x).toBeCloseTo(2,12)
})
it('M30 区间端点、镜像与可重放的近邻分离',()=>{
  const p=setup('logistic')
  expect(logistic(3.9,.2)).toBeCloseTo(.624,12)
  expect(logistic(4,1)).toBe(0)
  expect(logistic(4,.5)).toBe(1)
  expect(logistic(3.2,.75)).toBe(logistic(3.2,.25))
  expect(orbitMap(p,8).diff).toBeCloseTo(.09751853,7)
  expect(orbitMap(p,4).a).toEqual(orbitMap(p,8).a.slice(0,25))
  expect(bifurcations(3.2)[0]).toBe(bifurcations(3.2)[2])
})
it('M31 极限集维数来自自相似比，半径等于 2 不作逃逸，有限截止给未决',()=>{
  const a=levels(setup('fractal'),8)
  expect(a.count).toBe(243);expect(a.area).toBeCloseTo(100*a.count/a.scale**2,12)
  expect(escapeSet(-2,0,200).escape).toBe(0)
  expect(escapeSet(.5,.5,10).escape).toBe(5)
  expect(escapeSet(-.75,.1,32).escape).toBe(0)
  expect(escapeSet(-.75,-.1,33).escape).toBe(33)
})
