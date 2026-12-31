/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {mediation} from '../../../../src/core/model/lecture/labs/constructions.js'
import {explicit,heights,powers,residual} from '../../../../src/core/model/lecture/labs/constructions-primes.js'
import {permutations,roots,series} from '../../../../src/core/model/lecture/labs/constructions-roots.js'
import {characters,turn} from '../../../../src/core/model/lecture/labs/constructions-rotation.js'
import {setup,topics} from './lab-examples.js'
it('泛性质、可解性、特征标、双覆盖和零点各自命中',()=>{
  topics({universal:['泛性质','余积','categorical product'],quintic:['五次方程','伽罗瓦群','Galois theory'],
    characters:['表示论','群表示','character table'],spinors:['旋量','SU(2)','SO(3)','Lie algebra'],
    zetawaves:['黎曼猜想','ζ函数零点','Riemann hypothesis']},['微信群表示欢迎','信号覆盖','六次方程','不可约多项式'])
})
it('M66 逐点存在性和唯一性。拉回只有两个兼容对，余积额外点有两种取值',()=>{
  const p=setup('universal')
  expect(mediation(p).counts).toEqual([2,1,1,1])
  expect(mediation({...p,kind:2,shape:0}).counts).toEqual([null,1,1,null])
  expect(mediation({...p,kind:1,shape:1}).counts).toEqual([1,0,0,1])
  expect(mediation({...p,kind:1}).counts).toEqual([2,2,2,2])
  for(let kind=0;kind<3;kind++)for(let shape=0;shape<3;shape++)expect(mediation({...p,kind,shape}).unique).toBe(shape===0)
})
it('M67 根代回方程，群的导出列和共轭的对合性',()=>{
  expect(series(true).orders).toEqual([4,1])
  expect(series(false).orders).toEqual([120,60,60])
  for(const unity of [0,1]){
    const p=setup('quintic',{unity})
    expect(permutations(p,1).fixed).toBe(unity?1:3)
    expect(permutations(p,2).perm).toBe('01234')
    for(const {x,y} of roots(!!unity)){
      let a=1,b=0
      for(let j=0;j<5;j++)[a,b]=[a*x-b*y,b*x+a*y]
      expect(a).toBeCloseTo(unity?1:4*x-2,11)
      expect(b).toBeCloseTo(unity?0:4*y,11)
    }
  }
})
it('M68 换基迹不变，完整内积为整数，维数可复原',()=>{
  const p=setup('characters')
  expect(characters(p,6).chi).toEqual([3,1,0])
  expect(characters({...p,rep:1},6).chi).toEqual([3,1,0])
  expect(characters({...p,rep:3},6).mult).toEqual([0,1,0])
  for(let rep=0;rep<5;rep++){
    const a=characters({...p,rep},6)
    expect(a.mult.every(Number.isInteger)).toBe(true)
    expect(a.mult[0]!+a.mult[1]!+2*a.mult[2]!).toBe(a.dimension)
  }
})
it('M69 双覆盖和相对相位，单位范数与交换子反对称',()=>{
  const p=setup('spinors')
  expect(turn(p,4)).toMatchObject({x:1,c:-1,plus:0})
  expect(turn(p,8).plus).toBe(1)
  for(const epsilon of [.0001,10,45,180]){
    const a=turn({...p,epsilon},1)
    expect(Math.hypot(...a.loop)).toBeCloseTo(1,12)
    expect(Math.hypot(a.x,a.y)).toBeCloseTo(1,12)
    expect(a.ratio).toBeCloseTo(-turn({...p,epsilon,order:1},1).ratio,11)
    expect(turn({...p,epsilon,order:2},1).ratio).toBeCloseTo(0)
  }
  expect(turn({...p,epsilon:.01},0).ratio).toBeCloseTo(1,6)
})
it('M70 真值半权，截断的基项、共轭对实部与选点复算',()=>{
  const a=explicit(setup('zetawaves'),8)
  expect(powers(8).map(r=>r.n)).toEqual([2,3,4,5,7,8])
  expect(a.psi).toBeCloseTo(Math.log(420)+.5*Math.log(2),12)
  expect(a.estimate).toBeCloseTo(-1.653315241,8)
  const x=2,v=heights[0]!
  expect(residual(x,0)).toBeCloseTo(-Math.log(2*Math.PI)-.5*Math.log(.75),12)
  const term=(y:number)=>Math.sqrt(x)*Math.cos(y*Math.log(x)-Math.atan2(y,.5))/Math.hypot(.5,y)
  expect(residual(x,1)-residual(x,0)).toBeCloseTo(-term(v)-term(-v),12)
  expect(heights).toHaveLength(32)
})
