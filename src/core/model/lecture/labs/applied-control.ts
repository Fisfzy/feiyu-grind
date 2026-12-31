import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// 1 kg 双积分器。采样间隔内推力不变，直接用匀加速公式推进。反馈微分取负的实测速度。
export function controller(p:Params){
  const dt=p.dt!,r=p.target!,steps=p.steps!
  let x=0,v=0,j=0,peak=0,low=0,peakAt=0,cut=false,first:number|undefined
  const rows:{t:number;x:number;v:number;j:number;f:number}[]=[]
  for(let n=0;n<steps;n++){
    const t=n*dt,e=r-x,f=p.kp!*e+p.ki!*j-p.kd!*v
    const pos=(d:number)=>x+d*(v+f*d/2),next=pos(dt)
    if(Math.max(Math.abs(next),Math.abs(v+dt*f))>1e12){cut=true;break}
    rows.push({t,x,v,j,f})
    const extremum=f?-v/f:0
    for(const d of extremum>0&&extremum<dt?[extremum,dt]:[dt]){
      const value=pos(d)
      if(value>peak){peak=value;peakAt=t+d}
      low=Math.min(low,value)
      if(first===undefined&&value>=r){
        let l=0,b=d
        for(let i=0;i<52;i++){
          const m=(l+b)/2
          if(pos(m)<r)l=m
          else b=m
        }
        first=t+b
      }
    }
    j+=dt*e;x=next;v+=dt*f
  }
  const end=rows.length*dt
  rows.push({t:end,x,v,j,f:p.kp!*(r-x)+p.ki!*j-p.kd!*v})
  const at=(t:number)=>{
    const time=Math.max(0,Math.min(end,t))
    const i=Math.min(rows.length-1,Math.floor(time/dt+1e-10))
    const row=rows[i]!,d=Math.max(0,time-row.t)
    return {...row,i,t:time,x:row.x+d*(row.v+row.f*d/2),v:time===peakAt&&d>0&&d<dt?0:row.v+row.f*d}
  }
  return {rows,end,low,peak,peakAt,first,r,cut,dt,at}
}
const gain=(key:string,label:string,en:string,v:number,max:number,unit:string)=>domain(ctl(key,label,en,0,max,v,.1,unit),0,1e6)
export const regulation:Collection={
  pidcontrol:lab({
    cue:/(?:控制论|控制系统|采样|超调).{0,6}\bPID\b|PID\s*(?:调节|控制|参数|反馈|整定|算法)|比例积分微分|闭环控制|(?:^|讲讲)PID(?:怎么回事|$)|\bPID (?:controller|control|gains?|tuning|feedback|please)|closed[- ]loop control/i,
    title:['PID 控制与超调','PID control and overshoot'],
    why:['离目标越远就推得越用力。把比例增益调大，能更早停稳吗？','Push harder when the target is far away. Does increasing proportional gain make the load settle sooner?'],
    controls:[gain('kp','比例增益 Kp','Proportional Kp',4,75,'N/m'),gain('ki','积分增益 Ki','Integral Ki',.4,8,'N/(m·s)'),
      gain('kd','微分增益 Kd','Derivative Kd',2,14,'N·s/m'),
      domain(ctl('dt','采样间隔','Sample period',.01,.5,.1,.01,'s'),.001,5),
      domain(ctl('target','目标位置','Target',.05,3,1,.05,'m'),1e-5,1e4),
      domain(ctl('steps','控制次数','Intervals',10,120,60,1,'',true),1,2000,'up to 2000 sampled force intervals')],
    art:['physics/cart','physics/wheel'],caption:['车身和轮子放大显示，位置看车中心。','Cart and wheels enlarged. Read the center.'],compare:['kp',64,4],duration:p=>Math.max(controller(p).end,p.dt!),
    inline:['x','v','peak'],fields:[['x','位置','Position','m',6],['v','速度','Velocity','m/s',5],['force','采样推力','Sampled force','N',5],['integral','积分状态','Error integral','m·s',6],['peak','区间内峰值','Peak in window','m',6]],
    data:(p,t)=>{const a=controller(p),v=a.at(t);return[v.x,v.v,v.f,v.j,t>=a.end?a.peak:'—']},
    frame:(p,t)=>digits(controller(p).at(t).t,6)+' s',
    marks:p=>{const a=controller(p),end=Math.max(a.end,a.dt),m=[stop('start','启动','Start',0),stop('end','末次采样','End',end)]
      if(a.dt<end)m.push(stop('one','一步后','One step',a.dt))
      if(a.first!==undefined&&a.first<end-1e-8&&Math.abs(a.first-a.dt)>1e-8)m.push(stop('first','首次到达','First hit',a.first))
      if(a.peakAt>0&&a.peakAt<end-1e-8&&Math.abs(a.peakAt-(a.first??0))>1e-8&&Math.abs(a.peakAt-a.dt)>1e-8)m.push(stop('peak','最高位置','Peak',a.peakAt))
      return m.sort((a,b)=>a.t-b.t)},
    hint:['拖目标线。每次采样只改一次推力。对比两种比例增益，看越过目标后还有多快。','Drag the target line. Force changes only at samples. Compare speeds when crossing the target at two gains.'],
    note:(p,_t,zh)=>{const a=controller(p)
      if(a.cut)return zh?'下一步位置或速度绝对值超过 10¹²，已停在上一个采样点。':'Next position or speed exceeds 10¹² in magnitude. Stopped at the last sample.'
      return zh?'刚到目标时若还有速度，负反馈得把它刹住。采样间隔内推力不变，推得太猛会冲过头。':'Velocity at the target still needs braking. Between samples the force is held, so a large correction can overshoot.'},
    assume:['1 kg 质点从原点静止出发。目标为正，无摩擦，无推力限幅。积分用左矩形，微分用负速度。只看有限时段。','A 1 kg mass starts at rest at zero. Positive target, no drag or saturation. Left rectangles for integral, negative measured velocity for D. Finite window.'],
    math:[tex`e_n=r-x_n,\quad F_n=K_p e_n+K_i J_n-K_d v_n`,tex`J_{n+1}=J_n+he_n`,tex`x_{n+1}=x_n+hv_n+h^2 F_n/(2m)`,tex`v_{n+1}=v_n+hF_n/m`],
    source:'University of Michigan · Classical Control, digital controllers · Digital Motor Control library, PID block',
  }),
}
