import {niceTop} from '../physics/controls.js'
import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'
import {vtPerKelvin} from './starlight-carriers.js'

// 与 junction 共用 k/q。统一在 V、kΩ、mA 下求交，Is 由 pA 换算。
const thermal=300*vtPerKelvin
export function characteristic(p:Params){
  const sat=p.isat!*1e-9
  return {
    diode:(vd:number)=>sat*Math.expm1(vd/thermal),
    drop:(current:number)=>thermal*Math.log1p(current/sat),
  }
}
export function diodeLoad(p:Params,t:number){
  const supply=p.supply!*clamp(t/6),r=p.r!,{diode,drop}=characteristic(p)
  // Vs = VD + RI，右侧严格递增。用 VD(I) 避免直接在高电压端计算大指数。
  let lo=0,hi=supply/r
  for(let i=0;i<64;i++){
    const mid=(lo+hi)/2
    if(drop(mid)+mid*r<supply)lo=mid
    else hi=mid
  }
  const current=(lo+hi)/2,vd=drop(current),vr=current*r
  return {supply,r,vd,vr,current,diode,drop,load:(v:number)=>(supply-v)/r}
}

export const currentScale=(p:Params)=>niceTop(Math.max(.1,p.supply!/Math.min(1,p.r!)))
export function readCurrent(ma:number){
  if(ma===0)return '0 mA'
  const [unit,factor]=ma>=.1?['mA',1] as const:ma>=.001?['μA',1e3] as const:
    ma>=1e-6?['nA',1e6] as const:['pA',1e9] as const
  return Number((ma*factor).toPrecision(4))+' '+unit
}

function note(p:Params,t:number,zh:boolean){
  const {supply,vd,vr,current}=diodeLoad(p,t)
  if(!supply)return zh?'电源为零，两条曲线在原点相交。':'At zero supply both curves pass through the origin.'
  return zh?`二极管和电阻流过同一电流 ${readCurrent(current)}。电阻分去 ${fmt(vr)} V，二极管分到 ${fmt(vd)} V。`:
    `Both components carry ${readCurrent(current)}. The resistor drops ${fmt(vr)} V and the diode drops ${fmt(vd)} V.`
}

export const diodeload=lab({
  title:['二极管与负载线','Diode load line'],
  cue:/二极管.{0,28}(?:负载|串联|电阻|工作点|限流|压降|分压|0[.．]7)|(?:串联|限流电阻|负载线|0[.．]7).{0,20}二极管|\bdiode.{0,30}(?:load[ -]?line|series|resistor|operating point|voltage drop)|(?:load[ -]?line|series resistor).{0,20}diode/i,
  why:['二极管总分到 0.7 V 吗？','Is the diode drop always 0.7 V?'],
  controls:[ctl('supply','电源终值','Final supply',0,8,1,.1,'V'),
    ctl('r','串联电阻 R','Series R',.2,5,1,.05,'kΩ'),
    ctl('isat','反向饱和电流 Is','Saturation current Is',1,100,1,1,'pA',true)],
  duration:6,primary:'supply',compare:['r',2,1],
  fields:[['vd','二极管电压','Diode voltage','V',3],['current','串联电流','Series current','mA',7],
    ['vr','电阻电压','Resistor drop','V',5],['supply','电源电压','Supply voltage','V',5],
    ['short','纵截距 Vs/R','Intercept Vs/R','mA',5],['thermal','热电压','Thermal voltage','mV',4]],
  inline:['vd','current','vr','supply'],
  data:(p,t)=>{
    const a=diodeLoad(p,t)
    return [a.vd,a.current,a.vr,a.supply,a.supply/a.r,thermal*1000]
  },
  marks:(p,end)=>[stop('start','零电源','Zero',0),
    ...(p.supply!>.5?[stop('half','电源 0.5 V','Supply 0.5 V',end*.5/p.supply!)]:[]),
    ...(p.supply!>1?[stop('one','电源 1 V','Supply 1 V',end/p.supply!)]:[]),
    stop('end','终点','End',end)],
  frame:(p,t)=>`Vs = ${fmt(p.supply!*clamp(t/6))} V`,
  forecast:{direct:true,at:'end',label:'二极管电压',en:'Diode voltage',unit:'V',digits:3,
    scale:()=>({min:0,max:.8,step:.01,start:0}),read:(p,t)=>diodeLoad(p,t).vd,explain:note},
  given:(p,zh)=>zh?`Vs = ${p.supply} V，串联 R = ${p.r} kΩ。二极管正接，Is = ${p.isat} pA，300 K，理想因子 1。`:
    `Vs = ${p.supply} V with ${p.r} kΩ in series. Forward diode, Is = ${p.isat} pA, 300 K, ideality 1.`,
  hint:['上下拖电源，横拖电阻箭头。沿曲线上下拖交点，回看电源从零升起的过程。','Drag the source vertically or the resistor arrow sideways. Drag the intersection up or down to replay the sweep.'],
  caption:['蓝线表示串联电阻的约束，橙线是二极管特性。横轴只画 0 至 0.8 V。','Blue shows the load line and orange the diode curve. The VD axis shows 0 to 0.8 V.'],
  assume:['恒温 300 K，肖克利方程，理想因子 1。电源从零缓慢升到设定值。只看正向稳态，忽略串联寄生电阻、击穿和自热。','Shockley model at 300 K with ideality 1. Quasi-static sweep from zero. Forward operation only. Ignore parasitic series resistance, breakdown and self-heating.'],
  math:[tex`I_D=I_S(e^{V_D/V_T}-1),\quad V_T=k_BT/q`,tex`I_D=(V_s-V_D)/R`],
  note,feedback:note,
  still:p=>p.supply===0?'At zero supply the load line meets the diode at the origin. Increase supply to sweep.':undefined,
  source:'USC Introduction to Electrical Engineering ch. 2, diode and series resistor · Anoka-Ramsey ENGR 2219 Load Line Analysis of a Diode',
})
