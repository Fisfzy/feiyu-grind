import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

type State={x:number;y:number;u:number;v:number}
export function attraction(mu:number,x:number,y:number){
  const r=Math.hypot(x+mu,y),s=Math.hypot(x+mu-1,y)
  const a=-(1-mu)/r**3,b=-mu/s**3
  const gx=a*(x+mu)+b*(x+mu-1),gy=(a+b)*y
  return {r,s,gx,gy,potential:(1-mu)/r+mu/s}
}
export function saddle(mu:number,i:number){
  if(i>=4)return {x:.5-mu,y:(i===4?1:-1)*Math.sqrt(3)/2}
  let left=i===1?-mu:i===2?1-mu:-2,right=i===1?1-mu:i===2?2:-mu
  for(let j=0;j<60;j++){
    const x=(left+right)/2
    if(x+attraction(mu,x,0).gx>0)right=x;else left=x
  }
  return {x:i===1&&mu===.5?0:(left+right)/2,y:0}
}
function shift(q:State,k:State,h:number){
  return {x:q.x+h*k.x,y:q.y+h*k.y,u:q.u+h*k.u,v:q.v+h*k.v}
}
export function restricted(p:Params,t:number){
  const mu=p.mu!,i=p.point!,eq=saddle(mu,i),a=attraction(mu,eq.x,eq.y)
  // 用最近主星的距离作偏移单位，保证小质量比时也不会把试验粒子放进奇点。
  const q0={x:eq.x+.01*p.offset!*Math.min(a.r,a.s),y:eq.y,u:0,v:0}
  const rate=({x,y,u,v}:State)=>{
    const {gx,gy}=attraction(mu,x,y)
    return {x:u,y:v,u:x+gx+2*v,v:y+gy-2*u}
  }
  const jacobi=({x,y,u,v}:State)=>x*x+y*y+2*attraction(mu,x,y).potential-u*u-v*v
  // 只有偏离平衡时才作积分。无扰动分支直接使用解析的共转解。
  const span=.8*t/6,n=Math.ceil(span/.004),h=span/(n||1)
  let q=q0
  const path=[q]
  if(p.offset)for(let j=0;j<n;j++){
    const k=rate(q),l=rate(shift(q,k,h/2)),m=rate(shift(q,l,h/2)),r=rate(shift(q,m,h))
    q=shift(shift(shift(shift(q,k,h/6),l,h/3),m,h/3),r,h/6)
    path.push(q)
  }
  const g=attraction(mu,q.x,q.y),v=rate(q)
  const rotate=(x:number,y:number,time=span)=>{
    const c=p.frame?Math.cos(time):1,s=p.frame?Math.sin(time):0
    return {x:c*x-s*y,y:s*x+c*y}
  }
  const gravity=Math.hypot(g.gx,g.gy),rotating=p.offset?Math.hypot(v.u,v.v):0
  const drift=Math.hypot(q.x-eq.x,q.y-eq.y)
  return {g,eq,q,q0,path,rotate,span,gravity,rotating,drift,v,C:jacobi(q),initial:jacobi(q0)}
}
export const orbits:Collection={
  lagrange:lab({
    cue:/拉格朗日点|三体问题|限制性?三体|圆型三体|地月平衡点|lagrange (?:point|equilib)|lagrangian point|three.body problem|\bcr3bp\b/i,
    title:['限制性三体问题与拉格朗日点','Restricted three-body problem and Lagrange points'],
    why:['飞船在 L1 看起来不动。如果引力真的为 0，它又靠什么随两颗星一起绕行？','L1 looks stationary. If gravity vanished, what would keep a spacecraft orbiting with the primaries?'],
    controls:[
      ctl('point','拉格朗日点 L','Lagrange point L',1,5,1,1,'',true),
      domain(ctl('mu','较小天体的质量占比 μ','Smaller mass fraction',.001,.5,.012151,.001),1e-9,.5,'positive smaller fraction of the total mass, at most one half'),
      pick('frame','坐标系','Frame',[['共转','Rotating'],['惯性','Inertial']]),
      ctl('offset','初始横移 / 最近主星距离','Initial Δx / nearer distance',-2,2,0,.1,'%')],
    duration:6,compare:['frame',1,0],art:['physics/satellite'],
    fields:[['gravity','合引力加速度','Net gravitational acceleration','',8],['rotating','共转系加速度','Rotating acceleration','',8],
      ['x','共转 x','Rotating x','',8],['y','共转 y','Rotating y','',8],['drift','偏离平衡点','Distance from equilibrium','',8],
      ['C','雅可比常数','Jacobi constant','',9]],
    data:(p,t)=>{const a=restricted(p,t);return [a.gravity,a.rotating,a.q.x,a.q.y,a.drift,a.C]},
    inline:['gravity','rotating','drift'],
    marks:()=>[stop('start','与双星共转','Corotating start',0),stop('turn','转过 0.4 rad','0.4 rad',3),stop('end','转过 0.8 rad','0.8 rad',6)],
    frame:(_p,t)=>'ωt = '+Number((t*.8/6).toFixed(4))+' rad',
    hint:['点 L1 到 L5，切到惯性系看飞船绕行。再把起点稍稍移开，比较两系和雅可比常数。','Choose L1–L5 and switch to the inertial frame. Then displace the start and compare the frames and the Jacobi integral.'],
    note:(p,_t,zh)=>p.offset?(zh?'起点偏离平衡点。共转系还要计入离心和科里奥利项。短时间偏离的大小不能单独判定稳定性。':'Off equilibrium, include centrifugal and Coriolis terms. A short drift alone cannot establish stability.'):
      p.mu===.5&&p.point===1?(zh?'等质量双星的 L1 恰在质心，两股引力正好抵消。这是特例。':'Equal masses put L1 at the barycenter. Here alone the two pulls cancel.'):
      (zh?'合引力提供绕质心转动所需的向心加速度。换到共转系，离心项刚好抵消它。':'Gravity supplies the acceleration toward the barycenter. In the rotating frame the centrifugal term balances it.'),
    assume:['平面圆型限制性三体。主星间距、角速度和总引力参数都取 1，初速在共转系为 0。忽略试验粒子的反作用。默认 μ 近似地月。','Planar circular restricted problem. Separation, angular speed and total GM are 1. Zero initial rotating velocity, massless test body. Default μ approximates Earth–Moon.'],
    caption:['左图物体放大，右图单独看飞船。实箭头是引力加速度，虚箭头是共转系惯性项，图内箭长同尺。','Bodies enlarged on left. Craft detail on right. Solid for gravity, dashed for frame terms, same scale within a panel.'],
    math:[tex`\ddot x=x+2\dot y+g_x,\quad\ddot y=y-2\dot x+g_y`,tex`C=x^2+y^2+2[(1-\mu)/r_1+\mu/r_2]-v_{\rm rot}^2`],
    source:'Rochester, Restricted three-body problem, ch. 11 · Colorado Boulder, CR3BP and Jacobi constant',
  }),
}
