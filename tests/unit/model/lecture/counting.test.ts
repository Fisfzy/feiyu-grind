/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {li,primeCount,remainders} from '../../../../src/core/model/lecture/labs/counting.js'
import {game,renewal} from '../../../../src/core/model/lecture/labs/counting-time.js'
import {setup,topics} from './lab-examples.js'
it('中英文题名，更新软件和几何布朗运动都不是这组实验',()=>{
  topics({remainders:['中国剩余定理','二次剩余','Chinese remainder theorem','quadratic residues'],
    primecount:['素数分布','素数定理','prime number theorem'],renewal:['泊松过程','等车悖论','renewal process'],
    martingale:['布朗运动','鞅','martingale','Brownian motion']},['软件更新过程','几何布朗运动','布朗桥','系统更新过程'])
})
it('M47 同余兼容、平移一个公周期和平方像反射',()=>{
  const p=setup('remainders')
  expect(remainders(p).solution).toBeUndefined()
  expect(remainders({...p,b:3})).toMatchObject({solution:9,period:12,roots:[3]})
  expect(remainders({...p,b:-3,a:-3}).solution).toBe(9)
  expect(remainders({...p,b:3,n:7}).roots).toEqual([])
  for(let m=2;m<=9;m++)for(let n=2;n<=9;n++){
    const a=remainders({...p,m,n})
    expect(a.solution!==undefined).toBe((a.b-a.a)%a.d===0)
    for(let k=1;k<n;k++)expect(a.squares[k]).toBe(a.squares[n-k])
  }
})
it('M48 2 计作第一项，累计与分段可加，li 以主值计算',()=>{
  const p=setup('primecount'),a=primeCount(p,6)
  expect(primeCount(p,0).count).toBe(1)
  expect(a).toMatchObject({count:25,last:10,density:25})
  expect(a.pi[50]!+a.last).toBe(a.count)
  expect(primeCount({limit:1000},6).count).toBe(168)
  expect(li(2)).toBeCloseTo(1.045163780117,10)
  expect(li(100)).toBeCloseTo(30.126141584,9)
})
it('M49 同种子相同车次，准点与交替空档的面积，边界恰好赶上',()=>{
  const p=setup('renewal'),a=renewal(p,2.5)
  expect(a.sample).toBeCloseTo(5.06701194283,9)
  expect(a.times).toEqual(renewal(p,1).times)
  expect(a.waiting+a.probe).toBe(a.arrival)
  expect(renewal({...p,kind:0},1)).toMatchObject({sample:5,waiting:0,theory:5})
  expect(renewal({...p,kind:2},2.5)).toMatchObject({sample:8.2,waiting:15,theory:8.2})
  expect(renewal({...p,mean:20},2.5).waiting).toBeCloseTo(2*a.waiting,11)
})
it('M50 首次猜对以后不再押，布朗路径缩放，有限封顶期望为零',()=>{
  const p=setup('martingale'),a=game(p,6)
  expect(a.values).toEqual([0,-1,-3,1,1])
  expect(a.stakes.at(-1)).toBe(0)
  expect(game(p,0).loss).toBe(0)
  expect(game({...p,horizon:4},6).points).toEqual(a.points.map(x=>2*x))
  for(const rounds of [1,4,8,30])expect(game({...p,rounds},6).expected).toBe(0)
})
