import { cosRad,sinRad } from '../physics/angles.js'
import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export function evolve(x:number,v:number,k:number,m:number,t:number){
  const ω=Math.sqrt(k/m),s=sinRad(ω*t),c=cosRad(ω*t)
  return {x:x*c+v*(ω?s/ω:t),v:v*c-x*ω*s}
}
// 平面振子。只换弹簧的对称性，保持初态不变。在换挡点位置、动量连续，势能跳变。
export function symmetric(p:Params,t:number){
  const m=p.mass!,k=p.k!,h=p.start!,switchAt=Math.PI/4*Math.sqrt(m/k)
  const open=p.kind===0,abrupt=p.kind===3,switched=abrupt&&t>=switchAt
  const beforeX=open?0:p.kind===2?4*k:k
  const first=Math.min(t,switched?switchAt:t)
  const x0=evolve(h,p.vx!,beforeX,m,first),y0=evolve(0,p.vy!,k,m,first)
  const kx=switched?k*2:beforeX,ky=switched?k*2:k
  const x=switched?evolve(x0.x,x0.v,kx,m,t-first):x0
  const y=switched?evolve(y0.x,y0.v,ky,m,t-first):y0
  const energy=(m*(x.v**2+y.v**2)+kx*x.x**2+ky*y.x**2)/2
  const px=m*x.v,py=m*y.v,L=x.x*py-y.x*px,torque=(kx-ky)*x.x*y.x
  const work=switched?k*(x0.x*x0.x+y0.x*y0.x)/2:0
  return {x:x.x,y:y.x,px,py,L,torque,work,energy,switchAt,kx,ky,end:8*switchAt}
}
export const balances:Collection={
  noether:lab({
    cue:/诺特(?:定理|守恒)|诺瑟定理|对称(?:性)?与守恒|对称性和守恒|Noether|symmetr(?:y|ies) and conservation/i,
    title:['诺特定理与守恒量','Noether’s theorem and symmetries'],
    why:['沿一个方向平移、绕原点转、把实验推迟一秒。这些对称性各管住哪个量？','Translate, rotate, or start later. Which conserved quantity corresponds to each symmetry?'],
    controls:[pick('kind','装置','Potential',[['横向自由','Free along x'],['各向相同','Isotropic'],['横向更硬','Stiffer x'],['定时加硬','Timed change']],1),
      domain(ctl('mass','质量','Mass',.1,4,1,.1,'kg'),1e-5,1e6),domain(ctl('k','基准劲度','Base stiffness',.1,5,1,.1,'N/m'),1e-5,1e6),
      domain(ctl('start','起点横坐标','Initial x',-3,3,1,.1,'m'),-1e5,1e5),
      domain(ctl('vx','初始水平速度','Initial vx',-3,3,1,.1,'m/s'),-1e5,1e5),
      domain(ctl('vy','初始竖直速度','Initial vy',-3,3,1,.1,'m/s'),-1e5,1e5)],
    duration:p=>symmetric(p,0).end,sharedEnd:true,compare:['kind',2,1],
    fields:[['L','角动量','Angular momentum','kg·m²/s',6],['px','水平动量','Horizontal momentum','kg·m/s',6],['E','机械能','Energy','J',6],
      ['work','切换输入功','Switch work','J',6],['torque','力矩','Torque','N·m',6]],
    data:(p,t)=>{const a=symmetric(p,t);return[a.L,a.px,a.energy,a.work,a.torque]},
    marks:p=>{const a=symmetric(p,0)
      return [stop('start','初态','Initial',0),stop('change',p.kind===3?'加硬一刻':'八分之一',p.kind===3?'Switch':'One eighth',a.switchAt),
        stop('quarter','四分之一','Quarter',a.end/4),stop('end','末态','End',a.end)]},
    frame:(_p,t)=>digits(t,6)+' s',
    hint:['点选 4 种装置。沿空心点拖起点。看势能等高线和三个量从起点到现在的变化。','Select a potential and drag the open starting point. Compare potential contours and changes in three quantities.'],
    note:(p,_t,zh)=>[
      zh?'横着平移不改变势能，水平方向没有力，水平动量守恒。':'Horizontal shifts leave potential unchanged. No horizontal force, so horizontal momentum is constant.',
      zh?'势能只看离原点多远。转过任意角度都一样，力矩为 0。':'Potential depends only on distance. Any rotation leaves it unchanged, and torque vanishes.',
      zh?'横向比纵向硬。连续旋转对称性消失，角动量可能改变。':'Different stiffnesses break continuous rotational symmetry. Angular momentum may change.',
      zh?'按指定时刻加硬会输入功，机械能可以改变。圆对称还在，角动量仍守恒。':'Switching stiffness can add work. Rotation symmetry survives, conserving angular momentum.',
    ][p.kind!]!,
    assume:['无耗散的平面振子。定时切换让两向劲度同时翻倍，位置、速度连续。显示的是对所有初态的守恒保证，特殊轨迹上其他量也可能不变。','Planar oscillator, no drag. Timed switch doubles both stiffnesses without changing position or velocity instantaneously. Special initial states may preserve extra quantities.'],
    math:[tex`V=(k_xx^2+k_yy^2)/2`,tex`L_z=xp_y-yp_x,\quad\dot L_z=(k_x-k_y)xy`,tex`\Delta E=\tfrac12 k(x^2+y^2)`],
    inline:['L','px','E','work','torque'],
    source:'UCLA · D’Hoker, Classical Mechanics, 2.9 Examples of symmetries and conserved charges',
  }),
}
