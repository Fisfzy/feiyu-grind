/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {helix,opening,screening} from '../../../../src/core/model/lecture/labs/crossover.js'
import {earthRadius,earthRay} from '../../../../src/core/model/lecture/labs/crossover-earth.js'
import {energyStep,longRun,measuring} from '../../../../src/core/model/lecture/labs/crossover-errors.js'
import {checkModel} from '../../../../src/core/model/lecture/physics/registry.js'
import {setup,topics} from './lab-examples.js'

it('交叉物理课题，排除屏幕、血浆、树搜索',()=>{
  topics({plasma:['等离子体','德拜屏蔽','磁约束','Debye length'],channelvoltage:['膜电位','离子通道','membrane potential'],
    seismic:['地震波','地球内部','seismic waves'],longrun:['计算物理','蒙特卡罗','辛积分','symplectic Euler'],
    uncertainty:['不确定度传递','测量误差','measurement uncertainty']},
    ['等离子体电视','plasma screen','blood plasma','Monte Carlo tree search','蒙特卡洛树搜索'])
})

it('P79 线性极限、距离一个 λ、数密度四倍。回旋一圈，轴向独立',()=>{
  const p=setup('plasma'),a=screening(p,6)
  expect(a.lambda).toBeCloseTo(.07433942,7)
  expect(screening(p,0).charge).toBe(1)
  expect(screening({...p,probe:a.lambda},6).charge).toBeCloseTo(2/Math.E)
  expect(screening({...p,density:4e16},6).lambda).toBeCloseTo(a.lambda/2)
  expect(checkModel({type:'physics',model:'plasma',id:'x',params:[{key:'density',value:1e25},{key:'temperature',value:.001}]}).join('')).toContain('Debye')
  const b=helix(p,2)
  expect(b.now.z).toBeCloseTo(b.pitch)
  expect(b.pitch).toBeCloseTo(32.79724,4)
  expect(helix({...p,along:0},6).now.z).toBe(0)
  expect(helix({...p,across:0},6).radius).toBe(0)
  for(const f of [.33,1.25,2.99]){
    const {x,y}=b.at(f)
    expect(Math.hypot(x,y)).toBeCloseTo(b.radius,11)
  }
})

it('P80 膜电压连续、两路电流与充电速率相符，零电导保留初值',()=>{
  const p=setup('channelvoltage'),a=opening(p,3)
  expect(a.avg).toBe(15)
  expect(a.volts(5)).toBeCloseTo(15-105*Math.exp(-2),10)
  expect(a.tau).toBe(2.5)
  expect(opening(p,3+1e-10).v).toBeCloseTo(a.v,7)
  expect(opening(p,3+1e-10).na).toBe(0)
  expect(opening({...p,sodium:0,potassium:0},6).v).toBe(-90)
  const rest=opening({...p,width:300},3)
  expect(rest.na).toBeCloseTo(-rest.k)
  expect(rest.na).not.toBe(0)
  for(const t of [.5,2.5,3.5,5.5]){
    const b=opening(p,t),h=1e-5
    expect(b.cap*(b.volts(b.ms+h)-b.volts(b.ms-h))/(2*h)+b.na+b.k).toBeCloseTo(0,7)
  }
})

it('P81 球面折射两侧射线参数相同，计时等于逐段弦长除以速度',()=>{
  const p=setup('seismic'),R=earthRadius,b=earthRay(p)
  expect(b.distance).toBeCloseTo(172.20586,5)
  expect(earthRay(p,0).end).toBeCloseTo(2*(2891/13+3480/8),8)
  expect(earthRay({...p,shear:1}).distance).toBeNull()
  expect(earthRay({...p,shear:1,layer:2}).distance).toBeCloseTo(176.82038,4)
  expect(earthRay({...p,shear:1},40).touches).toBe(false)
  for(const angle of [0,1,10,32,45,89]){
    const a=earthRay(p,angle)
    expect(earthRay({...p,speed:13},angle).distance).toBeCloseTo(180-2*angle,7)
    const {x,y}=a.nodes.at(-1)!
    expect(Math.hypot(x,y)).toBeCloseTo(R)
    if(a.through)expect(p.radius!*Math.sin(a.j)/a.w).toBeCloseTo(a.ray,9)
    a.nodes.slice(1).forEach((u,i)=>{
      const v=a.nodes[i]!
      expect(Math.hypot(u.x-v.x,u.y-v.y)).toBeCloseTo((u.t-v.t)*(i===1&&a.through?a.w:a.v),6)
    })
  }
})

it('P82 对照逐步推进的振子、修正不变量与固定种子四分之一圆实验',()=>{
  expect(energyStep(.8,1).energy).toBeCloseTo(.7696)
  expect(energyStep(.8,2000).rk).toBeCloseTo(.00121808,7)
  for(const h of [.008,.8,1.99]){
    let x=1,v=0,X=1,V=0,err=0
    for(let i=0;i<=2000;i++){
      const a=energyStep(h,i)
      err=Math.max(err,Math.abs(a.modified-1),Math.abs(x-a.x),Math.abs(v-a.v),
        Math.abs(X-a.rx),Math.abs(V-a.rv),Math.abs(a.rk-X*X-V*V),a.lower-a.energy,a.energy-a.upper)
      v-=h*x;x+=h*v
      const x2=X+h*V/2,v2=V-h*X/2,x3=X+h*v2/2,v3=V-h*x2/2,x4=X+h*v3,v4=V-h*x3
      const dV=-(X+2*x2+2*x3+x4)/6
      X+=h*(V+2*v2+2*v3+v4)/6;V+=h*dV
    }
    expect(err).toBeLessThan(1e-8)
  }
  const p=setup('longrun',{method:1}),a=longRun(p,6)
  expect(a.estimate(0)).toBeNull()
  expect(a.estimate(2000)).toBe(3.134)
  expect(a.hits(300)).toBe(a.points.filter(x=>x.inside).length)
  expect(a.hits(2000)).toBe(longRun({...p},6).hits(2000))
  expect(a.se(400)).toBeCloseTo(a.se(100)/2)
})
it('P83 固定偏差、协方差、校准极限与同一批随机数',()=>{
  const p=setup('uncertainty',{sigma:0}),a=measuring(p,6)
  expect(a.at(0)).toBeNull()
  expect(a.now!.error).toBe(151)
  expect(a.at(1)).toEqual(a.at(100))
  const corrected=measuring({...p,correct:1},6).now!
  expect(corrected.u).toBe(37.5)
  expect(corrected.error).toBe(0)
  expect(measuring({...p,correct:1,independent:1},6).now!.u**2).toBeCloseTo(.25**2*12500)
  const q=setup('uncertainty'),r=measuring(q,6),z=measuring({...q,correct:1},6)
  expect(r.now!.error).toBeCloseTo(151.416882,5)
  expect(r.now!.A-z.now!.A).toBeCloseTo(1)
  expect(r.now!.noise).toBeCloseTo(r.at(1)!.noise/10)
  expect(z.now!.u**2).toBeCloseTo(z.now!.random**2+z.now!.shared**2,10)
})
