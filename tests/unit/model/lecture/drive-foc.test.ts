import {describe,expect,it} from 'vitest'

import {focAt,focPeriod,rotateDQ} from '../../../../src/core/model/lecture/labs/drive-foc.js'
import {clarke} from '../../../../src/core/model/lecture/labs/drive-phase.js'

describe('FOC 转子角投影、三相合成与磁链',()=>{
  const p={idref:0,iqref:4,error:0,pairs:2,probe:0}
  it('恒定 q 电流在固定相轴上的投影可以变号，电磁转矩不变',()=>{
    expect(focAt(p,0)).toMatchObject({q:4,d:0,current:0,torque:1.2})
    expect(focAt(p,.005)).toMatchObject({theta:90,shaft:45,abc:[-4,2,2],torque:1.2})
    expect(focAt(p,.015)).toMatchObject({theta:270,shaft:135,abc:[4,-2,-2],torque:1.2})
    expect(focAt({...p,idref:-3},.005)).toMatchObject({magnitude:5,psiD:70,psiQ:40,torque:1.2})
    expect(focAt({...p,iqref:0},.005)).toMatchObject({magnitude:0,torque:0,flux:100})
  })
  it('估计角误差转动电流而不改变其模长，九十度丢失转矩，一百八十度反号',()=>{
    const half=focAt({...p,error:60},.005)
    expect(half.q).toBeCloseTo(2,12)
    expect(half.torque).toBeCloseTo(.6,12)
    expect(focAt({...p,error:90},.005)).toMatchObject({d:-4,q:0,torque:0,psiD:60,magnitude:4})
    for(const error of [-180,180])expect(focAt({...p,error},.005)).toMatchObject({d:0,q:-4,torque:-1.2})
  })
  it('任意帧投影回 dq，复核零序、能量尺度和磁链转矩叉积',()=>{
    for(const error of [-180,-89.4,0,45,121,180])for(const pairs of [1,2,3,4])for(const t of [0,.003,.01234,focPeriod]){
      const q={...p,idref:5,iqref:-5,error,pairs},a=focAt(q,t)
      const [ia,ib,ic]=a.abc,{alpha,beta}=clarke(a.abc)
      expect(ia+ib+ic).toBeCloseTo(0,12)
      expect(ia*ia+ib*ib+ic*ic).toBeCloseTo(75,10)
      expect(a.shaft*pairs).toBeCloseTo(a.theta,12)
      expect(a.torque).toBeCloseTo(1.5*pairs*(a.psiD*a.q-a.psiQ*a.d)/1000,11)
      const [d,qaxis]=rotateDQ(alpha,beta,-a.estimate)
      expect(d).toBeCloseTo(5,11)
      expect(qaxis).toBeCloseTo(-5,11)
      const radians=a.estimate*Math.PI/180
      for(let i=0;i<3;i++){
        const theta=radians-i*2*Math.PI/3
        expect(a.abc[i]).toBeCloseTo(5*Math.cos(theta)+5*Math.sin(theta),11)
      }
    }
  })
})
