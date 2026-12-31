import { expect,it } from 'vitest'

import type { Circuit } from '../../../src/core/model/circuit/plan.js'
import { copyCircuit, layout } from '../../../src/core/model/circuit/plan.js'
import { CircuitSchema } from '../../../src/core/model/circuit/schema.js'
import { junction, measured, solveDC } from '../../../src/core/model/circuit/solve.js'
import { branch, bridge, bulbs, crossed, meters } from './fixtures/tools/lessons/circuit/plans.js'

function read(d:Circuit) {
  const s=solveDC(CircuitSchema.parse(d))
  if(!s.ok)throw Error(s.issue[1])
  return s
}
it('闭合和断开 3 Ω 支路，比较总电流与 6 Ω 的电流；原图不动',()=>{
  const d=branch(),other=copyCircuit(d)
  other.parts[2]!.closed=false
  const a=read(d),b=read(other)
  expect(a.total).toBeCloseTo(1.5)
  expect(a.part.S!.amps).toBeCloseTo(1)
  expect(a.part.R2!.volts).toBeCloseTo(3)
  expect(measured(d,a)).toBeCloseTo(.5)
  expect(b.part.S!.volts).toBeCloseTo(4.5)
  expect(b.part.R2!.amps).toBe(0)
  expect([b.total,measured(other,b)]).toEqual([.75,.75])
  expect(d).toEqual(branch())
})
it('跨线没有接通；导线内部的器件端点成三通，极性由正端决定',()=>{
  const s=read(crossed())
  expect(s.graph.bridges).toEqual([{at:'D2',wire:3}])
  expect(s.graph.dots).toEqual(expect.arrayContaining(['B1','B2']))
  expect(s.group.B2).not.toBe(s.group.D3)
  expect(s.part.R1!.amps).toBeCloseTo(.5)
  expect(read(meters()).part.A1!.amps).toBeCloseTo(1)
  expect(read(meters()).part.V1).toMatchObject({volts:4,amps:0})
  expect(measured(meters(true),read(meters(true)))).toBeCloseTo(-4)
  expect(read(bulbs()).part.L2!.watts).toBe(6)
})
it('惠斯通电桥平衡、失衡与全部节点的 KCL 和功率守恒',()=>{
  const s=read(bridge())
  expect(s.volts.B2).toBeCloseTo(4)
  expect(s.volts.D2).toBeCloseTo(4)
  expect(s.part.R5!.amps).toBe(0)
  expect(s.part.R3!.amps).toBeCloseTo(2/3)
  expect(read(bridge(3)).part.R5!.amps).toBeCloseTo(6/47,9)
  for(const d of [branch(),branch(false),crossed(),bulbs(),meters(true),...[.1,3,6,20,1e5].map(bridge)]){
    const x=read(d)
    for(const point of x.graph.points){
      let leaving=0
      for(const p of d.parts)leaving+=(p.a===point?1:p.b===point?-1:0)*x.part[p.id]!.amps
      x.graph.leads.forEach(({a,b},i)=>leaving+=(a===point?1:b===point?-1:0)*x.wire[i]!)
      expect(leaving).toBeCloseTo(0,9)
    }
    expect(Object.values(x.part).reduce((v,r)=>v+r.watts,0)).toBeCloseTo(0,9)
  }
})
it('拒绝脱线、短路、导线环、浮置电位、穿过器件和预填表值',()=>{
  const bad=branch();bad.wires!.pop()
  expect(solveDC(bad)).toMatchObject({ok:false})
  const short=meters()
  short.parts[1]={id:'A2',kind:'ammeter',a:'A1',b:'B1'}
  short.parts[2]={id:'S',kind:'switch',a:'C1',b:'C3',closed:true}
  expect(solveDC(short)).toMatchObject({ok:false,issue:[expect.anything(),expect.stringMatching(/Short circuit/)]})
  const ring=bulbs();ring.wires!.push('B1-B2','B2-D2','D2-D1')
  expect(layout(ring)).toMatchObject({ok:false})
  const loop=meters();loop.wires!.push('C1-C2','C2-B2','B2-B1')
  expect(solveDC(loop)).toMatchObject({ok:false})
  const f=branch(false);f.parts[3]={id:'V1',kind:'voltmeter',a:'C2',b:'C3'}
  expect(solveDC(f)).toMatchObject({ok:false,issue:[expect.anything(),expect.stringMatching(/Floating/)]})
  const fake=meters();fake.parts[4]!.value=4
  expect(solveDC(fake)).toMatchObject({ok:false})
  expect(CircuitSchema.safeParse({...meters(),answer:'4 V'}).success).toBe(false)
})

it('点接线处看每条线上的电流，方向随开关和电源翻转；跨线不算节点',()=>{
  const at=(d:Circuit,q:string)=>Object.fromEntries(junction(d,read(d),q).map(a=>[a.side,Number(a.incoming.toFixed(12))]))
  const d=branch()
  expect(at(d,'C1')).toEqual({left:1.5,right:-.5,down:-1})
  expect(at(d,'C3')).toEqual({left:-1.5,right:.5,up:1})
  expect(at(branch(false),'C1')).toEqual({left:.75,right:-.75,down:0})
  const e=d.parts[0]!
  ;[e.a,e.b]=[e.b,e.a]
  expect(at(d,'C1')).toEqual({left:-1.5,right:.5,down:1})
  expect(at(crossed(),'D2')).toEqual({})
  for(const d of [crossed(),bridge(),bridge(5.5),meters(),bulbs()]){
    const s=read(d)
    for(const q of s.graph.dots)expect(junction(d,s,q).reduce((n,a)=>n+a.incoming,0)).toBeCloseTo(0,10)
  }
})
