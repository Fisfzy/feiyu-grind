import {digits,domain,gravity} from '../physics/controls.js'
import {deformation} from './continuum-elastic.js'
import {channels} from './continuum-flow.js'
import {waves} from './continuum-waves.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 固定支点的薄盘，spin 是角速度沿本体轴的分量。对慢根有理化，避免高速时两个大数相减。
export function precession(p:Params){
  const θ=p.angle!*Math.PI/180,c=p.angle===90?0:Math.cos(θ),s=p.angle===180?0:Math.sin(θ)
  const r=p.radius!,d=p.arm!,m=p.mass!,g=p.gravity!,J=m*r*r/2,I=J/2+m*d*d
  const B=J*p.spin!,A=I*c,C=m*g*d,D=B*B-4*A*C
  const tiny=Math.abs(D)<=16*Number.EPSILON*(B*B+Math.abs(4*A*C))
  const signed=B+(B<0?-1:1)*Math.sqrt(Math.max(0,D))
  const issue=p.angle===0||p.angle===180?'axis':D<0&&!tiny?'real':!A&&(!B||p.fast)?'side':''
  const rate=issue?0:p.fast?signed/(2*A):2*C/signed
  const end=rate?2*Math.PI/Math.abs(rate):1
  const H=B-I*rate*c,radial=H*s,axial=H*c+I*rate,torque=C*s
  return {θ,c,s,I,J,B,C,H,radial,axial,rate,end,torque,issue,threshold:2*Math.sqrt(Math.max(0,A*C))/J}
}
export function whyTop(issue:string,zh:boolean){
  if(issue==='real')return zh?'自转不够快，没有这种固定倾角的匀速进动。':'Spin too small for steady precession at this tilt.'
  if(issue==='side')return zh?'轴水平时方程降为一次，需非零自转，只有一个有限解。':'At 90° the linear equation needs spin and has one finite root.'
  if(issue==='axis')return zh?'轴竖直，重力矩为 0，方位角没有定义。':'Zero torque. Azimuth is not defined on the vertical axis.'
  return ''
}
export const models:Collection={
  gyro:lab({
    inline:['vertical','moment'],
    cue:/陀螺(?:仪|进动|的进动|运动)?|稳恒进动|规则进动|进动角速度|gyroscope|gyroscopic precession|steady precession|spinning top/i,
    title:['陀螺的进动','Gyroscopic precession'],
    why:['重力指向下，为什么倾斜着转的陀螺能保持倾角，轴尖却绕着走？','Gravity points down. How can the tip circle while the tilt stays fixed?'],
    controls:[domain(ctl('angle','距竖直向上','Tilt from up',0,180,60,1,'°'),0,180),domain(ctl('spin','沿轴自转','Axial spin',-300,300,120,2,'rad/s'),-1e6,1e6),
      domain(ctl('mass','盘质量','Disk mass',.05,3,1,.05,'kg'),1e-6,1e6),domain(ctl('radius','盘半径','Disk radius',.01,.3,.1,.01,'m'),1e-5,1e4),
      domain(ctl('arm','支点到盘心','Pivot to center',.01,.5,.2,.01,'m'),1e-5,1e4),gravity,pick('fast','解','Branch',[['慢支','Slow'],['快支','Fast']])],
    duration:p=>precession(p).end,sharedEnd:true,compare:['spin',240,120],
    fields:[['rate','进动角速度','Precession rate','rad/s',7],['moment','重力矩大小','Torque size','N·m',6],['threshold','最小轴向速率','Minimum spin magnitude','rad/s',6],
      ['vertical','竖直角动量','Vertical angular momentum','kg·m²/s',7]],
    data:(p,_t,zh)=>{const a=precession(p);return[a.issue?whyTop(a.issue,zh):a.rate,p.angle===180?0:a.torque,a.issue==='axis'?'—':a.threshold,a.issue?'—':a.axial]},
    marks:p=>{const a=precession(p)
      return a.issue?[stop('start','条件','Conditions',0)]:[stop('start','起点','Initial',0),stop('quarter','转 90°','Quarter',a.end/4),
        stop('half','转 180°','Half',a.end/2),stop('end','一周','Orbit',a.end)]},
    frame:(p,t,zh)=>whyTop(precession(p).issue,zh)||digits(t,6)+' s',
    hint:['拖左图的盘心改倾角。右图俯视，力矩沿圆的切向。把自转加倍，再试低于门槛的条件。','Drag the center in side view. In the top view torque is tangential. Double the spin, then try below threshold.'],
    note:(p,_t,zh)=>whyTop(precession(p).issue,zh)||(zh?'给定相应的初始进动速率，水平力矩转动角动量的方向，竖直角动量不变。直接松手可能出现章动。':'With the required initial rate, horizontal torque turns angular momentum and leaves its vertical part unchanged. Simply releasing the top can add nutation.'),
    assume:['固定支点，细杆无质量，轴对称薄盘。只解定倾角匀速进动。盘轴侧视随方位转，盘径、箭头单独缩放。','Fixed pivot, massless shaft and thin axisymmetric disk. Solve only uniform precession at constant tilt. Side view follows azimuth. Disk and vectors scaled separately.'],
    math:[tex`I_3=mr^2/2,\quad I_1=md^2+mr^2/4`,tex`I_1\cos\theta\,\Omega^2-I_3\omega_3\Omega+mgd=0`,tex`\dot{\mathbf L}=\mathbf r\times m\mathbf g`],
    source:'University of Rhode Island · Heavy symmetric top, steady precession (mln81)',
  }),
  ...deformation,
  ...channels,
  ...waves,
}
