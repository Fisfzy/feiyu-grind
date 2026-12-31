/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {logicAt,logiccmos,logicSweep} from '../../../../src/core/model/lecture/labs/silicon-logiccmos.js'

const p={gate:0,a:1,b:0,vdd:3.3}
it('与非、或非各四行都有且只有一侧形成通路，排除导通但被串联管截断的支路',()=>{
  for(const gate of [0,1])for(let code=0;code<4;code++){
    const {a,b,y,upper,lower}=logicAt(gate,code)
    expect(y).toBe(Number(gate?!(a||b):!(a&&b)))
    expect(upper.connected).toBe(!lower.connected)
    expect(upper.series).toBe(!!gate)
    expect(lower.series).toBe(!gate)
    const pull=upper.devices,sink=lower.devices
    for(const i of [0,1]){
      expect(pull[i]!.on).toBe(!sink[i]!.on)
      expect(sink[i]!.on).toBe(!![a,b][i])
      expect(pull[i]!.through).toBe(!!y&&pull[i]!.on)
      expect(sink[i]!.through).toBe(!y&&sink[i]!.on)
    }
  }
  const nand=logicSweep(p,6),nor=logicSweep({...p,gate:1},6)
  expect(nand).toMatchObject({path:'pB',rail:'VDD',voltage:3.3})
  expect(nand.lower.devices[0]).toMatchObject({id:'nA',on:true,through:false})
  expect(nor).toMatchObject({path:'nA',rail:'GND',voltage:0})
  expect(nor.upper.devices[1]).toMatchObject({id:'pB',on:true,through:false})
  expect(logicAt(0,0).path).toBe('pA ∥ pB')
  expect(logicAt(0,3).path).toBe('nA — nB')
  expect(logicAt(1,3).path).toBe('nA ∥ nB')
  expect(logicAt(1,0).path).toBe('pA — pB')
})
it('选择任意一行倒放和正放都只变一位，换门保留同刻输入，电源只影响高电平电压',()=>{
  for(const a of [0,1])for(const b of [0,1])for(const gate of [0,1]){
    const q={...p,a,b,gate},other=logiccmos.study.compare!(q)
    const marks=logiccmos.moments(q,6),states=marks.map(m=>logicSweep(q,m.t))
    expect(marks.map(m=>m.key)).toEqual(['start','second','third','end'])
    expect(states.map(s=>s.code).sort()).toEqual([0,1,2,3])
    expect(states[3]).toMatchObject({a,b,gate})
    for(const i of [3,2,1,0]){
      const s=states[i]!,t=marks[i]!.t
      if(i>0){
        expect(logicSweep(q,t-1e-8).phase).toBe(i-1)
        expect([1,2]).toContain(s.code^states[i-1]!.code)
      }
      expect(logicSweep(q,t+1e-8).phase).toBe(i)
      expect(logicSweep(other,t)).toMatchObject({a:s.a,b:s.b,gate:1-gate})
      expect(logicSweep({...q,vdd:5},t)).toMatchObject({y:s.y,voltage:5*s.y})
    }
  }
})
