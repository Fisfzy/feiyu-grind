/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { expect,it } from 'vitest'

import { beat,beatMarks,cross,pitch } from '../../../../src/core/model/lecture/labs/music.js'
import { matches } from '../../../../src/core/model/lecture/physics/choose.js'

it('十二平均律，同一半音数给相同比率，不同起点给不同的 Hz 差',()=>{
  expect(pitch({base:220,steps:1},5).high).toBeCloseTo(233.081881,5)
  expect(pitch({base:440,steps:12},5).high).toBe(880)
  expect(pitch({base:110,steps:0},0).difference).toBe(0)
  for(let steps=0;steps<=12;steps++){
    const a=pitch({base:220,steps},2),b=pitch({base:440,steps},2)
    expect(a.ratio).toBe(b.ratio)
    expect(b.difference).toBeCloseTo(2*a.difference)
    expect(a.turns[1]).toBeCloseTo(a.turns[0]*a.ratio)
  }
})
it('拍频由频差决定。相消、同相和频差为 0 的极限',()=>{
  const p={fork:440,gap:2}
  expect(beat(p,1.5)).toMatchObject({height:0,seconds:.25,high:442})
  expect(beat(p,3).height).toBe(2)
  expect(beatMarks({...p,gap:0}).map(m=>m.key)).toEqual(['begin','end'])
  for(const gap of [0,.15,.5,.87,1,2,2.34,8]){
    const a={fork:300,gap},marks=beatMarks(a)
    expect(marks.every(m=>m.t>=0&&m.t<=6)).toBe(true)
    expect(new Set(marks.map(m=>m.t)).size).toBe(marks.length)
    for(const m of marks){
      if(m.key==='trough')expect(beat(a,m.t).height).toBeCloseTo(0)
      if(m.key==='peak')expect(beat(a,m.t).height).toBeCloseTo(2)
    }
    for(let j=0;j<=50;j++){
      const t=6*j/50,b=beat(a,t)
      expect(b.height).toBe(beat({fork:452.71,gap},t).height)
      expect(b.height).toBeCloseTo(Math.hypot(1+Math.cos(b.phase),Math.sin(b.phase)),8)
      if(gap===0)expect(b.height).toBe(2)
    }
  }
})
it('交叉节奏用整数网格。包含开头，不把下一圈再数一次，内外对换不变',()=>{
  expect(cross({outer:4,inner:6},3)).toMatchObject({one:3,two:4,grid:12,count:2})
  expect(cross({outer:3,inner:4},0).count).toBe(1)
  expect(cross({outer:3,inner:4},6).count).toBe(1)
  expect(cross({outer:8,inner:8},6).count).toBe(8)
  for(let outer=2;outer<=8;outer++)for(let inner=2;inner<=8;inner++){
    const a=cross({outer,inner},6)
    expect([a.one,a.two]).toEqual([outer,inner])
    expect(a.count*a.grid).toBe(outer*inner)
    expect(a.count).toBe(a.together)
    expect(a.count).toBe(cross({outer:inner,inner:outer},6).count)
  }
})
it('不把一般时钟、耳机品牌和项目进度当音乐课',()=>{
  for(const q of ['项目节奏','CPU 频率','Beats Studio','fresh beats'])expect(matches(q)).toEqual([])
})
