import {describe,expect,it} from 'vitest'

import {inductionTorque,maxTorque,runEnd,runLimit,runningAt} from '../../../../src/core/model/lecture/labs/drive-run.js'

describe('准稳态转矩曲线和机械运动',()=>{
  const p={load:12,volts:100,inertia:.03,after:.6}
  it('同一条转矩曲线，先空载再上 12 N·m 能运行，带载启动则静止',()=>{
    expect(inductionTorque(20,0)).toBe(160/17)
    expect(inductionTorque(20,1125)).toBe(20)
    expect(inductionTorque(20,1500)).toBe(0)
    expect(maxTorque({...p,volts:80})).toBeCloseTo(12.8,12)
    expect(runLimit({...p,volts:80,load:12.8})).toMatchObject({peak:12.8,outcome:'critical'})
    expect(runLimit(p)).toMatchObject({outcome:'stable',final:1375,barrier:375})
    expect(runningAt(p,runEnd).rpm).toBeCloseTo(1375,6)
    expect(runningAt({...p,after:0},runEnd)).toMatchObject({held:true,load:12,brake:160/17,rpm:0,angle:0,alpha:0})
  })
  it('给定转速所需的空载时间、开关时刻速度和位置连续，角加速度跳变',()=>{
    const quarter=p.inertia*50*Math.PI/10*(.46875+.0625*Math.log(4))
    expect(runningAt(p,quarter).rpm).toBeCloseTo(1125,8)
    const at=runningAt(p,p.after),left=runningAt(p,p.after-1e-10),right=runningAt(p,p.after+1e-10)
    expect(at.on).toBe(true)
    expect(at.alpha-left.alpha).toBeCloseTo(-400,5)
    expect(at.rpm).toBeCloseTo(left.rpm,6)
    expect(at.rpm).toBeCloseTo(right.rpm,5)
    expect(at.angle).toBeCloseTo(left.angle,5)
    expect(at.angle).toBeCloseTo(right.angle,5)
    const t=.64725,d=1e-6,a=runningAt(p,t),b=runningAt(p,t-d),c=runningAt(p,t+d)
    expect((c.angle-b.angle)/(2*d)).toBeCloseTo(6*a.rpm,3)
    expect((c.rpm-b.rpm)*Math.PI/(60*d)).toBeCloseTo((a.torque-12)/p.inertia,4)
  })
  it('分界两侧的起步、低速不稳定交点与峰顶单侧极限',()=>{
    const start=160/17
    expect(runningAt({...p,after:0,load:start-1e-8},.1).rpm).toBeGreaterThan(0)
    for(const load of [start,start+1e-8])expect(runningAt({...p,after:0,load},runEnd).rpm).toBe(0)
    const limit=runLimit(p)
    if(!('delay' in limit)||!limit.delay)throw Error('missing low-speed crossing')
    const q={...p,after:limit.delay}
    expect(runLimit(q).outcome).toBe('unstable')
    expect(runningAt(q,runEnd).rpm).toBe(375)
    expect(runningAt({...p,after:q.after-1e-7},.8).rpm).toBeLessThan(375)
    expect(runningAt({...p,after:q.after+1e-7},.8).rpm).toBeGreaterThan(375)
    const critical={...p,load:20}
    expect(runLimit(critical)).toMatchObject({outcome:'critical',final:1125})
    expect(runningAt(critical,runEnd).rpm).toBeGreaterThan(1125)
    expect(runLimit({...critical,after:.1}).outcome).toBe('stall')
    expect(runLimit({...critical,load:20-1e-10}).outcome).toBe('stable')
    expect(runLimit({...critical,load:20+1e-10}).outcome).toBe('stall')
  })
  it('过载时惯量让轴先减速再停止，制动后不反转也不再累计角度',()=>{
    const q={...p,load:24}
    expect(runningAt(q,.7).rpm).toBeGreaterThan(0)
    const a=runningAt(q,1.8),b=runningAt(q,runEnd)
    expect(a).toMatchObject({held:true,rpm:0,slip:100})
    expect(b.angle).toBe(a.angle)
    expect(runningAt({...q,inertia:.06},.7).rpm).toBeGreaterThan(runningAt(q,.7).rpm)
  })
})
