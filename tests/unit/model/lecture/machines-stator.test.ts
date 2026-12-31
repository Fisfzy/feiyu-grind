import {expect,it} from 'vitest'

import {phaseFrame,windingSides} from '../../../../src/core/model/lecture/labs/machines.js'
import {comparePosition,predictionFits} from '../../../../src/core/model/lecture/physics/prediction.js'
import {lesson} from '../fixtures/tools/lessons/labs/cases.js'

it('从槽边电流独立求空间基波。换序不挪槽，极对数只改变空间排列',()=>{
  for(const pairs of [1,2,3,5,8])for(const reverse of [0,1]){
    const p={pairs,hz:50,reverse}
    for(const t of [0,.002,.005,.0113,.02]){
      const got=phaseFrame(p,t),sides=windingSides(p,t)
      expect(sides).toHaveLength(6*pairs)
      const physical=sides.map(a=>a.degrees)
      expect(physical).toEqual(windingSides({...p,reverse:1-reverse},0).map(a=>a.degrees))
      expect(new Set(physical.map(d=>Math.round(((d+360)%360)*1e6))).size).toBe(sides.length)
      expect(sides.reduce((n,a)=>n+a.current,0)).toBeCloseTo(0,10)
      const rad=pairs*Math.PI/180
      const x=sides.reduce((s,a)=>s+a.current*Math.sin(a.degrees*rad),0)/(2*pairs)
      const y=sides.reduce((s,a)=>s-a.current*Math.cos(a.degrees*rad),0)/(2*pairs)
      expect(x).toBeCloseTo(got.x,10)
      expect(y).toBeCloseTo(got.y,10)
      expect(Math.hypot(x,y)).toBeCloseTo(1.5,10)
    }
  }
})
it('四极电机四分之一电周期。标转角时比较机械角，不拿电角判对',()=>{
  const a=lesson('rotatingfield',true).steps[1]!.do
  if(a?.type!=='physics')throw Error('Missing forecast')
  expect(predictionFits(a,[91])).toBe(false)
  expect(comparePosition(a,[45],'zh').close).toBe(true)
  expect(comparePosition(a,[90],'zh').close).toBe(false)
})
