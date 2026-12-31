/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {expansion,interferometer} from '../../../../src/core/model/lecture/labs/gravity.js'
import {restricted} from '../../../../src/core/model/lecture/labs/gravity-points.js'
import {sequence,tov,whiteRadius} from '../../../../src/core/model/lecture/labs/gravity-star.js'
import {checkModel} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'

it('天体、背景辐射、波和三体课题不误配小说、银行',()=>{
  topics({compactstar:['白矮星','中子星','Chandrasekhar limit'],lastscatter:['宇宙微波背景','暗能量','CMB','dark energy'],
    strain:['引力波','LIGO','gravitational waves'],lagrange:['拉格朗日点','三体问题','Lagrange points','three-body problem']},
    ['小说三体问题的作者','招商银行 CMB'])
})
it('P75 冷白矮星单调到模型上限，TOV 首峰两边回落，步长减半',()=>{
  expect(whiteRadius(.6)).toBeCloseTo(8658.067,2)
  expect(whiteRadius(1.2)).toBeCloseTo(3846.4742,2)
  expect(whiteRadius(1.44)).toBeNull()
  expect(whiteRadius(2)).toBeNull()
  const {peak}=sequence()
  expect(peak.mass).toBeCloseTo(1.63728,4)
  expect(peak.density).toBeCloseTo(3.181,2)
  for(const r of [.1,1.5,3,3.4,6,12]){
    const a=tov(r),b=tov(r,.002)
    expect(a.mass).toBeLessThan(peak.mass)
    expect(a.mass).toBeCloseTo(b.mass,5)
    expect(a.radius).toBeCloseTo(b.radius,4)
    expect(a.radius).toBeGreaterThan(a.mass*2*1.47662504)
  }
})
it('P76 热谱红移与各向同性，尘埃极限和有 Λ 时尺度与时间互逆',()=>{
  const p=setup('lastscatter'),a=expansion(p,6)
  expect(a.source).toBe(2972.975)
  expect(expansion({...p,redshift:0},0).source).toBe(2.725)
  expect(expansion({...p,observer:.6},0).source).toBe(a.source)
  expect(a.transition).toBeCloseTo(Math.cbrt(3/14),10)
  expect(a.acceleration).toBeCloseTo(.55)
  for(const lambda of [0,1e-8,.7,.95])for(const f of [.1,.4,1]){
    const b=expansion({...p,lambda},6)
    expect(b.scale(b.time(f))).toBeCloseTo(f,10)
    if(!lambda)expect(b.time(f)/b.end).toBeCloseTo(f**1.5)
  }
})
it('P77 两臂改变量相反，转 45° 盲向，长波近似域外拒绝',()=>{
  const p=setup('strain'),a=interferometer(p,6)
  expect(a.diff).toBe(4)
  expect(a.optical).toBeCloseTo(16*Math.PI/1064,12)
  expect(interferometer(p,3).arm).toBe(-2)
  expect(interferometer(p,1.5).arm).toBe(0)
  const blind=interferometer({...p,angle:45},6)
  expect(blind.diff).toBe(0)
  expect(blind.transform(1,0)).toEqual({x:1,y:.2})
  expect(interferometer({...p,amplitude:0},6).transform(1,0)).toEqual({x:1,y:0})
  expect(checkModel({type:'physics',id:'a',model:'strain',params:[{key:'frequency',value:1000}]}).join(' ')).toContain('long-wavelength')
})
it('P78 平衡时离心项抵消，等质量 L1 与扰动时雅可比常数',()=>{
  const p=setup('lagrange')
  expect(restricted(p,6).gravity).toBeCloseTo(.83691309,7)
  expect(restricted({...p,mu:.5},6).gravity).toBe(0)
  for(const mu of [1e-9,.012151,.5])for(const point of [1,2,3,4,5]){
    const a=restricted({...p,mu,point},6)
    expect(Math.hypot(a.g.gx+a.q.x,a.g.gy+a.q.y)).toBeLessThan(1e-12)
    if(point>3){expect(a.g.r).toBeCloseTo(1);expect(a.g.s).toBeCloseTo(1)}
    for(const offset of [-2,2]){
      const b=restricted({...p,mu,point,offset,frame:1},6)
      expect(b.C).toBeCloseTo(b.initial,9)
      expect(b.drift).toBeGreaterThan(0)
    }
  }
})
