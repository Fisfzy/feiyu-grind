import { cosRad,sinRad } from '../physics/angles.js'
import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {pendula} from './mechanics-pendula.js'
import {balances} from './mechanics-symmetry.js'

// 驻定路径 x*=A sin(ωt)。试探增量 η=u sin(νt) 两端为零，交叉项只剩 m·v*·η。
export function action(p:Params,t:number){
  const T=p.span!,m=p.mass!,k=p.k!,u=p.bend!,ω=Math.sqrt(k/m),ν=p.mode!*Math.PI/T,A=p.amplitude!
  const eta=t===T?0:u*sinRad(ν*t),x=A*sinRad(ω*t),v=A*ω*cosRad(ω*t)
  const d1=ν*ν-ω*ω,d2=ν*ν+ω*ω
  const base=m*A*A*ω*sinRad(2*ω*t)/4
  const delta=m*v*eta+m*u*u/4*(d1*t+(t===T?0:d2*sinRad(2*ν*t)/(2*ν)))
  return {x,v,eta,alt:x+eta,base,trial:base+delta,delta,T,ω,ν,tip:T/(2*p.mode!)}
}
export type XP={x:number;p:number}
export const phaseSpan=(p:Params)=>p.k?2*Math.PI*Math.sqrt(p.mass!/p.k):p.span!
export function hamilton(p:Params,t:number){
  const m=p.mass!,k=p.k!,ω=Math.sqrt(k/m),x=p.x!,q=p.momentum!
  const shift=(z:XP,dt:number)=>{
    const c=cosRad(ω*dt),s=sinRad(ω*dt)
    return {x:c*z.x+z.p*(ω?s/(m*ω):dt/m),p:c*z.p-m*ω*z.x*s}
  }
  const now=shift({x,p:q},t),twin=shift({x,p:-q},t)
  const dx=p.width!/2,dp=p.height!/2
  const vertices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>shift({x:x+i!*dx,p:q+j!*dp},t))
  // 先变换两条边，避免离原点很远的小框在相减时丢位。
  const u=shift({x:2*dx,p:0},t),v=shift({x:0,p:2*dp},t)
  const area=u.x*v.p-u.p*v.x,H=now.p**2/(2*m)+k*now.x**2/2
  return {now,twin,vertices,area,H,ω,m,k,x,q,shift}
}
const kg=domain(ctl('mass','质量','Mass',.1,5,1,.1,'kg'),1e-5,1e6)
const flex=(key:string,z:string,e:string,v:number,unit:string)=>domain(ctl(key,z,e,-3,3,v,.05,unit),-1e4,1e4)
export const models:Collection={
  actionpath:lab({
    cue:/最小作用量|最小作用原理|作用量原理|驻定作用量|作用量驻值|哈密顿原理|拉格朗日力学|变分原理|least action|stationary action|Hamilton.?s principle|Lagrangian mechanics/i,
    title:['最小作用量与驻定路径','Least action and stationary action'],
    why:['起点、终点和时间都固定。贴着真实路径改一小点，作用量一定增加吗？','Hold endpoints and duration fixed. Must every small change in the true path increase the action?'],
    controls:[kg,domain(ctl('k','劲度系数','Stiffness',0,9,1,.1,'N/m'),0,1e6),flex('amplitude','解的振幅','Solution amplitude',1,'m'),
      domain(ctl('span','固定时长','Fixed time',.2,9,1.5*Math.PI,.05,'s'),1e-5,1e4),flex('bend','扰动幅度','Perturbation',1,'m'),
      domain(ctl('mode','扰动半波数','Half waves',1,6,1,1,'',true),1,120)],
    duration:p=>p.span!,compare:['mode',2,1],
    fields:[['diff','试探减真实','Trial minus true','J·s',7],['base','真实路径作用量','True action','J·s',6],['trial','试探路径作用量','Trial action','J·s',6],['x','真实位置','True position','m'],['y','试探位置','Trial position','m']],
    data:(p,t)=>{const a=action(p,t);return [a.delta,a.base,a.trial,a.x,a.alt]},
    marks:p=>[stop('start','起点','Start',0),stop('tip','首个波腹','First antinode',action(p,0).tip),stop('end','同一终点','Same endpoint',p.span!)],
    frame:(_p,t)=>digits(t,6)+' s',
    hint:['拖橙色空心点改路径的弯曲幅度。等走到相同终点，再切换 1 个和 2 个半波。','Drag the orange handle to bend the path. Compare one and two half waves at the common endpoint.'],
    note:['两端固定，作用量的一阶变化为 0。二阶变化取决于扰动频率，可能一边增加，换个方向又减少。','Fixed endpoints cancel the first variation. The second variation can have either sign for different frequencies.'],
    assume:['一维理想弹簧。两条曲线用同一段时间，只有在相同终点比较才满足固定边界。图上只显示可辨的振荡，积分按解析式算。','1D ideal spring. Only the final comparison fixes both endpoints in time and position. Resolve visible cycles only. Analytic action.'],
    math:[tex`S=\int_0^T(m\dot x^2-kx^2)/2\,dt`,tex`x_*=A\sin(\omega t),\quad\omega^2=k/m`,
      tex`\eta=u\sin(\nu t),\quad\nu=n\pi/T`,tex`\Delta S(T)=mu^2T(\nu^2-\omega^2)/4`],
    source:'Gray & Taylor · When action is not least, American Journal of Physics 75 (2007)',inline:['diff','x','y'],
  }),
  phasespace:lab({
    cue:/相空间|哈密顿量|哈密顿力学|刘维尔定理|李乌维尔定理|Liouville(?:.?s)? theorem|Hamiltonian mechanics|phase space/i,
    title:['相空间与刘维尔定理','Phase space and Liouville’s theorem'],
    why:['同一时刻两个物体经过同一个位置，画到相空间里也会撞在一起吗？','Two paths pass through one position at the same time. Do their states coincide in phase space?'],
    controls:[kg,domain(ctl('k','劲度系数','Stiffness',0,10,4,.1,'N/m'),0,1e6),
      flex('x','初始位置','Start position',1,'m'),flex('momentum','初始动量','Start momentum',1,'kg·m/s'),
      domain(ctl('width','框宽 Δx','Width Δx',.1,2,.6,.1,'m'),1e-6,1e5),domain(ctl('height','框高 Δp','Height Δp',.1,2,.8,.1,'kg·m/s'),1e-6,1e5),
      domain(ctl('span','自由飞行时长','Free drift time',.1,6,2,.1,'s'),1e-5,1e4)],
    duration:phaseSpan,sharedEnd:true,compare:['k',0,4],
    fields:[['area','相面积','Phase area','J·s',8],['H','哈密顿量','Hamiltonian','J',7],
      ['x','甲位置','First x','m',6],['p','甲动量','First p','kg·m/s',6],['other','乙动量','Other p','kg·m/s',6]],
    data:(p,t)=>{const a=hamilton(p,t);return[a.area,a.H,a.now.x,a.now.p,a.twin.p]},
    marks:p=>{const end=p.k?2*Math.PI*Math.sqrt(p.mass!/p.k):p.span!
      return [stop('start','初态','Start',0),stop('quarter','四分之一','Quarter',end/4),stop('half','一半','Half',end/2),stop('end','末态','End',end)]},
    frame:(_p,t)=>digits(t,6)+' s',
    hint:['在相平面上拖甲的初态。乙的位置相同，初始动量相反。把弹簧系数设成 0 看自由漂移。','Drag the first initial state. The other starts at the same position with opposite momentum. Set k to 0 for free drift.'],
    note:['完整状态含位置和动量。同一时刻的演化可以倒推。框的形状会变，面积保持原值。','The full state includes position and momentum. The flow is invertible at a fixed time. The box changes shape while preserving area.'],
    assume:['无耗散的一维理想弹簧，k 为 0 时自由运动。框的 4 角按同一个哈密顿流演化。各轴按单位独立缩放。','One conservative linear spring, free motion at zero stiffness. The four corners follow the same Hamiltonian flow. Axes scaled independently.'],
    math:[tex`H=p^2/(2m)+kx^2/2`,tex`\dot x=p/m,\quad\dot p=-kx`,tex`\det\frac{\partial(x,p)}{\partial(x_0,p_0)}=1`],
    source:'UC San Diego · Hamiltonian Mechanics, Liouville theorem',inline:['area','x','p','other'],
  }),
  ...balances,
  ...pendula,
}
