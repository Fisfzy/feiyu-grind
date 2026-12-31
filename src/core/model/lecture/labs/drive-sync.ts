import {rad} from './drive-angles.js'
import {ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'

// 三相峰值磁链 ψs=0.4 Wb，ψf=0.25 k Wb，Ls=15 mH。取电动机滞后为正。
// 先约去常数，避免在负载恰等于峰值时因单位换算误判越界。
export const syncPeak=(p:Params)=>p.pairs!*p.excite!/10
export const syncCycle=.02
export function syncAt(p:Params,t:number){
  const pairs=p.pairs!,field=360*(t/syncCycle)/pairs,peak=syncPeak(p)
  const demand=p.load!,margin=peak-demand,speed=3000/pairs
  const poleFlux=.25*p.excite!/100
  if(margin<0)return {status:'lost',field,speed,peak,margin,poleFlux} as const
  const delta=Math.asin(demand/peak)/rad,gap=delta/pairs,rotor=field-gap
  return {status:margin===0?'limit':'locked',field,speed,peak,margin,delta,gap,rotor,poleFlux} as const
}

function explain(p:Params,t:number,zh:boolean){
  const a=syncAt(p,t),n=fmt(a.speed),angle=fmt(a.field,2),peak=fmt(a.peak)
  if(a.status==='lost')return zh?`负载超过峰值 ${peak} N·m，没有同步平衡点。蓝色磁链轴仍转过 ${angle}°，失步后的转子位置不能从稳态式推出。`:
    `Demand exceeds the ${peak} N·m peak. The blue flux axis still travels ${angle}°. No locked solution exists, so the steady equation cannot locate the rotor.`
  if(a.status==='limit')return zh?`负载恰好顶到峰值。电角 90° 对应机械角 ${fmt(a.gap)}°，再增大滞后，转矩反而变小。这里没有稳定余量。`:
    `Load equals the peak. An electrical lag of 90° means ${fmt(a.gap)}° mechanically. Further lag reduces torque. There is no stability margin.`
  return zh?`两轴同为 ${n} r/min，这段时间都转过 ${angle}°。转子落后 ${fmt(a.delta,2)}° 电角，除以 ${p.pairs} 对极，机械夹角为 ${fmt(a.gap,2)}°。`:
    `Both axes run at ${n} r/min and travel ${angle}°. Divide the ${fmt(a.delta,2)}° electrical lag by ${p.pairs} pole pair${p.pairs===1?'':'s'} for a ${fmt(a.gap,2)}° mechanical gap.`
}

export const syncrotor=lab({
  title:['同步电机的励磁与负载角','Synchronous motor excitation and load angle'],
  cue:/^(?:(?:三相)?(?:永磁)?同步(?:电(?:动)?)?机(?:原理|怎么转|为什么同步|工作原理)?|(?:permanent.magnet )?synchronous motors?|永磁同步|PMSM(?:\s*工作原理)?)$|同步(?:电(?:动)?)?机.{0,16}(?:功角|励磁|负载|为什么不会变慢|转矩角|失步|带载|极对|同步速|为什么叫同步)|永磁同步(?:电动机|电机|机).{0,15}(?:稳态|负载|转速|转矩)|(?:功角|负载角|失步).{0,10}同步(?:电(?:动)?)?机|(?:synchronous motor|PMSM).{0,24}(?:load angle|under load|excitation|pull.out|torque angle|steady state|loss of synchronism)|(?:power|load|torque) angle.{0,14}synchronous motor/i,
  why:['同步机加了负载，转子落后就会越转越慢吗？','Does a lagging synchronous rotor keep slowing down?'],
  controls:[{...ctl('load','轴上负载','Shaft load',0,32,10,.5,'N·m'),crossing:syncPeak},
    {...ctl('excite','励磁磁链百分比','Rotor flux level',40,150,100,2,'%'),crossing:p=>10*p.load!/p.pairs!},
    ctl('pairs','极对数 p','Pole pairs',1,4,2,1,'',true)],
  duration:syncCycle,speed:.003,compare:['load',10,15],
  fields:[['travel','合成磁链轴转过的机械角','Flux-axis travel, mechanical','°',5],
    ['rpm','同步运行的轴速','Locked shaft speed','r/min',5],['delta','电负载角','Electrical load angle','°',5],
    ['gap','两轴机械夹角','Mechanical gap','°',5],['peak','峰值转矩','Peak torque','N·m',5],
    ['reserve','峰值减负载','Peak minus load','N·m',5],['rotor','转子机械位置','Rotor position','°',5],
    ['electric','合成磁链转过的电角','Electrical flux travel','°',5],['magnet','转子励磁磁链','Rotor field linkage','Wb',5],
    ['status','同步解','Lock condition']],
  inline:['travel','rpm','delta','gap','peak','status'],
  data:(p,t,zh)=>{
    const a=syncAt(p,t),lost=zh?'无同步解':'No lock'
    const state=a.status==='lost'?lost:a.status==='limit'?(zh?'临界':'At limit'):(zh?'稳定支':'Stable branch')
    const lock=a.status==='lost'?undefined:a
    return [a.field,lock?.speed??lost,lock?.delta??lost,lock?.gap??lost,a.peak,a.margin,
      lock?.rotor??lost,a.field*p.pairs!,a.poleFlux,state]
  },
  frame:(_,t)=>fmt(t*1000,3)+' ms',
  marks:(_,end)=>[stop('start','蓝轴向右','Blue axis at right',0),stop('quarter','四分之一电周期','Quarter cycle',end/4),
    stop('half','半个电周期','Half cycle',end/2),stop('cycle','一个电周期','Electrical cycle',end)],
  hint:['上下拖橙点加负载，再横拖金点改变励磁。沿下方角度尺拖蓝点，比较两根轴各自走过的角。','Raise the orange point for load. Slide gold for excitation. Scrub the blue angle mark to compare how far the axes travel.'],
  given:(p,zh)=>zh?`三相 50 Hz，${p.pairs} 对极。负载 ${fmt(p.load!)} N·m，励磁 ${fmt(p.excite!)}%。蓝色合成磁链轴从右侧出发，逆时针转。`:
    `Three phases at 50 Hz, ${p.pairs} pole pair${p.pairs===1?'':'s'}. Load ${fmt(p.load!)} N·m, rotor flux ${fmt(p.excite!)}%. The blue flux axis starts at right and turns counterclockwise.`,
  note:explain,feedback:explain,
  assume:['三相隐极同步电动机，固定供电电压与频率，忽略电阻、磁饱和和损耗。峰值磁链 ψₛ = 0.4 Wb，ψf 的 100% 为 0.25 Wb，Ls = 15 mH。励磁可调，永磁机取定值。只比各组同步稳态，取上升支，峰顶单列。不模拟起动或失步过程。','Round rotor at fixed voltage and frequency. No resistance, saturation or loss. Peak flux linkages, ψs = 0.4 Wb, 100% ψf = 0.25 Wb, Ls = 15 mH. Hold excitation fixed for a permanent magnet. Compare synchronous operating points on the rising branch and the peak. No startup or loss-of-lock transient.'],
  caption:['蓝三角跟随合成磁链，橙点跟随一个转子 N 极。金弧是机械夹角。曲线横轴用电角，虚线为不稳定支。','Blue tracks the resultant flux axis. Orange tracks one rotor N pole. Gold spans the mechanical gap. The torque curve uses electrical angle, dashed on its unstable branch.'],
  math:[tex`n_s=\frac{60f}{p},\qquad \delta_e=p\,\delta_m`,
    tex`T_e=T_{\max}\sin\delta_e,\qquad T_{\max}=\frac{3p\,\psi_s\psi_f}{2L_s}`],
  forecast:{at:'cycle',direct:true,label:'蓝轴转过的机械角',en:'Mechanical travel of the blue axis',unit:'°',
    scale:()=>({min:0,max:360,start:0,step:1}),read:(p,t)=>syncAt(p,t).field,explain},
  source:'MIT 6.685 Electric Machines, notes 4 sec. 6.1, round rotor power angle. Positive motor lag and peak phase quantities.',
})
