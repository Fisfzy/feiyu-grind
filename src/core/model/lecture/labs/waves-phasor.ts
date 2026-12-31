import {niceTop} from '../physics/controls.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 以电流正峰为 t=0。坐标 y 朝上，相量用峰值，使纵坐标与同一时刻的电压共用单位。
const root=Math.SQRT2
export function phasor(p:Params,t:number){
  const ir=p.amps!,r=p.r!,xl=p.xl!,xc=p.xc!,f=p.hertz!,w=2*Math.PI*f
  const ur=ir*r,ul=ir*xl,uc=ir*xc,net=ir*(xl-xc),rms=Math.hypot(ur,net)
  const phase=Math.atan2(net,ur),degrees=phase*180/Math.PI,peak=root*rms
  const theta=w*t
  // 四分之一周的理论零点只消除三角函数尾差，仍保留邻近时刻的正负。
  const sc=(v:number)=>Math.abs(v)<8*Number.EPSILON?0:v
  const c=sc(Math.cos(theta)),s=sc(Math.sin(theta))
  const current=root*ir*c,vr=root*ur*c,vl=-root*ul*s,vc=root*uc*s
  const source=peak*sc(Math.cos(theta+phase))
  const rx=-root*ur*s,lx=-root*ul*c,cx=root*uc*c,sx=-peak*sc(Math.sin(theta+phase))
  return {f,w,theta,ir,ur,ul,uc,rms,peak,phase,degrees,current,vr,vl,vc,source,rx,lx,cx,sx,
    period:1/f,voltagePeak:phase>0?(2*Math.PI-phase)/w:Math.abs(phase)/w,
    radius:root*Math.max(Math.hypot(ur,ul),rms,uc),
    induct:1000*xl/w,cap:xc?1e6/(w*xc):null}
}

export function meterTop(p:Params){
  return niceTop(p.amps!*(p.r!+p.xl!+p.xc!))
}

function explanation(p:Params,t:number,zh:boolean){
  const a=phasor(p,t),v=fmt(a.ir*(p.xl!-p.xc!)),u=fmt(a.rms)
  if(!p.xl&&!p.xc)return zh?'只接电阻，电源电压与电流同相。':'Only R remains. Voltage and current are in phase.'
  if(p.xl===p.xc)return zh?'电感和电容的分压大小相同、方向相反，每一刻都抵消。电源电压与电流同相。':
    'The L and C voltages cancel at every instant. Source voltage and current are in phase.'
  return zh?`电感与电容的分压相反，相减得 ${v} V。它与电阻分压垂直，合成后电源有效值是 ${u} V。`:
    `L and C oppose each other, leaving ${v} V in quadrature with the resistor. The source reads ${u} V RMS.`
}

function compareNow(p:Params,t:number,zh:boolean){
  const a=phasor(p,t)
  if(!p.probe){
    if(!a.phase)return explanation(p,t,zh)
    const dt=fmt(1000*Math.abs(a.phase)/a.w,4)+' ms'
    return zh?`蓝线的正峰比电流虚线${a.phase>0?'早':'晚'} ${dt}。电压看左轴，电流看右轴。`:
      `The blue crest is ${dt} ${a.phase>0?'before':'after'} the current crest. Read volts on the left, amps on the right.`
  }
  const plus=(u:number)=>(u<0?' − ':' + ')+fmt(Math.abs(u),2)
  const sum=fmt(a.vr,2)+plus(a.vl)+plus(a.vc)+' ≈ '+fmt(a.source,2)+' V'
  return zh?'同一时刻，带符号相加。'+sum:'Add the signed voltages at this instant. '+sum
}

export const acphasor=lab({
  title:['交流串联相量与有效值','Series AC phasors and RMS voltage'],
  cue:/交流(?:电路|电压)?(?:串联|电)?(?:相量|有效值)|(?:串联|RLC|正弦).{0,8}(?:相量|有效值|电压表读数)|相量(?:图|合成|叠加|与波形|与瞬时值)|(?:峰值|瞬时值).{0,6}有效值|有效值.{0,6}(?:峰值|瞬时值)|(?:交流|正弦).{0,5}峰值|\bphasors?\b|(?:series|AC|sinusoidal).{0,12}RMS|RMS (?:value|voltage|current)|peak.{0,8}RMS|RMS.{0,8}peak/i,
  why:['三个串联元件的电压表读数能直接相加吗？','Can we add the three AC voltmeter readings?'],
  controls:[{...ctl('xc','容抗 XC','Capacitive reactance',0,100,20,1,'Ω'),crossing:p=>p.xl!},
    {...ctl('xl','感抗 XL','Inductive reactance',0,100,60,1,'Ω'),crossing:p=>p.xc!},
    ctl('r','电阻 R','Resistance',1,100,30,1,'Ω'),ctl('amps','电流有效值','RMS current',.1,5,1,.1,'A'),
    ctl('hertz','题设频率','Given frequency',25,100,50,1,'Hz'),
    pick('probe','对照波形','Compare with',[['电流','Current'],['电阻分压','Across R'],['电感分压','Across L'],['电容分压','Across C']])],
  duration:p=>1/p.hertz!,sharedEnd:true,speed:.004,compare:p=>({...p,xc:p.xc===p.xl?(p.xl!>50?20:80):p.xl!}),
  fields:[['rms','电源有效值','Source RMS','V',5],['peak','电源峰值','Source peak','V',5],
    ['v','电源瞬时值','Source now','V',5],['i','电流瞬时值','Current now','A',5],
    ['vr','电阻分压','Across R','V',5],['vl','电感分压','Across L','V',5],['vc','电容分压','Across C','V',5],
    ['phase','电源电压超前电流','Source voltage lead','°',4],['induct','对应电感','Inductance','mH',5],['cap','对应电容','Capacitance','µF',5]],
  inline:['peak','v','i','vr','vl','vc','phase','rms'],
  data:(p,t)=>{
    const a=phasor(p,t)
    return [a.rms,a.peak,a.source,a.current,a.vr,a.vl,a.vc,a.degrees,a.induct,a.cap??'—']
  },
  marks:(p,end)=>[stop('start','电流正峰','Current crest',0),stop('quarter','¼ 周期','¼ cycle',end/4),
    stop('half','½ 周期','½ cycle',end/2),stop('peak','电压正峰','Voltage crest',phasor(p,0).voltagePeak),
    stop('cycle','1 周期','One cycle',end)].sort((a,b)=>a.t-b.t),
  frame:(_,t)=>fmt(1000*t,4)+' ms',
  hint:['拖时间点看箭头的竖直投影。点表中 I、R、L、C 选一条波形，与电源对照。','Scrub time to watch vertical projections. Tap I, R, L or C to compare its wave with the source.'],
  given:(p,zh)=>{
    const a=phasor(p,0)
    return (zh?'串联 · 有效值':'Series · RMS')+` · ${fmt(a.f)} Hz · I ${fmt(a.ir)} A · R ${fmt(a.ur)} V · L ${fmt(a.ul)} V · C ${fmt(a.uc)} V`
  },
  note:explanation,feedback:compareNow,
  assume:['单相正弦稳态，理想串联 RLC。电抗为零表示该元件被短接。电流有效值给定，调电抗时相应改变电源幅值。电抗均是题设频率下的数值，改频率但保持电抗时，等效 L、C 随之调整。时间从电流正峰开始。','Ideal single-phase series RLC in sinusoidal steady state. Zero reactance means a bypass. Given RMS current, adjust the source to maintain it. Reactances apply at the stated frequency. Changing frequency at fixed reactances changes L and C. Time starts at the current crest.'],
  caption:['箭头长取峰值，竖直投影读瞬时值。选 I 时读右轴。φ 为电源电压超前电流的角度。','Arrows show peaks. Vertical projections give instantaneous values. When I is selected, use the right scale. φ is the voltage lead.'],
  math:[tex`U=I\sqrt{R^2+(X_L-X_C)^2}`,tex`u=u_R+u_L+u_C=\sqrt{2}U\cos(\omega t+\varphi)`,tex`\tan\varphi=(X_L-X_C)/R`],
  forecast:{at:'cycle',direct:true,label:'电源电压有效值',en:'Source RMS voltage',unit:'V',
    scale:p=>({min:0,max:meterTop(p),step:10**(Math.floor(Math.log10(meterTop(p)))-2),start:0}),read:p=>phasor(p,0).rms,explain:explanation},
  source:'OpenStax University Physics 2, 15.2–15.3 · Simple AC Circuits and RLC Series Circuits with AC',
})
