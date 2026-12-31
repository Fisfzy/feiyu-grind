/* eslint-disable vitest/expect-expect, vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import {expect,it} from 'vitest'

import {precession} from '../../../../src/core/model/lecture/labs/continuum.js'
import {bending} from '../../../../src/core/model/lecture/labs/continuum-elastic.js'
import {flowHeight,viscous} from '../../../../src/core/model/lecture/labs/continuum-flow.js'
import {emPair,packetPair} from '../../../../src/core/model/lecture/labs/continuum-waves.js'
import {setup,topics} from './lab-examples.js'
it('流体、刚体与场的长短标题',()=>{
  topics({gyro:['陀螺','陀螺进动','gyroscope'],beam:['悬臂梁','应力应变','屈曲','beam bending'],
    poiseuille:['管内泊肃叶流','雷诺数','圆柱绕流','Poiseuille flow'],groupwave:['相速度','群速度','group velocity'],
    radiation:['电磁波','圆偏振','electromagnetic wave']},['修一根大梁','市场行情','市场份额','电磁波谱'])
})
it('P31 水平轴的降阶、临界自转与两支解的力矩',()=>{
  const p=setup('gyro'),a=precession(p)
  expect(precession({...p,angle:90}).rate).toBeCloseTo(1.96/.6,13)
  expect(precession({...p,angle:90,fast:1}).issue).toBe('side')
  expect(precession({...p,spin:a.threshold}).issue).toBe('')
  expect(precession({...p,spin:60}).issue).toBe('real')
  expect(precession({...p,angle:0}).issue).toBe('axis')
  for(const fast of [0,1])for(const spin of [-120,120])for(const angle of [60,135]){
    const b=precession({...p,fast,spin,angle})
    expect(b.rate*b.radial).toBeCloseTo(b.torque,11)
    expect(b.rate).toBeCloseTo(-precession({...p,fast,spin:-spin,angle}).rate,11)
  }
})
it('P32 翻转不改变面积，端部挠度、固定端应变、压杆临界值分别核对',()=>{
  const p=setup('beam'),a=bending(p,6),b=bending({...p,flip:1},6)
  expect(a.deflect(1)).toBeCloseTo(.005,14);expect(a.deflect(0)).toBe(0)
  expect(a.strain).toBeCloseTo(.000075,14);expect(a.area).toBe(b.area)
  expect(b.deflect(1)*16).toBeCloseTo(a.deflect(1),14)
  expect(b.critical/a.critical).toBeCloseTo(16,11)
  expect(bending({...p,force:7000,axial:1},6*a.critical/7000).issue).toBe('critical')
  expect(bending({...p,height:150},0).issue).toBe('deep')
  expect(bending({...p,force:900},6).issue).toBe('slope')
})
it('P33 体积流量与速度截面积分、压差换号、零滑移和势流边界',()=>{
  const p=setup('poiseuille'),a=viscous(p,0)
  expect(a.Q).toBeCloseTo(.01*Math.PI,13);expect(a.Re).toBeCloseTo(20,11)
  expect(a.profile(1)).toBe(0);expect(viscous({...p,radius:2},0).Q/a.Q).toBe(16)
  expect(viscous({...p,drop:-80},0).Q).toBe(-a.Q)
  expect(viscous({...p,drop:-80000},0).laminar).toBe(false)
  let sum=0
  for(let i=0;i<500;i++)sum+=Math.PI*a.R**2*(2*i+1)/500**2*a.profile((i+.5)/500)*1e6
  expect(sum).toBeCloseTo(a.Q,6)
  expect(viscous(p,1.5).cp).toBe(-3);expect(viscous(p,3).cp).toBe(1)
  for(const b of [-1,.5,1])for(const x of [-2,0,.1]){
    const y=flowHeight(x,b)
    expect(y*(1-1/(y*y+x*x))).toBeCloseTo(b,7)
  }
})
it('P34 两支直接相加等于载波乘包络，小间距趋向群速',()=>{
  const p=setup('groupwave'),a=packetPair(p,8)
  expect(a.phase).toBe(4);expect(a.lo).toBeCloseTo(2.8,13)
  expect(a.envelope).toBeCloseTo(2.02041028867,9)
  expect(packetPair({...p,band:.00001},8).u).toBeCloseTo(a.group,11)
  for(const x of [0,.35,1,2.208]){
    const y=x*a.λ
    expect(a.height(x)).toBeCloseTo((Math.cos(.8*y-a.lo*a.time)+Math.cos(1.2*y-a.hi*a.time))/2,12)
  }
})
it('P35 线偏振过零、圆偏振恒流、电磁正交与向前能流',()=>{
  const p=setup('radiation')
  expect(emPair(p,1).flux).toBe(0);expect(emPair(p,2).ey).toBe(3)
  for(const t of [0,.2,1,2.35,8])for(const q of [-1,-.2,0,1]){
    const a=emPair({...p,ellipticity:q},t)
    expect(a.ey*a.by+a.ez*a.bz).toBeCloseTo(0,16)
    expect((a.ey*a.bz-a.ez*a.by)*299792458).toBeCloseTo(a.E**2,10)
    if(Math.abs(q)===1)expect(a.flux).toBeCloseTo(.023889768568,10)
  }
})
