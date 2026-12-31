/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {elements,multiresolution,unilateral} from '../../../../src/core/model/lecture/labs/approximations.js'
import {area,cells,searchTree} from '../../../../src/core/model/lecture/labs/approximations-cells.js'
import {setup,topics} from './lab-examples.js'

it('算子谱、小波、有限元、凸包和整数规划的中英文短题和提问',()=>{
  topics({spectrumshift:['算子的谱','单侧右移位','operator spectrum'],haar:['小波','小波变换','wavelet transform'],
    finiteelement:['有限元','有限元法','finite element method'],voronoi:['凸包','Voronoi 图','convex hull'],
    branchbound:['整数规划','整数线性规划','分支定界','integer linear programming','branch and bound']},
    ['小波菜','小波同学','有限元软件安装','混合整数规划','自伴算子的谱'])
})
it('M76 移位后第 N 项仍计入范数。旋转 λ 不改残差，λ=0 时范数为 1',()=>{
  expect(unilateral(setup('spectrumshift')).residual).toBeCloseTo(.5)
  for(const terms of [1,3,128,1e8]){
    expect(unilateral({radius:0,terms,angle:45}).residual).toBeCloseTo(1)
    for(const angle of [-90,0,37,180]){
      const a=unilateral({radius:1,terms,angle})
      expect(a.residual**2).toBeCloseTo(2/terms,11)
      expect(a.head.every(z=>Math.abs(Math.hypot(z.re,z.im)-a.c)<1e-12)).toBe(true)
    }
  }
})
it('M77 位移 8 格相位反向，定值无细节，重建保能量和平移幅度',()=>{
  expect(multiresolution(setup('haar'),2).out[3]).toBeCloseTo(.25)
  expect(multiresolution({start:10,width:1},0).bins[1]!.phase).toBeCloseTo(135)
  expect(multiresolution({start:5,width:16},3).bands.flat().every(x=>!x)).toBe(true)
  for(const width of [1,3,8,16])for(const start of [0,3,10,15]){
    const a=multiresolution({width,start},4),b=multiresolution({width,start:0},4)
    expect(a.error).toBeCloseTo(0,12)
    expect(a.energy).toBeCloseTo(width,12)
    a.bins.forEach((z,i)=>expect(z.mod).toBeCloseTo(b.bins[i]!.mod,11))
  }
})
it('M78 3 段低 1/12，端点全由支座受力，逐个内点对回 Green 函数及刚度方程',()=>{
  expect(elements(setup('finiteelement')).error).toBeCloseTo(1/12)
  expect(elements({load:.5,elements:2}).error).toBe(0)
  for(const n of [1,3,7,32,4096])for(const a of [0,.375,.5,1]){
    const q=elements({load:a,elements:n})
    expect(q.rhs.reduce((s,v)=>s+v)).toBeCloseTo(1)
    expect(q.error).toBeCloseTo(q.f*(1-q.f)/n,10)
    let diff=0
    for(let i=1;i<n;i++){
      diff=Math.max(diff,Math.abs(q.u[i]!-Math.min(i/n,a)*(1-Math.max(i/n,a))),Math.abs(n*(2*q.u[i]!-q.u[i-1]!-q.u[i+1]!)-q.rhs[i]!))
    }
    expect(diff).toBeLessThan(1e-10)
  }
})
it('M79 凸包增加一个三角形，重合并站，共圆不画任意对角线，裁剪后各格铺满',()=>{
  expect(cells({x:5,y:2}).total).toBe(18)
  expect(cells({x:0,y:0}).edges).toHaveLength(4)
  expect(cells({x:2,y:2}).edges).toHaveLength(8)
  for(const x of [-4,0,2,4,5])for(const y of [-3,0,2,4,7]){
    const c=cells({x,y})
    expect(c.faces.reduce((s,v)=>s+area(v),0)).toBeCloseTo((c.hi-c.lo)**2)
    expect(c.total).toBeCloseTo(cells({x:y,y:x}).total)
    c.faces.forEach((f,i)=>f.forEach(z=>{
      const d=c.points.map(q=>Math.hypot(q.x-z.x,q.y-z.y))
      expect(d[i]).toBeCloseTo(Math.min(...d))
    }))
  }
})
it('M80 (3,3) 超额，另一支最多 12。含空集、零资源，独立枚举校核最优收益',()=>{
  const tree=searchTree(setup('branchbound'))
  expect(tree.valid).toBe(false)
  expect(tree.last).toMatchObject({best:{x:3,y:2},kind:'cut',bound:12,value:13})
  for(const a of [0,1,3,7,8,11,30])for(const b of [0,1,3,10,19])for(const price of [1,2,3,4,5]){
    const r=searchTree({a,b,price})
    let opt=0
    for(let x=0;2*x<=a;x++)for(let y=0;x+2*y<=b;y++)if(2*x+y<=a)opt=Math.max(opt,x*price+2*y)
    expect(r.last.value).toBe(opt)
    expect(r.rows[0]!.bound!+1e-9).toBeGreaterThanOrEqual(opt)
  }
})
