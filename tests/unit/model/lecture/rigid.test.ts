/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {cartEnergy,driven,drivePeak} from '../../../../src/core/model/lecture/labs/rigid.js'
import {radiusTurn,rolling} from '../../../../src/core/model/lecture/labs/rigid-body.js'
import {kepler,orbital,platform} from '../../../../src/core/model/lecture/labs/rigid-frame.js'
import {setup,topics} from './lab-examples.js'
it('滚动与转动、共振与轨道',()=>topics({
  rollrace:['纯滚动','rolling without slipping'],spinwork:['转动惯量','角动量守恒','moment of inertia'],
  energytrack:['过山车','机械能守恒','roller coaster'],forceddrive:['受迫振动','共振','forced oscillations'],
  equalarea:['椭圆轨道','开普勒第二定律','elliptical orbit'],turntable:['科里奥利力','转动参考系','Coriolis effect'],
},['过山车门票','核磁共振','股票过山车']))
it('球先到、质量无关、平动和转动能量相加',()=>{
  const p=setup('rollrace'),[a,b,c]=rolling(p,2)
  expect(a!.end).toBeCloseTo(2)
  expect(c!.s).toBeCloseTo(4.9)
  expect(rolling({...p,ring:.2},2)[2]!.s).toBe(c!.s)
  expect(b!.s).toBeGreaterThan(c!.s)
  for(const t of [0,.3,5])for(const v of rolling(p,t))expect(v.k+v.spin).toBeCloseTo(v.loss,10)
})
it('惯量降到 1/4，角动量不变，角度导数等于瞬时角速度',()=>{
  const p=setup('spinwork')
  expect(radiusTurn(p,2)).toMatchObject({w:8,L:4,K:16,change:12})
  expect(radiusTurn({...p,omega:0},1).K).toBe(0)
  for(const t of [.1,.4,1,1.7]){
    const a=radiusTurn(p,t),dt=.00001
    expect(a.I*a.w).toBeCloseTo(4,11)
    expect((radiusTurn(p,t+dt).angle-radiusTurn(p,t-dt).angle)/(2*dt)).toBeCloseTo(a.w,8)
  }
})
it('粗糙段恰好耗尽或提前停下，接点和全程能量平衡',()=>{
  const p=setup('energytrack',{gravity:10})
  expect(cartEnergy(p,3).max).toBeCloseTo(1)
  for(const mu of [0,.25,1,2]){
    const a=cartEnergy({...p,mu},0)
    expect(a.stopHere).toBe(mu>=1)
    for(const t of [0,a.t1,(a.t1+a.t2)/2,a.t2,(a.t2+a.end)/2,a.end]){
      const b=cartEnergy({...p,mu},t)
      expect(b.H+b.K+b.U+b.heat).toBeCloseTo(40,10)
      if(t===a.end)expect(b.K).toBe(0)
    }
  }
})
it('受迫振动峰值、强阻尼边界和逐时受力平衡',()=>{
  const p=setup('forceddrive')
  expect(driven(p,0).phase).toBeCloseTo(Math.PI/2)
  expect(drivePeak(p)).toBeCloseTo(Math.sqrt(23))
  expect(drivePeak({...p,drag:10})).toBe(0)
  for(const t of [0,.5,1,1.75])for(const f of [0,4,5,9]){
    const a=driven(p,t,f)
    expect(a.m*a.a+a.b*a.v+a.k*a.x).toBeCloseTo(a.force,10)
  }
})
it('圆轨道极限、两拱点、角动量、机械能及等时间面积',()=>{
  const p=setup('equalarea'),o=orbital(p),T=o.period
  expect(kepler(p,T/2).rr).toBeCloseTo(21000)
  expect(kepler(p,T/2).speed).toBeCloseTo(o.vp/3)
  expect(kepler({...p,eccentricity:0},o.original*.37).lead).toBeCloseTo(0,9)
  for(let i=1;i<=8;i++){
    const a=kepler(p,T*i/8)
    expect(a.x*a.vy-a.y*a.vx).toBeCloseTo(o.rp*o.vp,7)
    expect(a.speed**2/2-o.mu/a.rr).toBeCloseTo(-o.mu/(2*o.a),10)
    expect(a.area-kepler(p,T*(i-1)/8).area).toBeCloseTo(Math.PI*o.a*o.b/8,5)
  }
})
it('转盘镜像，两个惯性项之和给出坐标二阶导',()=>{
  const p=setup('turntable')
  expect(platform(p,1).y).toBeCloseTo(-1)
  expect(platform({...p,omega:0},2).cor).toBe(0)
  for(const t of [.2,.6,1.1]){
    const a=platform(p,t),b=platform({...p,omega:-p.omega!},t),h=1e-5
    expect(a.y).toBeCloseTo(-b.y,10)
    expect(Math.hypot(a.x,a.y)).toBeCloseTo(a.R,10)
    expect((platform(p,t+h).vx-platform(p,t-h).vx)/(2*h)).toBeCloseTo(a.ax+a.cx,8)
    expect((platform(p,t+h).vy-platform(p,t-h).vy)/(2*h)).toBeCloseTo(a.ay+a.cy,8)
  }
})
