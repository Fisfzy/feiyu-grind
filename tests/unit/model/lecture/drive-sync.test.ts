import {describe,expect,it} from 'vitest'

import {syncAt,syncCycle,syncPeak,syncrotor} from '../../../../src/core/model/lecture/labs/drive-sync.js'

describe('隐极同步电动机的功角',()=>{
  const p={pairs:2,load:10,excite:100}
  it('固定相电压的合成磁链与电角、机械角按极对数换算',()=>{
    for(const pairs of [1,2,3,4]){
      const q={...p,pairs,load:5*pairs},a=syncAt(q,syncCycle)
      if(a.status!=='locked')throw Error('expected a locked rotor')
      expect(a.speed).toBe(3000/pairs)
      expect(a.field).toBe(360/pairs)
      expect(a.delta).toBeCloseTo(30,10)
      expect(a.gap).toBeCloseTo(30/pairs,10)
      expect(a.rotor).toBeCloseTo(330/pairs,10)
      const voltagePeak=100*Math.PI*.4,backEMF=100*Math.PI*a.poleFlux
      const power=1.5*voltagePeak*backEMF*Math.sin(a.delta*Math.PI/180)/(.015*Math.PI*100)
      expect(power/(a.speed*Math.PI/30)).toBeCloseTo(q.load,10)
    }
  })
  it('空载两轴重合，增载后夹角变大，转速相同',()=>{
    const a=syncAt({...p,load:0},.005),b=syncAt({...p,load:15},.005)
    if(a.status==='lost'||b.status==='lost')throw Error('no lock')
    expect(a.gap).toBe(0)
    expect(b.speed).toBe(a.speed)
    expect(b.gap).toBeCloseTo(24.29519,4)
  })
  it('励磁调节经过恰等于峰值和两侧；超出时不能显示虚构的同步转速与转角',()=>{
    const q={...p,load:15,excite:75}
    expect(syncPeak(q)).toBe(15)
    expect(syncAt(q,.01)).toMatchObject({status:'limit',delta:90,gap:45,margin:0})
    expect(syncAt({...q,excite:75+1e-8},.01).status).toBe('locked')
    const fail={...q,excite:75-1e-8}
    expect(syncAt(fail,.01).status).toBe('lost')
    expect(syncAt(fail,.01)).not.toHaveProperty('rotor')
    const values=syncrotor.spec.sample(fail,.01,false).metrics.map(m=>m.value)
    expect(values.slice(0,4)).toEqual([90,'No lock','No lock','No lock'])
    expect(values[6]).toBe('No lock')
    expect(syncAt({...q,excite:150},.01).status).toBe('locked')
  })
})
