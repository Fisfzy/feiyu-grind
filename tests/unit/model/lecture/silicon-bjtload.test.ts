/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {bjtload,npn,yLimit} from '../../../../src/core/model/lecture/labs/silicon-bjtload.js'

const p={ib:80,beta:100,vcc:5,rc:1}
it('放大公式只推到负载上限，饱和时基极电流仍计入发射极',()=>{
  const marks=bjtload.moments(p,6)
  expect(marks.map(m=>m.key)).toEqual(['start','active','edge','end'])
  const at=marks.map(m=>npn(p,m.t))
  expect(at[0]).toMatchObject({region:'off',ic:0,vce:5,ie:0,forced:null})
  expect(at[1]!.ib).toBeCloseTo(24,12)
  expect(at[1]!.ic).toBeCloseTo(2.4,12)
  expect(at[1]!.vce).toBeCloseTo(2.6,12)
  expect(at[2]).toMatchObject({region:'edge',vce:.2,ic:4.8})
  expect(at[3]).toMatchObject({region:'sat',ib:80,demand:8,vce:.2,ic:4.8,forced:60,ie:4.88})
  const edge=marks[2]!.t
  expect(npn(p,edge-1e-9).region).toBe('active')
  expect(npn(p,edge+1e-9).region).toBe('sat')
  expect(npn({...p,rc:2},6).ic).toBe(2.4)
  expect(npn({...p,rc:2,beta:50},6).ic).toBe(2.4)
  expect(npn({...p,rc:2,beta:50,ib:24},6)).toMatchObject({region:'active',ic:1.2,vce:2.6,ie:1.224})
})
it('负载线始终满足电压环路和节点电流，临界值恰为终点时只标一次',()=>{
  for(const [vcc,rc,beta,ib] of [[5,1,100,48],[3,1,100,28],[5,2.25,135,0],[3,3,200,100],[9,.5,20,100],[6.5,2.1,150,20]] as const){
    const params={vcc,rc,beta,ib},marks=bjtload.moments(params,6)
    expect(marks.every((m,i)=>!i||m.t>marks[i-1]!.t)).toBe(true)
    if(ib===48||ib===28||ib===20){
      expect(npn(params,6).region).toBe('edge')
      expect(marks.map(m=>m.key)).toEqual(['start','active','end'])
    }
    for(let j=0;j<=40;j++){
      const s=npn(params,6*j/40)
      expect(s.demand).toBeLessThan(yLimit(params))
      expect(s.ic).toBeLessThanOrEqual(s.cap)
      expect(s.ie-s.ic).toBeCloseTo(s.ib/1000,12)
      expect(s.vce+rc*s.ic).toBeCloseTo(vcc,12)
      expect(s.vce).toBeGreaterThanOrEqual(.2)
      if(s.demand<s.cap)expect(s.ic).toBeCloseTo(beta*s.ib/1000,12)
      else expect(s.vce).toBe(.2)
    }
  }
})
