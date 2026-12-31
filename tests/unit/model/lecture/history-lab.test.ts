/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { dateLabel,dust,events,models,ports,timeline,voyage } from '../../../../src/core/model/lecture/labs/history.js'
import { matches } from '../../../../src/core/model/lecture/physics/choose.js'

it('环球航行记人和记船是两条线，日期向前走不会把麦哲伦本人带回西班牙',()=>{
  expect(voyage({follow:0},5).record.place).toEqual(ports[0]!.place)
  expect(voyage({follow:1},5).record.place[0]).toBe('麦克坦岛')
  const seen=(zh:boolean)=>models.voyage!.spec.sample({follow:1},5,zh).metrics.map(m=>m.value)
  expect(seen(true)).toEqual(['麦克坦岛','1522 年 9 月 8 日','1521 年 4 月 27 日 · 麦哲伦在战斗中身亡'])
  expect(seen(false)).toEqual(['Mactan','8 Sep 1522','27 Apr 1521 · Magellan dies in battle'])
  for(let i=0;i<=5;i++){
    const ship=voyage({follow:0},i),person=voyage({follow:1},i)
    expect(person.current).toEqual(ship.current)
    expect(person.at).toBe(Math.min(i,2))
    if(i<=2)expect(person.record).toEqual(ship.record)
    expect(Math.abs(ship.record.lon)).toBeLessThanOrEqual(180)
    expect(Math.abs(ship.record.lat)).toBeLessThanOrEqual(90)
  }
})
it('广播到签字 16+2 天。起点日算 0，两个参照日之差等于两段间隔之差',()=>{
  expect(timeline({from:2},0).days).toBe(0)
  expect(timeline({from:2},6).days).toBe(18)
  expect(timeline({from:0},6).days).toBe(118)
  expect(timeline({from:1},6).days).toBe(117)
  expect(dateLabel(timeline({from:2},6*17/18).current,false)).toBe('1 Sep')
  for(const from of [0,1,2]){
    const a=timeline({from},6)
    expect(a.days).toBe(events[3]!.day-events[from]!.day)
    for(const stop of models.surrender!.moments({from},6)){
      const d=timeline({from},stop.t)
      expect(dateLabel(d.current,true)).toBe(stop.zh)
      expect(d.current-d.from).toBe(d.days)
    }
  }
})
it('4 月 14 日与 27 日相隔 13 天。切换史料只改变可见项，不增加立法对过去的影响',()=>{
  expect(dust({lens:0},0).before).toBe(1)
  expect(dust({lens:0},4).before).toBe(3)
  expect(dust({lens:4},6).before).toBe(0)
  for(const lens of [0,1,2,3,4]){
    const a=dust({lens},6)
    expect(a.interval).toBe(13)
    expect(a.before).toBe(dust({lens},4).before)
    expect(a.record).toEqual(dust({lens:0},6).record)
  }
})
it('不把航海、战争年份或今天的空气质量泛化成史料模型',()=>{
  for(const text of ['航线规划','1945 年的建筑','沙尘暴预警','travel around the world','热带干旱'])expect(matches(text)).toEqual([])
})
