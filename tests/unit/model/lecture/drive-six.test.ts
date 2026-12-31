import {describe,expect,it} from 'vitest'

import {phaseEMF,sixAt,sixCycle,sixTime} from '../../../../src/core/model/lecture/labs/drive-six.js'

describe('BLDC 每个扇区的三相桥、电流矢量和梯形反电势',()=>{
  const p={lag:0,probe:2,amps:2,pairs:2}
  it('两相导通，另一相两管全关。电流矢量每次跳 60°，转子连续',()=>{
    const phases=[[2,-2,0],[2,0,-2],[0,2,-2],[-2,2,0],[-2,0,2],[0,-2,2]]
    for(let k=0;k<6;k++){
      const at=sixAt(p,sixTime(60*k)),mid=sixAt(p,sixTime(60*k+30))
      expect(at.currents).toEqual(phases[k])
      expect(at.currents[at.open]).toBe(0)
      expect(at.currents[at.high]).toBe(2)
      expect(at.currents[at.low]).toBe(-2)
      expect(at.lead).toBe(120)
      expect(mid.lead).toBe(90)
      expect(mid.emf[mid.open]).toBe(0)
      expect(at.magnitude).toBeCloseTo(4/Math.sqrt(3),12)
      const phi=at.field*Math.PI/180
      expect(at.alpha).toBeCloseTo(at.magnitude*Math.cos(phi),12)
      expect(at.beta).toBeCloseTo(at.magnitude*Math.sin(phi),12)
      const left=sixAt(p,sixTime(60*k+60)-1e-11),next=sixAt(p,sixTime(60*k+60))
      expect(left.sector).toBe(k)
      expect(next.sector).toBe((k+1)%6)
      expect(next.rotor).toBeCloseTo(left.rotor,5)
      expect(next.field-left.field).toBe(60)
    }
    expect(sixAt(p,sixCycle)).toMatchObject({u:360,travel:180,sector:0})
  })
  it('悬空相可以有电压，过零与换相时机可分离',()=>{
    expect(sixAt(p,sixTime(15))).toMatchObject({open:2,amps:0,volts:3,power:24})
    expect(sixAt(p,sixTime(30)).volts).toBe(0)
    expect(sixAt(p,sixTime(60))).toMatchObject({open:1,amps:-2,volts:-6})
    const late={...p,lag:20}
    expect(sixAt(late,sixTime(10)).volts).toBe(0)
    expect(sixAt(late,sixTime(30)).volts).toBe(-4)
    expect(sixAt({...late,probe:1},sixTime(50))).toMatchObject({volts:-4,amps:-2,power:20})
    expect(sixAt(p,sixTime(50)).power).toBe(24)
  })
  it('额定换相每个电角上的功率与极对数换算一致，反电势无瞬跳',()=>{
    for(let u=0;u<=360;u++){
      const a=sixAt({...p,pairs:3},sixTime(u))
      expect(a.power).toBe(24)
      expect(a.travel).toBeCloseTo(u/3,10)
      expect(a.torque*100*Math.PI/3).toBeCloseTo(24,10)
    }
    for(const lag of [-30,0,14.2,30])for(const probe of [0,1,2])for(let u=0;u<=360;u+=30){
      const l=phaseEMF(u-1e-10,probe,lag),r=phaseEMF(u+1e-10,probe,lag)
      expect(Math.abs(l)).toBeLessThanOrEqual(6)
      expect(l).toBeCloseTo(r,8)
    }
  })
})
