/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {intersections,tangent} from '../../../../src/core/model/lecture/labs/varieties.js'
import {filtration,rips} from '../../../../src/core/model/lecture/labs/varieties-holes.js'
import {chord,factorization,factors,multiply,norm} from '../../../../src/core/model/lecture/labs/varieties-number.js'
import {setup,topics} from './lab-examples.js'
it('元素和理想、点加法、计重、对偶数、同调的选题',()=>{
  topics({idealclasses:['唯一分解失效','理想分解','ideal factorization'],elliptic:['椭圆曲线加法','elliptic curve group law'],
    bezout:['贝祖定理','交点重数','Bézout theorem'],infinitesimal:['概形','代数簇','dual numbers'],
    persistence:['持久同调','同调群','persistent homology']},['生态文明理念','椭圆曲线密码','音乐同调','同调音乐'])
})
it('M71 两边的元素范数相乘，乘积理想含于主理想且指数相同',()=>{
  expect(multiply([1,1],[1,-1])).toEqual([6,0])
  expect(norm([0,0])).toBe(0)
  for(const [factor,x] of factors.entries()){
    const a=factorization(setup('idealclasses',{factor}))
    expect(a.index).toBe(norm(x))
    expect(a.includes&&a.together).toBe(true)
    for(const y of factors)expect(norm(multiply(x,y))).toBe(norm(x)*norm(y))
  }
})
it('M72 水平弦、切线与竖线，6 个选点两两对换和曲线等式',()=>{
  const p=setup('elliptic')
  expect(chord(p).sum).toEqual([-1,-1])
  expect(chord({...p,modular:1}).sum).toEqual([4,4])
  expect(chord({...p,second:1}).sum).toEqual([.25,-.875])
  expect(chord({...p,second:4}).sum).toBeNull()
  for(const modular of [0,1])for(let first=0;first<6;first++)for(let second=0;second<6;second++){
    const q=chord({modular,first,second})
    expect(q.sum).toEqual(chord({modular,first:second,second:first}).sum)
    if(q.sum){
      const [x,y]=q.sum,v=y*y-x**3+x-1
      expect(modular?Math.abs(v%5):v).toBeCloseTo(0)
    }
  }
})
it('M73 重根、非实点、无穷远点都记入 2 次总数',()=>{
  expect(intersections(setup('bezout'))).toMatchObject({real:1,mult:2})
  expect(intersections({vertical:1,offset:-1}).infinity).toBe(1)
  expect(intersections({vertical:0,offset:-1}).nonreal).toBe(2)
  for(const vertical of [0,1])for(const offset of [-19,-.0001,0,.0001,9])expect(intersections({vertical,offset}).total).toBe(2)
})
it('M74 相同实点的切向量不同，二次条件不会恢复，反向向量仍相切',()=>{
  const p=setup('infinitesimal')
  expect(tangent(p)).toMatchObject({space:1,dim:0,first:true,full:false})
  expect(tangent({...p,shape:0}).first).toBe(false)
  for(let shape=0;shape<4;shape++){
    expect(tangent({shape,u:0,v:0}).first).toBe(true)
    expect(tangent({shape,u:2,v:3}).first).toBe(tangent({shape,u:-2,v:-3}).first)
  }
  expect(tangent({shape:2,u:1,v:0})).toMatchObject({first:true,full:false})
})
it('M75 六点矩形族的区间含左端不含右端，同长边同批处理',()=>{
  const p=setup('persistence')
  expect(filtration(p,0)).toMatchObject({h0:6,h1:0})
  expect(filtration(p,1.3)).toMatchObject({h0:1,h1:2})
  expect(filtration(p,Math.SQRT2).h1).toBe(1)
  expect(filtration(p,Math.hypot(1.3,1)).h1).toBe(0)
  for(const right of [.5,1,1.3,2]){
    const a=rips({...p,right}),b=rips({...p,right:1,left:right})
    expect(a.holes).toEqual(b.holes)
    expect(a.holes).toHaveLength(2)
    expect(a.holes.map(v=>v.end).sort()).toEqual([Math.SQRT2,Math.hypot(right,1)].sort())
    expect(filtration({...p,right},a.end)).toMatchObject({h0:1,h1:0})
  }
})
