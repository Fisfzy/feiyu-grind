import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 两个边界条件不能混用。管内无滑移，圆柱外是允许切向滑动的无环量势流。
export function viscous(p:Params,t:number){
  const R=p.radius!/1000,mu=p.viscosity!/1000,U=p.drop!*R*R/(8*p.length!*mu)
  const Q=Math.PI*R*R*U*1e6,estimate=2*p.rho!*R*Math.abs(U)/mu
  const Re=Math.abs(estimate-2300)<=8*Number.EPSILON*2300?2300:estimate
  const angle=(p.theta!+60*t)*Math.PI/180,v=-2*p.speed!*Math.sin(angle),cp=1-4*Math.sin(angle)**2
  return {R,U,Re,Q,angle,v,cp,profile:(y:number)=>2*U*(1-y*y),laminar:Re<2300}
}
// 半径取作 1，流函数为 y(1−1/r²)。在圆外的每条竖线上，正半轴外支严格递增。
export function flowHeight(x:number,b:number){
  if(b===0)return 0
  let lo=Math.sqrt(Math.max(0,1-x*x)),hi=1+Math.abs(b)
  for(let i=0;i<30;i++){
    const y=(lo+hi)/2
    if(y*(1-1/(x*x+y*y))>Math.abs(b))hi=y
    else lo=y
  }
  return Math.sign(b)*(lo+hi)/2
}
export const channels:Collection={
  poiseuille:lab({
    inline:['flow','re','coefficient','amount'],
    cue:/泊肃叶|泊松叶|哈根.{0,2}泊|雷诺数|[黏粘]性管流|圆管层流|圆柱绕流|Poiseuille|Reynolds number|laminar pipe flow|flow (?:past|around) a cylinder/i,
    title:['泊肃叶管流、雷诺数与圆柱绕流','Poiseuille flow, Reynolds number and flow around a cylinder'],
    why:['同样长的管子，压差也不变。半径加倍，每秒流出的水也只多一倍吗？','At fixed length and pressure drop, does doubling pipe radius just double the flow?'],
    controls:[pick('kind','边界','Boundary',[['圆管内','Inside pipe'],['圆柱外','Outside cylinder']]),
      domain(ctl('radius','半径','Radius',.1,4,1,.1,'mm'),1e-6,1e6),
      domain(ctl('length','管长','Pipe length',.1,5,1,.1,'m'),1e-6,1e6),
      domain(ctl('drop','管内压差','Pressure drop',0,500,80,5,'Pa'),-1e8,1e8),
      domain(ctl('viscosity','管内动力黏度','Pipe viscosity',.1,10,1,.1,'mPa·s'),1e-7,1e9),
      domain(ctl('rho','管内密度','Pipe density',.5,2000,1000,5,'kg/m³'),1e-7,1e6),
      domain(ctl('speed','柱外来流速度','Incident speed',.1,10,1,.1,'m/s'),1e-7,1e5),
      ctl('theta','柱面探针起角','Initial angle',0,360,0,1,'°')],
    duration:6,compare:p=>p.kind?{...p,theta:(p.theta!+90)%360}:{...p,radius:p.radius!>5e5?p.radius!/2:p.radius!*2},primary:'radius',
    fields:[['flow','层流解的流量','Laminar solution','mL/s',7],['re','按该解估计 Re','Estimated Re','',5],
      ['speed','管心或柱面切速','Centerline or tangential speed','m/s',7],['coefficient','压强系数','Pressure coefficient','',5],['amount','累计体积','Signed volume','mL',6]],
    data:(p,t)=>{const a=viscous(p,t);return p.kind?['—','—',a.v,a.cp,'—']:[a.Q,a.Re,2*a.U,'—',a.laminar?a.Q*t:'—']},
    marks:p=>p.kind?[stop('start','起点','Start',0),stop('turn','转 90°','Turn 90°',1.5),stop('half','对面','Opposite side',3),stop('end','一圈','Full turn',6)]:
      [stop('start','开表','Start timer',0),stop('one','1 秒','1 second',1),stop('end','6 秒','6 seconds',6)],
    frame:(p,t)=>p.kind?digits((p.theta!+60*t)%360)+'°':digits(t,4)+' s',
    hint:['拖管壁改半径。换到圆柱外，拖探针改起角，比较迎流点和侧面的压强。','Drag a pipe wall. Outside the cylinder, drag the probe to compare the upstream point with the side.'],
    note:(p,t,zh)=>p.kind?(zh?'从右侧起逆时针量角。势流贴着圆柱滑过，顶端速率是来流的 2 倍，模型没有尾涡。':'Measure from the right counterclockwise. Slip gives twice the incoming speed at the top. This model has no wake.'):
      !viscous(p,t).laminar?(zh?'按层流解估计的 Re 已到 2300 或更高。虚线只作试算，实际流量需另判流态。':'Estimated Re reaches 2300 or higher. The dashed laminar solution needs a separate regime check.'):
      (zh?'面积随半径平方变，平均速度也随半径平方变。把两项相乘才是流量。':'Area and mean speed each scale with radius squared. Multiply the two to get flow.'),
    assume:['充分发展、稳态、不可压牛顿流体。管壁无滑移，2300 仅为提示。另例为无黏无环量圆柱势流。','Steady incompressible flow. Fully developed Newtonian no-slip pipe flow. 2300 is a guide only. Separate inviscid cylinder model with zero circulation.'],
    caption:['管长、半径与速度另设比例。圆柱图按半径归一，探针在扫角。','Separate pipe length, radius and speed scales. Cylinder view in radii. Probe sweeps angle.'],
    math:[tex`u=2\bar u(1-r^2/R^2),\quad \bar u=R^2\Delta p/(8\mu L)`,tex`Q=\pi R^2\bar u,\quad Re=2\rho R|\bar u|/\mu`,
      tex`u_\theta=-2U\sin\theta,\quad C_p=1-4\sin^2\theta`],
    source:'Duke PHY414 · pressure-driven pipe flow · University of Iowa chapter 6, potential flow',
  }),
}
