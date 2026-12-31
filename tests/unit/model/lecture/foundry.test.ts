/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {routeAt,waferAt} from '../../../../src/core/model/lecture/labs/foundry-process.js'
import {margins,wireAt} from '../../../../src/core/model/lecture/labs/foundry-time.js'
import {checkModel,modelOf,settings,studies} from '../../../../src/core/model/lecture/physics/registry.js'
const initial=(model:string)=>settings(modelOf(model)!,{type:'physics',model,id:'probe'})

it('光刻只改变胶。截线必须刻穿，才计算与下层金属的交集',()=>{
  const p=initial('lithography')
  expect(waferAt(p,3)).toMatchObject({etched:0,remaining:100,exposed:0})
  expect(waferAt(p,3.8).remaining).toBeCloseTo(20)
  expect(waferAt(p,4)).toMatchObject({hits:[[-20,80]],exposed:100})
  expect(waferAt({...p,depth:99.999},5).exposed).toBe(0)
  expect(waferAt({...p,depth:1000},5).etched).toBe(100)
  expect(waferAt({...p,shift:140},5).hits).toEqual([])
  expect(waferAt({...p,negative:1,shift:0},5).hits).toEqual([[-80,-60],[60,80]])
  for(const shift of [0,7.09,20,45,139.999,150,4500]){
    const f=(s:number,n=0)=>waferAt({...p,shift:s,negative:n},5).exposed
    expect(f(-shift)).toBeCloseTo(f(shift),10)
    expect(f(shift,1)+f(shift)).toBeCloseTo(p.pad!,10)
  }
})

it('3 只过孔的 8 种拓扑。支线开路不能读 0，接到两路时必须满足 KCL',()=>{
  for(const viaA of [0,1])for(const viaB of [0,1])for(const viaZ of [0,1]){
    const p={...initial('chipvia'),viaA,viaB,viaZ}
    const forecast=studies.chipvia!.forecast!
    expect(forecast.scale(p)).toEqual(forecast.scale(initial('chipvia')))
    expect(forecast.read(p,1.7)).toBe(viaA&&viaB?10:0)
    const q=routeAt(p)
    expect(q.current).toBe(viaA*viaB*10)
    expect(q.y).toBe(viaA?viaB?.5:1:viaB?0:null)
    expect(q.out).toBe(viaZ?q.y:null)
    if(q.out===null)expect(q.logic).toBe('Z')
    if(q.y!==null)expect(viaA*(1-q.y)/50).toBeCloseTo(viaB*q.y/50,11)
  }
  const loaded={...initial('chipvia'),viaB:1,ra:70,rb:30}
  expect(routeAt(loaded)).toMatchObject({out:.3,logic:'0',clash:true})
  expect(routeAt({...loaded,ra:30,rb:70}).logic).toBe('1')
  expect(routeAt({...loaded,ra:50,rb:50}).logic).toBe('X')
})

it('线长翻倍，线阻线容各翻倍。相同负载不翻倍。半高、电流和电荷一致',()=>{
  const p=initial('wirelag')
  expect(wireAt(p,0)).toMatchObject({cw:200,rw:200,tau:40,value:0,current:5})
  expect(wireAt(p,0,.5).tau).toBe(10)
  const t=40*Math.LN2
  expect(wireAt(p,t).value).toBeCloseTo(.5,12)
  expect(wireAt(p,t).current).toBeCloseTo(2.5,12)
  const q={...p,driver:100,load:100}
  expect(wireAt(q,t).tau/wireAt(q,t,.5).tau).toBe(2.25)
  for (const t of [1,20,50]){
    const slope=(wireAt(q,t+1e-4).value-wireAt(q,t-1e-4).value)/2e-4
    expect(slope*wireAt(q,t).c).toBeCloseTo(wireAt(q,t).current,8)
  }
})

it('同沿算保持，下一沿算建立。慢时钟不能修复保持，正偏斜对两者的作用相反',()=>{
  const p=initial('clockslack')
  const a=margins(p),b=margins({...p,period:1.4})
  expect(a.hold).toBeCloseTo(-.04,12)
  expect(a.setup).toBeCloseTo(-.08,12)
  expect(a.minPeriod).toBeCloseTo(1.08)
  expect(a.hold).toBe(b.hold)
  expect(b.setup).toBeCloseTo(.32,12)
  expect(margins({...p,period:1.4,early:.18}).hold).toBeCloseTo(.02)
  expect(margins({...p,period:1.08,early:.16})).toMatchObject({hold:0,setup:0})
  const s=margins({...p,skew:-.02})
  expect(s.setup-a.setup).toBeCloseTo(-.08)
  expect(s.hold-a.hold).toBeCloseTo(.08)
  expect(checkModel({type:'physics',model:'clockslack',id:'x',params:[{key:'early',value:1.03}]}).join()).toMatch(/Earliest/)
})
