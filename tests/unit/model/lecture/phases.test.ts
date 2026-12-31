/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {edgeChain,gasLimit} from '../../../../src/core/model/lecture/labs/phases.js'
import {buildLight} from '../../../../src/core/model/lecture/labs/phases-light.js'
import {rods,softPath} from '../../../../src/core/model/lecture/labs/phases-soft.js'
import {setup,topics} from './lab-examples.js'
it('四种低温、软物质和光学主题，排除终端连接、显示屏和 CPU',()=>{
  topics({condensation:['超流','玻色凝聚','Bose-Einstein condensation'],
    edgestates:['SSH 链','拓扑材料','SSH model'],softmatter:['液晶','高分子链','胶体','soft matter'],
    doubling:['非线性光学','倍频','相位匹配','second harmonic generation']},['SSH 登录','SSH 密钥','超流行','液晶电视','CPU 倍频'])
})
it('P71 稀释八倍、零温、临界点与 Landau 极限',()=>{
  const p=setup('condensation'),a=gasLimit(p,6)
  expect(a.tc).toBeCloseTo(397.91487,5)
  expect(gasLimit({...p,density:.125},6).tc).toBeCloseTo(a.tc/4,10)
  expect(a.fraction(0)).toBe(1)
  expect(a.fraction(a.tc)).toBe(0)
  expect(a.ratio(0,0)).toBe(0)
  expect(a.ratio(0,2)).toBe(2)
})
it('P72 直接将本征向量代回每个格点，查正负能量配对与概率和，含断键及简并',()=>{
  const p=setup('edgestates'),a=edgeChain(p),b=edgeChain({...p,swap:1})
  expect(a.gap).toBe(1)
  expect(a.gap).toBe(b.gap)
  expect(a.edge).toBeCloseTo(.75133348,7)
  expect(b.edge).toBeCloseTo(.1204034,6)
  expect(a.pair&&!b.pair).toBe(true)
  expect(edgeChain({...p,inner:0}).edge).toBe(1)
  for(const cells of [2,6,12])for(const inner of [0,.01,.5,1,2])for(const outer of [0,1]){
    const q=edgeChain({...p,cells,inner,outer})
    expect(q.weights.reduce((s,v)=>s+v)).toBeCloseTo(1,10)
    let err=0
    q.states.forEach(({u,E},k)=>{
      err=Math.max(err,Math.abs(E+q.states[q.n-1-k]!.E))
      u.forEach((v,i)=>{
        const y=(q.links[i-1]??0)*(u[i-1]??0)+(q.links[i]??0)*(u[i+1]??0)
        err=Math.max(err,Math.abs(y-E*v))
      })
    })
    expect(err).toBeLessThan(1e-11)
  }
})
it('P73 棒反向不改变取向序。链每段长 1，球半径四倍，同种子位移减半',()=>{
  const p=setup('softmatter')
  expect(rods(p,1).S).toBeCloseTo(rods({...p,reverse:1},4).S)
  expect(rods({...p,align:0},3).S).toBeCloseTo(0)
  expect(rods({...p,align:1},3).S).toBeCloseTo(1)
  const a=softPath({...p,kind:1},6)
  expect(a.rms).toBe(8)
  a.spots.slice(1).forEach((v,i)=>expect(Math.hypot(v.x-a.spots[i]!.x,v.y-a.spots[i]!.y)).toBeCloseTo(1))
  const b=softPath({...p,kind:2},6),c=softPath({...p,kind:2,radius:2},6)
  expect(b.D).toBeCloseTo(.4394742,6)
  expect(b.rms).toBeCloseTo(2*c.rms)
  expect(b.distance).toBeCloseTo(2*c.distance)
})
it('P74 倍频波长、零失配极限、首次相消，反号失配共轭等强',()=>{
  const p=setup('doubling'),a=buildLight(p,6)
  expect(a.wavelength).toBe(532)
  expect(a.now.relative).toBe(0)
  expect(a.at(1).relative).toBeCloseTo(100/Math.PI**2)
  expect(buildLight({...p,mismatch:0},3).now.relative).toBe(25)
  for(const t of [0,1,2.7,5,6]){
    const b=buildLight(p,t).now,c=buildLight({...p,mismatch:-p.mismatch!},t).now
    expect(b.re).toBeCloseTo(c.re)
    expect(b.im).toBeCloseTo(-c.im)
    expect(b.relative).toBeCloseTo(100*(c.re**2+c.im**2))
  }
})
