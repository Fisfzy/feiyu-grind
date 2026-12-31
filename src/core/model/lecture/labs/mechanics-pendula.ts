import { cosRad,sinRad } from '../physics/angles.js'
import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {twins} from './mechanics-double.js'

export function modes(p:Params,t:number){
  const m=p.mass!,k=p.k!,c=p.link!,s=(p.left!+p.right!)/2,d=(p.left!-p.right!)/2
  const w=Math.sqrt(k/m),v=Math.sqrt((k+2*c)/m)
  const mean=s*cosRad(w*t),diff=d*cosRad(v*t),u=-w*s*sinRad(w*t),z=-v*d*sinRad(v*t)
  const x=mean+diff,y=mean-diff,dx=u+z,dy=u-z
  const A=(m*dx*dx+k*x*x)/2,B=(m*dy*dy+k*y*y)/2,C=2*c*diff*diff
  const total=k*s*s+(k+2*c)*d*d
  return {m,k,c,w,v,s,d,x,y,dx,dy,A,B,C,total,period:2*Math.PI/w,beat:c?Math.PI*(w+v)*m/(2*c):null}
}
const half=(p:Params)=>Math.PI*Math.sqrt(p.mass!/p.k!)
export const pendula:Collection={
  ...twins,
  normalmodes:lab({
    cue:/耦合振子|耦合振动|简正模|简正振动|耦合摆|耦合弹簧|coupled (?:pendul|oscillat|spring)|normal modes?\b/i,
    title:['耦合振子与简正模','Coupled oscillators and normal modes'],
    why:['只拉开左边，右边从静止开始。过一会儿，右边能把能量全接过去吗？','Release the left mass while the right starts still. Can the right ever take all the energy?'],
    controls:[domain(ctl('mass','单块质量','Each mass',.1,4,1,.1,'kg'),1e-5,1e6),domain(ctl('k','两侧劲度','Outer stiffness',.1,6,1,.1,'N/m'),1e-5,1e6),
      domain(ctl('link','中间劲度','Coupling',0,5,1.5,.05,'N/m'),0,1e6),
      domain(ctl('left','甲的初位移','Start A',-2,2,1,.05,'m'),-1e4,1e4),
      domain(ctl('right','乙的初位移','Start B',-2,2,0,.05,'m'),-1e4,1e4)],
    duration:p=>2*half(p),sharedEnd:true,compare:['link',0,1.5],
    fields:[['right','乙位移','B position','m',6],['left','甲位移','A position','m',6],['ea','甲和左弹簧','A and left spring','J',7],
      ['eb','乙和右弹簧','B and right spring','J',7],['ec','中间弹簧','Coupler','J',7],['total','总能量','Total energy','J',7],
      ['same','同相角频率','In-phase frequency','rad/s',6],['opposite','反相角频率','Opposite frequency','rad/s',6]],
    data:(p,t)=>{const a=modes(p,t);return[a.y,a.x,a.A,a.B,a.C,a.total,a.w,a.v]},
    marks:p=>{const h=half(p),q=modes(p,0).beat
      return [stop('start','松手','Release',0),stop('quarter','同相 1/4 周期','In-phase quarter',h/2),stop('half','同相半周期','In-phase half',h),
        ...(q&&q>1e-6&&q<2*h-1e-6&&Math.abs(q-h)>1e-6&&Math.abs(q-h/2)>1e-6?[stop('beat','两模相差 π','Relative phase π',q)]:[]),
        stop('end','同相整周期','In-phase cycle',2*h)].sort((a,b)=>a.t-b.t)},
    frame:(_p,t)=>digits(t,6)+' s',
    given:(p,zh)=>zh?`等质量 ${p.mass} kg，外弹簧各 ${p.k} N/m，中间 ${p.link} N/m。甲乙从 ${p.left} m 和 ${p.right} m 处静止释放，向右为正。`:
      `Masses ${p.mass} kg each, outer springs ${p.k} N/m, link ${p.link} N/m. Release A, B from ${p.left}, ${p.right} m. Right is positive.`,
    forecast:{at:'half',direct:true,label:'乙的位移',en:'Position of B',unit:'m',digits:5,
      scale:p=>{const r=Math.max(Math.abs(p.left!),Math.abs(p.right!))||1
        return {min:-r,max:r,step:r/100,start:0}},
      read:p=>modes(p,half(p)).y,
      explain:(p,t,zh)=>{const a=modes(p,t)
        return zh?`同相和反相的角频率各是 ${digits(a.w,5)}、${digits(a.v,5)} rad/s。乙的位移等于同相分量减去反相分量。`:
          `Frequencies are ${digits(a.w,5)} and ${digits(a.v,5)} rad/s. B takes the common component minus the opposite one.`}},
    hint:['拖两个物块的初位移。都向右拉同样多，中间弹簧就不会伸缩。拔掉中间弹簧再对照。','Drag either starting displacement. Equal displacements leave the coupler unstretched. Compare with the link removed.'],
    note:['每块的能量只含自身动能和外侧弹簧。中间弹簧单列。三项加起来才守恒。','Count each mass with its outer spring. Include the coupling spring as a third term to conserve energy.'],
    assume:['两块等质量、无阻尼、理想线性弹簧。只画相对平衡位置的位移，块和间距为示意。无碰撞。','Equal masses, no drag, linear springs. Displacements relative to equilibrium. Schematic blocks and spacing, no collisions.'],
    math:[tex`\omega_+^2=k/m,\quad\omega_-^2=(k+2c)/m`,tex`q_\pm=\tfrac12(x_{A0}\pm x_{B0})\cos(\omega_\pm t)`,
      tex`x_A=q_++q_-,\quad x_B=q_+-q_-`,tex`E_c=c(x_B-x_A)^2/2`],
    source:'Stanford · Coupled Oscillators and Normal Modes',art:['physics/mass'],inline:['right','left','eb','ea','ec','total','same','opposite'],
  }),
}
