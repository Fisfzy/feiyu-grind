import {describe,expect,it} from 'vitest'

import {stepAt,stepAtTime} from '../../../../src/core/model/lecture/labs/drive-step.js'

describe('两相步进，电流状态、机械位置和脉冲边界',()=>{
  const p={rate:4,pairs:2,mode:0,turn:8}
  it('正向电流反号不等于反转；两对极下电流序列重复时转子只转半圈',()=>{
    const seq=Array.from({length:5},(_,i)=>stepAt(p,i))
    expect(seq.map(v=>[v.a,v.b])).toEqual([[1,0],[0,1],[-1,0],[0,-1],[1,0]])
    expect(seq.map(v=>v.travel)).toEqual([0,45,90,135,180])
    expect(stepAt(p,8)).toMatchObject({a:1,b:0,travel:360})
    expect(stepAt({...p,turn:0},1)).toMatchObject({a:0,b:-1,travel:-45})
    expect(stepAt({...p,turn:3},4)).toMatchObject({a:-1,b:0,travel:90,step:-45})
    expect(stepAt({...p,turn:3},6).travel).toBe(0)
  })
  it('单相、双相整步偏置不同，半步插入对角；组合矢量与转子位置始终对应',()=>{
    expect(stepAt({...p,mode:1},0)).toMatchObject({a:1,b:1,travel:0,rotor:22.5})
    expect(stepAt({...p,mode:1},1)).toMatchObject({a:-1,b:1,travel:45,rotor:67.5})
    expect(stepAt({...p,mode:2},1)).toMatchObject({a:1,b:1,travel:22.5,level:Math.SQRT2})
    for(const mode of [0,1,2])for(const pairs of [1,2,3,4])for(const turn of [0,3,8]){
      const q={...p,mode,pairs,turn},origin=stepAt(q,0)
      for(let k=0;k<=8;k++){
        const a=stepAt(q,k),phi=a.rotor*pairs*Math.PI/180
        expect(a.a/a.level).toBeCloseTo(Math.cos(phi),11)
        expect(a.b/a.level).toBeCloseTo(Math.sin(phi),11)
        expect(a.travel).toBeCloseTo(a.rotor-origin.rotor,11)
      }
    }
  })
  it('非整数脉冲频率下每个边界精确切列，回到第 0 步恢复初始保持',()=>{
    for(const rate of [1,3.7,6.9,8])for(let k=8;k>0;k--){
      const q={...p,rate},t=k/rate
      expect(stepAtTime(q,t).k).toBe(k)
      expect(stepAtTime(q,t-1e-12).k).toBe(k-1)
      expect(stepAtTime(q,t+1e-12).k).toBe(k)
      expect(stepAtTime(q,0)).toEqual(stepAt(q,0))
    }
  })
})
