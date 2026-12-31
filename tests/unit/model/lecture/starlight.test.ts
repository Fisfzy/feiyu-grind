/* eslint-disable vitest/expect-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {endTrack,galaxy,reached,rowAt,starAt,universe} from '../../../../src/core/model/lecture/labs/starlight.js'
import {bandState,channel,diode} from '../../../../src/core/model/lecture/labs/starlight-carriers.js'
import {spiral,tracks} from '../../../../src/core/model/lecture/labs/starlight-data.js'
import {setup,topics} from './lab-examples.js'

it('半导体、星系和宇宙学短标题',()=>{
  topics({bandflow:['能带','半导体','band structure'],junction:['PN 结','MOS管','晶体管','transistor','MOSFET'],
    hrtrack:['赫罗图','恒星演化','HR diagram'],rotationdata:['星系旋转曲线','暗物质','galaxy rotation curve'],
    expanding:['红移','宇宙膨胀','哈勃定律','cosmological redshift']},['谁能带孩子','布拉格能带走的纪念品','换成双极型晶体管','哈勃望远镜'])
})
it('P57 满带电流抵消、空穴与导带贡献、反向冲量',()=>{
  const p=setup('bandflow')
  for(const kick of [0,1,-37,180,361,3600]){
    expect(bandState({...p,kick},6).total).toBe(0)
    for(const states of [0,1,2]){
      const a=bandState({...p,kick,states},6)
      expect(a.modes.length).toBe(12)
      expect(a.modes.filter(m=>m.pair).length+a.occupied).toBe(states?12:5)
      expect(a.total).toBeCloseTo(-bandState({...p,kick:-kick,states},6).total,11)
    }
  }
  expect(bandState({...p,states:2},6).total).toBeCloseTo(-1,13)
  expect(bandState({...p,states:0},6).total).toBeCloseTo(1+Math.sqrt(3)/2,13)
})
it('P58 零偏、空位反向、指数电流和夹断点连续',()=>{
  const p=setup('junction'),a=diode(p,1.5)
  expect(a.gap).toBe(1)
  expect(diode({...p,bias:-.1},1.5).gap).toBe(3)
  expect(diode({...p,bias:0},6).current).toBe(0)
  expect(a.current).toBeCloseTo(46.854861,5)
  expect(a.I(a.thermal*Math.log(2))).toBeCloseTo(1,13)
  for(const t of [.3,.9,2]){
    const v=diode(p,t);expect(v.electron+v.hole).toBeCloseTo(v.from+v.gap,13)
  }
  expect(channel(p,3).current).toBe(2)
  expect(channel(p,6).charge(1)).toBe(0)
  expect(channel(p,3-1e-7).current).toBeCloseTo(channel(p,6).current,12)
  expect(channel({...p,gate:1},6).current).toBe(0)
})
it('P59 原表格点、半径穿越与斯特藩定律',()=>{
  for(const [track,arr] of tracks.entries()){
    const p={track},t=reached(p,3)!
    expect(starAt(p,t).R).toBeCloseTo(3,11)
    expect(starAt(p,endTrack(p)).R).toBeCloseTo(8,11)
    expect(starAt(p,0).age).toBe(.2)
    for(const row of arr.slice(1)){
      const a=starAt(p,(row[0]!-200)/1000)
      expect(a.logT).toBeCloseTo(row[1]!,10);expect(a.logL).toBeCloseTo(row[2]!,10)
      expect(a.R**2*(a.T/5772)**4).toBeCloseTo(a.L,10)
    }
  }
  expect(starAt({track:0},reached({track:0},3)!).age).toBeCloseTo(11.728,3)
  expect(starAt({track:3},reached({track:3},3)!).age).toBeCloseTo(1.834,3)
})
it('P60 数据列、负气体项、速度平方与开普勒参照',()=>{
  const p=setup('rotationdata')
  expect(spiral).toHaveLength(43)
  expect(galaxy(p,25).kepler).toBe(155)
  const q=galaxy(p,rowAt(8))
  expect([q.R,q.data,q.sigma]).toEqual([44.08,149,3])
  expect(q.kepler).toBeCloseTo(77.5703,4)
  expect(q.baryon).toBeCloseTo(64.71317,5)
  expect(galaxy({...p,ratio:0},5).total).toBeNull()
  for(let i=0;i<43;i++){
    const a=galaxy({...p,flat:135},i)
    expect(a.total!**2).toBeCloseTo(a.baryon!**2+a.halo**2,9)
    expect(a.kepler**2*a.R).toBeCloseTo(155**2*11.04,8)
  }
})
it('P61 原点无关、红移与波长、无膨胀间隔',()=>{
  const p=setup('expanding')
  expect(universe(p,8).wave).toBe(1000)
  expect(universe(p,8).speed).toBe(1400)
  expect(universe({...p,red:0},8).elapsed).toBe(0)
  for(const t of [0,4,8])for(const origin of [0,2,4]){
    const a=universe({...p,origin},t)
    expect(a.coord(3)-a.coord(1)).toBeCloseTo(20*a.scale,12)
    expect(a.wave/500).toBeCloseTo(2*a.scale,12)
    expect(a.speed).toBe(a.distance*70)
    expect(a.coord(origin)).toBe(0)
  }
})
