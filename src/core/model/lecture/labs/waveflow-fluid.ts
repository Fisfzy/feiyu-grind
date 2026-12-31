import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real} from './rigid-body.js'
import {draws} from './statistics.js'

// A(x) 在中间半段从 A₁ 线性变到 A₂。逆累计体积确定质点走到哪，匀速拖进度不会匀速过喉口。
export function passage(p:Params){
  const a=p.inlet!,b=p.outlet!,v=p.speed!,len=p.length!,Q=a*v,T=len*(a+b)/(2*Q)
  const alpha=len*a/(4*Q),beta=T-len*b/(4*Q)
  const area=(f:number)=>f<=.25?a:f>=.75?b:a*(1.5-2*f)+b*(2*f-.5)
  const time=(f:number)=>f<=.25?len*a*f/Q:f>=.75?T-len*b*(1-f)/Q:alpha+len*(f-.25)*(a+area(f))/(2*Q)
  const x=(t:number)=>{
    if(t<=alpha)return t*v/len
    if(t>=beta)return 1-(T-t)*Q/(b*len)
    const q=(t-alpha)*Q/len
    return .25+2*q/(a+Math.sqrt(Math.max(0,a*a+4*(b-a)*q)))
  }
  const at=(f:number)=>{
    // 用面积比的平方差求动压变化。与入口静压仅差舍入尾数时，出口按零压处理。
    const A=area(f),u=Q/A,loss=p.density!*v*v*(a-A)*(a+A)/(2000*A*A)
    const residual=p.pressure!-loss,pressure=Math.abs(residual)<=8*Number.EPSILON*p.pressure!?0:residual
    return {A,u,pressure,x:f*len}
  }
  return {a,b,v,len,Q,T,alpha,beta,time,x,area,at,ok:at(1).pressure>0}
}
const pipeNote=(p:Params,_t:number,zh:boolean)=>{
  const a=passage(p)
  if(!a.ok)return zh?'算出的出口绝对压强不大于 0。这组条件下整管稳态液流的假设不成立，不能照着这条曲线预测。':
    'Predicted absolute outlet pressure is nonpositive. These inputs cannot sustain a steady filled liquid pipe in this model.'
  if(a.a===a.b)return zh?'截面积和高度都没变，理想流动的速率和静压保持不变。':'Same area and height give constant speed and pressure in ideal flow.'
  return zh?'同一秒通过两段的体积相等。窄处的流速大，在同一高度，静压就低。':
    'Equal volumes pass each section in equal time. Faster flow in the narrower part goes with lower static pressure at equal height.'
}
// 固定样本。三维独立高斯分量，理想弹性壁逐轴折返，轨迹和碰壁总数直接从经过的箱宽求。
export function molecules(p:Params,t:number){
  const R=8.31446261815324,M=p.molar!/1000,T=p.temp!,L=Math.cbrt(p.volume!/1000),sigma=Math.sqrt(R*T/M)
  const rms=Math.sqrt(3)*sigma,n=p.number!,rand=draws(p.seed!),end=6*L/rms
  let v2=0,impulse=0
  const sample=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())*sigma
  const wall=(u:number)=>{
    const z=rand()+u*t/L,i=Math.floor(z)
    impulse+=2*Math.abs(u)*Math.abs(i)
    return i%2?1-(z-i):z-i
  }
  const dots=Array.from({length:n},(_,i)=>{
    const vx=sample(),vy=sample(),vz=sample(),v=Math.hypot(vx,vy,vz)
    v2+=v*v
    return {i,x:wall(vx),y:wall(vy),z:wall(vz),v}
  })
  const pressure=p.moles!*R*T/p.volume!,estimated=p.moles!*M*v2/(3*n*p.volume!)
  const wallP=t>0?impulse*p.moles!*M/(n*t*6*L*L*1000):null
  const density=(v:number)=>Math.sqrt(2/Math.PI)*(v/sigma)**2*Math.exp(-.5*(v/sigma)**2)/sigma
  return {L,sigma,rms,n,end,dots,pressure,estimated,wallP,density,sampleRms:Math.sqrt(v2/n),mode:Math.SQRT2*sigma}
}
const transit=(p:Params)=>6*Math.cbrt(p.volume!/1000)/Math.sqrt(3*8.31446261815324*p.temp!*1000/p.molar!)
export const fluids:Collection={
  bernoulli:lab({
    title:['伯努利方程与连续性方程','Bernoulli equation and continuity'],
    cue:/伯努利(?:方程|定律|原理|效应)|流体连续性|流速与压强|管道变窄|文丘里|伯努利(?:方程)?(?:和|与|、)连续性|bernoulli.{0,3} (?:equation|principle)|venturi effect|continuity equation for flow/i,
    why:['等高的水管越走越窄。水流快了，管壁上的静压也会更大吗？','A level pipe narrows. As water speeds up, does static pressure on the wall also rise?'],
    controls:[positive('inlet','入口面积','Inlet area',10,.5,'cm²'),positive('outlet','出口面积','Outlet area',5,.5,'cm²'),
      positive('speed','入口速率','Inlet speed',2,.1,'m/s'),positive('pressure','入口绝对压强','Inlet absolute pressure',120,5,'kPa'),
      positive('density','流体密度','Fluid density',1000,50,'kg/m³'),positive('length','管长','Length',2,.1,'m')],
    inline:['speed','static','flow','area','sum'],duration:p=>passage(p).T,primary:'outlet',
    constraints:(p,zh)=>passage(p).ok?[]:[zh?'这组流速和出口面积要求绝对压强不大于 0。整管充满液体、流速稳定的假设不再成立。':'The supplied speed, pressure and outlet area require nonpositive absolute pressure. A steady full liquid column is impossible. Keep the numbers and explain the limit on the board.'],
    compare:p=>{
      if(p.outlet!==p.inlet)return {...p,outlet:p.inlet!}
      if(p.inlet!<=5e6)return {...p,outlet:p.inlet!*2}
      return {...p,inlet:p.inlet!/2}
    },
    fields:[['speed','探针流速','Local speed'],['static','绝对静压','Absolute static pressure'],['flow','体积流量','Flow rate'],['area','截面积','Area','cm²'],['sum','静压加动压','Total pressure']],
    data:(p,t,zh)=>{const a=passage(p),b=a.at(a.x(t)),no=zh?'稳态失效':'Invalid flow'
      return a.ok?[real(b.u)+' m/s',real(b.pressure)+' kPa',real(.1*a.Q)+' L/s',real(b.A),real(b.pressure+p.density!*b.u*b.u/2000)+' kPa']:[no,no,no,real(b.A),no]},
    marks:p=>{const a=passage(p);return [stop('start','入口','Inlet',0),stop('narrow','面积开始变','Taper begins',a.alpha),stop('mid','管中间','Middle',a.time(.5)),stop('end','出口','Outlet',a.T)]},
    frame:(p,t,zh)=>passage(p).ok?real(t)+' s':zh?'参数超出稳态范围':'No steady solution',
    hint:['拖出口上边缘改面积，或拖流体标记。对比两端的流速和静压。','Drag the upper lip to resize the outlet or move the fluid marker. Compare both ends.'],
    note:pipeNote,feedback:pipeNote,
    assume:['等高、不可压、稳态、无粘性一维近似，无泵、无损耗，忽略汽化。管道中段截面积线性变化。绝对压强必须为正。','Level steady 1D incompressible flow. No pumps, losses or vaporization. Area varies linearly in the taper. Requires positive absolute pressure.'],
    caption:['宽度按圆管直径，纵横比示意。小点代表等体积间隔的标记。','Width follows diameter. Aspect exaggerated. Dots mark equal volumes.'],
    math:[tex`A_1v_1=A_2v_2=Q`,tex`P_1+\tfrac12\rho v_1^2=P_2+\tfrac12\rho v_2^2`],
    source:'OpenStax University Physics 1, 14.5 and 14.6 · Continuity and Bernoulli equation',
  }),
  kineticbox:lab({
    title:['分子速率分布与气体压强','Molecular speed distribution and pressure'],
    cue:/(?:分子|气体)(?:的)?速率(?:分布|与压强)|速率分布.{0,6}(?:压强|气体|分子)|分子速率分布|麦克斯韦.{0,5}分布|气体分子运动|分子动理论|分子运动论|气体压强的?微观|molecular speed distribution|kinetic theory of gases|maxwell.boltzmann speed/i,
    why:['同一箱气体温度相同，是不是每个分子都以同一种速率撞墙？','At one temperature, do all molecules hit the walls with the same speed?'],
    controls:[positive('temp','绝对温度','Temperature',300,10,'K'),positive('molar','摩尔质量','Molar mass',28,1,'g/mol'),
      positive('moles','物质的量','Amount',1,.1,'mol'),positive('volume','箱体积','Volume',24,1,'L'),
      domain(ctl('number','抽样个数','Sample size',24,320,96,8,'',true),1,5000,'finite display sample, whole number from 1 to 5000'),
      domain(ctl('seed','种子','Seed',1,999,41,1,'',true),0,4294967295,'unsigned 32-bit seed')],
    inline:['pressure','wall','rms','likely'],duration:transit,sharedEnd:true,primary:'temp',compare:p=>({...p,temp:p.temp!<=5e6?p.temp!*2:p.temp!/2}),
    fields:[['rms','方均根速率','RMS speed','m/s'],['likely','最概然速率','Most probable','m/s'],['pressure','理论压强','Ideal pressure','kPa'],['wall','六面累计冲量估压','From wall impulses'],['estimate','样本长时估压','Long-time sample estimate','kPa']],
    data:(p,t,zh)=>{const a=molecules(p,t);return [real(a.rms),real(a.mode),real(a.pressure),a.wallP===null?zh?'尚未计时':'No elapsed time':real(a.wallP)+' kPa',real(a.estimated)]},
    marks:(_,end)=>[stop('start','取样','Sample',0),stop('travel','1 个箱宽用时','One RMS crossing',end/6),stop('end','6 个箱宽用时','Six RMS crossings',end)],
    frame:(_,t)=>real(1000*t)+' ms',
    hint:['点温度或换一个种子。曲线给理论分布，柱子来自同一箱抽样。','Change temperature or seed. Bars use the box sample. The curve shows the theoretical density.'],
    note:['温度定下平均平动动能。慢分子和快分子同时存在。六面撞击估压在短时间内会抖动，样本少时与理论也有偏差。','Temperature fixes the mean translational energy. Fast and slow molecules coexist. Pressure from wall hits fluctuates at short times and differs for finite samples.'],
    assume:['经典稀薄理想气体，三维独立高斯初速度，立方体弹性壁，忽略分子间碰撞。抽样等权代表整箱。','Dilute classical ideal gas. Three independent Gaussian velocity components. Elastic cube walls. No intermolecular collisions. Equal weights represent the gas.'],
    caption:['三维运动投影，分子放大、慢放。最多画前 96 个，直方图和冲量用全样本。','Projected 3D motion, enlarged dots and slow playback. Up to 96 shown. All samples count in bars and impulses.'],
    math:[tex`v_{\rm rms}=\sqrt{3RT/M},\quad P=\frac{nRT}{V}`,tex`f(v)=\sqrt{2/\pi}\frac{v^2}{\sigma^3}e^{-v^2/(2\sigma^2)},\quad\sigma^2=RT/M`],
    source:'OpenStax University Physics 2, 2.2 and 2.4 · Molecular speeds and wall pressure',
  }),
}
