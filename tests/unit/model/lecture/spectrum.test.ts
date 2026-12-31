/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {partial,pulse,pulseAt,squareSum} from '../../../../src/core/model/lecture/labs/spectrum.js'
import {changeBase,folds,minor,orient,projection,svd} from '../../../../src/core/model/lecture/labs/spectrum-matrix.js'
import {setup,topics} from './lab-examples.js'

it('方波在跳点取中值，首峰趋近跳点但高度不降到 1',()=>{
  const p=setup('gibbs')
  expect(squareSum(p,0).high).toBeCloseTo(4/Math.PI,12)
  for(const n of [1,4,16,128]){
    const a=squareSum({terms:n},5)
    expect(partial(n,0)).toBe(0)
    expect(partial(n,-a.x)).toBeCloseTo(-a.high,12)
    for(const side of [-.1,.1])expect(partial(n,(1+side)*a.x)).toBeLessThan(a.high)
    if(n===128)expect(a.percent).toBeCloseTo(8.949,2)
  }
})
it('中心矩形脉冲的零频率等于面积，偶对称。压窄加宽互为倒数',()=>{
  expect(pulseAt(.5,1,0)).toBe(.5)
  expect(pulse({width:1,height:0},2).zero).toBeNull()
  for(const T of [1e-6,.5,1,12,1e5]){
    expect(pulseAt(T,2,1/T)).toBeCloseTo(0,8)
    expect(pulseAt(T,2,.5/T)).toBeCloseTo(4*T/Math.PI,8)
    expect(pulseAt(T,2,-.7)).toBeCloseTo(pulseAt(T,2,.7),12)
  }
})
it('两次压扁、反向和十进制成比例的列',()=>{
  const p=setup('oriented')
  expect(orient(p,2).area).toBe(0)
  expect(orient(p,4)).toMatchObject({det:-2,area:2})
  expect(folds({a:-1,b:0,c:0,d:-3})).toEqual([.25,.5])
  expect(minor(.1,.3,.3,.9)).toBe(0)
  expect(minor(3,4,5,6)).toBe(-minor(4,3,6,5))
})
it('换基不移点，相关时区分无解和系数不唯一',()=>{
  const p=setup('coordinates')
  expect(changeBase(p,4)).toMatchObject({alpha:2,beta:1})
  expect(changeBase({...p,height:0},4).solutions).toBe(0)
  expect(changeBase({...p,height:0,y:0},4).solutions).toBe(Infinity)
  for(const t of [0,.05,2,3,4]){
    const a=changeBase(p,t)
    expect(a.alpha!+a.s*a.beta!).toBeCloseTo(a.x,12)
    expect(a.h*a.beta!).toBeCloseTo(a.y,12)
  }
})
it('残差与列正交。偏离最优点时多出的平方等于蓝线移动距离的平方',()=>{
  const p=setup('residual'),a=projection(p,4)
  expect(a).toMatchObject({k:2.5,error:.5,normal:0})
  expect(projection({...p,u:0,v:0},4)).toMatchObject({best:null,error:13})
  for(const trial of [-3,0,2.5,5])expect(projection({...p,trial},0).error).toBeCloseTo(a.error+2*(trial-2.5)**2,12)
})
it('非方阵奇异值、秩、重根和等距旋转前后的平方和',()=>{
  const p=setup('singular',{truncate:1})
  expect(svd(p,1.5)).toMatchObject({s:3,r:2,rank:2,dist:2,err:2})
  expect(svd({...p,a:0,f:0},0).rank).toBe(0)
  expect(svd({a:.1,b:.3,d:.3,e:.9},1).rank).toBe(1)
  expect(svd({...p,a:2},0).repeated).toBe(true)
  for(const t of [0,.375,1.5,3,6]){
    const a=svd({a:1,b:1,c:1,d:0,e:1,f:1,truncate:1},t)
    expect(a.s*a.s+a.r*a.r).toBeCloseTo(5,12)
    expect(a.s*a.r).toBeCloseTo(Math.SQRT2,12)
    expect(Math.hypot(a.x-a.cx,a.y-a.cy)).toBeCloseTo(a.dist,12)
  }
})
it('中英文标题分开，卷积或变换不会冒充 FFT',()=>topics({
  gibbs:['傅里叶级数','Gibbs phenomenon'],pulsewidth:['傅里叶变换','Fourier transform'],
  oriented:['线性变换','行列式','determinant'],coordinates:['换基','线性相关','change of basis'],
  residual:['最小二乘','orthogonal projection'],singular:['SVD','低秩近似'],
},['快速傅里叶变换算法','逆傅里叶变换','投影仪','非线性变换','吉布斯采样']))
