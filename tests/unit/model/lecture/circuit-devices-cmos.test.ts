import {expect,it} from 'vitest'

import {cmosgate,inverter,transfer,tripPoint} from '../../../../src/core/model/lecture/labs/devices-cmos.js'

const p={vdd:3.3,vtn:.65,vtp:.65,beta:1,level:100}
it('上拉或下拉单独导通时没有贯通电流，越过相应栅压阈值才出现',()=>{
  const marks=cmosgate.moments(p,6)
  expect(marks.map(m=>m.key)).toEqual(['start','nEdge','bridge','trip','pEdge','end'])
  const [,n,,,s]=marks
  for(const t of [0,n!.t-1e-7,n!.t]){
    expect(inverter(p,t)).toMatchObject({nmos:'off',pmos:'linear',current:0,output:p.vdd,logic:'1'})
  }
  for(const t of [s!.t,s!.t+1e-7,6]){
    expect(inverter(p,t)).toMatchObject({pmos:'off',nmos:'linear',current:0,output:0,logic:'0'})
  }
  for(const t of [n!.t+1e-7,s!.t-1e-7])expect(inverter(p,t).current).toBeGreaterThan(0)
  expect(cmosgate.moments({...p,level:50},6).map(m=>m.key)).toEqual(['start','nEdge','bridge','end'])
})

it('同一输入下加强上拉，翻转点右移。平衡点不强判 0 或 1',()=>{
  const a=inverter(p,3),b=inverter({...p,beta:2},3)
  expect(a).toMatchObject({nmos:'saturation',pmos:'saturation',vin:1.65,vm:1.65,output:1.65,logic:'trip'})
  expect(a.current).toBeCloseTo(.54125,12)
  expect(b).toMatchObject({nmos:'saturation',pmos:'linear',vin:1.65,logic:'1'})
  expect(b.vm).toBeCloseTo(1.817808905494,11)
  expect(b.output).toBeCloseTo(2.959996274155,11)
  expect(b.current).toBeCloseTo(.573999906854,11)
  const c=inverter(p,cmosgate.moments(p,6).find(m=>m.key==='bridge')!.t)
  expect(c.output).toBeCloseTo(3.20051030438,10)
  expect(c.current).toBeCloseTo(.14500318940,10)
})

it('对称、偏置和极端器件下保持电流平衡，输出单调且交点确实满足 Vin = Vo',()=>{
  function current(g:number,d:number,vt:number,beta:number){
    const u=g-vt
    return u<=0?0:beta*(1+.05*d)*(d>=u?u*u/2:u*d-d*d/2)
  }
  for(const q of [p,{...p,vdd:2.5,vtn:1.2,vtp:1.2,beta:.25},
    {...p,vdd:5,vtn:1.2,vtp:.3,beta:4},{...p,vdd:5,vtn:.3,vtp:1.2,beta:.25}]){
    const vm=tripPoint(q)
    expect(transfer(q,vm)).toBeCloseTo(vm,11)
    expect(inverter(q,6*vm/q.vdd).logic).toBe('trip')
    let last=q.vdd
    for(let i=0;i<=80;i++){
      const {vin,output,current:id}=inverter(q,6*i/80)
      expect(output).toBeLessThanOrEqual(last)
      expect(output).toBeGreaterThanOrEqual(0)
      expect(current(vin,output,q.vtn,1)).toBeCloseTo(id,11)
      expect(current(q.vdd-vin,q.vdd-output,q.vtp,q.beta)).toBeCloseTo(id,11)
      last=output
    }
  }
})
