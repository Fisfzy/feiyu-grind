import {solve} from '../circuit.js'
import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {electrostatic} from './electric-field.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
const volts=domain(ctl('volts','电压','Voltage',0,20,10,.5,'V'),0,1e6,'nonnegative voltage in the indicated orientation')
const resistor=(k:string,initial:number,hi:number)=>domain(ctl(k,'电阻 '+k,'Resistance '+k,1,hi,initial,initial>=1000?50:1,'Ω'),.001,1e10,'positive finite resistance, no ideal short')
const cap=(value:number)=>domain(ctl('cap','电容','Capacitance',10,2*value,value,10,'µF'),.0001,1e9,'positive capacitance in microfarads')
export const scaled=(v:number)=>!v?'0':Number(v.toPrecision(5)).toString()
export const realValue=(x:number)=>x!==0&&Math.abs(x)<1e-8?scaled(x):x

export const rcTime=(p:Params)=>p.r!*p.cap!*1e-6
export function capacitor(p:Params,t:number){
  const tau=rcTime(p),release=p.mode===1,u=p.volts!,fraction=release?Math.exp(-t/tau):-Math.expm1(-t/tau)
  const voltage=u*fraction,source=release?0:u,charge=p.cap!*voltage
  const current=(release?-1:1)*u/p.r!*Math.exp(-t/tau)
  return {tau,release,u,source,voltage,fraction,current,charge,energy:charge*voltage*5e-7}
}
export const resonant=(p:Params)=>1/(2*Math.PI*Math.sqrt(p.induct!*1e-3*p.cap!*1e-6))
export function alternating(p:Params,t:number){
  const f=p.hertz!,f0=resonant(p),w=2*Math.PI*f,Xl=w*p.induct!*1e-3,Xc=1/(w*p.cap!*1e-6)
  const react=Math.abs(f-f0)<=4*Number.EPSILON*f0?0:Xl-Xc,Z=Math.hypot(p.r!,react),phase=Math.atan2(react,p.r!)
  const theta=w*t,source=p.volts!*Math.cos(theta),peak=p.volts!/Z
  const current=peak*Math.cos(theta-phase),vr=current*p.r!,vl=-peak*Xl*Math.sin(theta-phase),vc=peak*Xc*Math.sin(theta-phase)
  const atPeak=(phase<0?phase+2*Math.PI:phase)/w
  return {f,f0,w,Xl,Xc,Z,phase,theta,source,peak,current,vr,vl,vc,atPeak,power:peak**2*p.r!/2}
}
const acNote=(p:Params,t:number,zh:boolean)=>{
  const a=alternating(p,t)
  if(!p.volts)return zh?'电源幅值为 0，两条信号都为 0，没有可读的峰差。':'Zero drive gives no measurable time shift.'
  if(!a.phase)return zh?'感抗和容抗相等。电源电压与电流同相，电流幅值达到最大。':'The reactances cancel. Voltage and current are in phase. Current amplitude is maximal.'
  return a.phase>0?(zh?'感抗较大，电流的峰落在电压的峰之后。':'Inductive reactance dominates. Current lags voltage.'):
    (zh?'容抗较大，电流的峰早于对应的电压峰。':'Capacitive reactance dominates. Current leads voltage.')
}
// P03. 和旧 circuit 用同一个理想电路求解器。时钟只换电流表接入处，回路已经稳态。
export function ammeter(p:Params,t:number){
  const parallel=!!p.parallel,out=p.open?[p.open]:[]
  const {lamps,total}=solve([p.r1!,p.r2!],{volts:p.volts!,wiring:parallel?'parallel':'series',out,closed:true})
  const one=lamps[0]!.amps,two=lamps[1]!.amps
  const where=Math.min(3,Math.floor(t+1e-10)),current=[total,one,two,total][where]!
  return {parallel,total,one,two,where,current,power:p.volts!*total,first:p.r1!*one**2,second:p.r2!*two**2}
}
export const location=(k:number,zh:boolean)=>(zh?['出发','经过 R₁','经过 R₂','返回']:['Outgoing','Through R₁','Through R₂','Return'])[k]!
export const ampRange=(p:Params)=>p.volts?10**Math.ceil(Math.log10(1.2*(p.parallel?p.volts/p.r1!+p.volts/p.r2!:p.volts/Math.max(p.r1!,p.r2!)))):1
const branchNote=(p:Params,t:number,zh:boolean)=>{
  const a=ammeter(p,t)
  if(!a.total)return zh?'这时没有电流。检查电源电压和回路是否接通。':'There is no current. Check the source and whether there is a complete loop.'
  return a.parallel?(zh?'结点不积累电荷。分开前的电流等于两条支路之和，汇合后又相同。':'No charge builds up at a node. Branch currents sum to the current before the split and after the join.'):
    zh?'稳态串联电路各处的电流相等。电阻把电能转为热，电荷仍流回电源。':'Current is the same around a steady series loop. Resistors turn electrical energy into heat. Charge returns to the source.'
}
export const models:Collection={
  rcflow:lab({
    inline:['v','i','q','tau'],
    title:['RC 电路充放电','RC charging and discharging'],
    cue:/RC\s*(?:电路|回路|时间常数|充放?电|放电)|电容(?:器)?(?:的)?充(?:放)?电|电容(?:器)?放电|\bRC\s*(?:circuit|charging|discharging|time constant)|capacitor (?:dis)?charging/i,
    why:['电容两端的电压越来越高，通过电阻的电流也会越来越大吗？','As the capacitor voltage rises, must the resistor current rise as well?'],
    controls:[{...volts,label:'电源或初始电压',en:'Source or initial voltage'},resistor('r',1000,5000),cap(1000),
      pick('mode','开关','Switch',[['充电','Charge'],['放电','Discharge']])],
    duration:p=>6*rcTime(p),sharedEnd:true,compare:['mode',1,0],
    fields:[['v','电容电压','Capacitor voltage','V',6],['i','流入上板的电流','Current into top plate','mA',6],
      ['q','上板电荷','Top plate charge','µC',6],['tau','时间常数','Time constant','s',7],['energy','储能','Stored energy','J',7]],
    data:(p,t)=>{const a=capacitor(p,t);return [a.voltage,1000*a.current,a.charge,a.tau,a.energy].map(realValue)},
    marks:p=>[stop('switch','合闸','Switch',0),stop('half','变化一半','Half change',Math.LN2*rcTime(p)),stop('tau','1 个时间常数','One time constant',rcTime(p)),stop('late','6 个时间常数','Six time constants',6*rcTime(p))],
    frame:(_,t)=>scaled(t)+' s',
    hint:['切换充电和放电，沿曲线拖时间。注意电流的正负。','Switch charge and discharge. Scrub time and check the current sign.'],
    note:(_p,_t,zh)=>zh?'电阻两端电压决定电流。过 6 个时间常数也只剩起始电流的约 0.25%，还没有严格等于 0。':'The resistor voltage sets current. After six time constants about 0.25% of the starting current remains, not exactly zero.',
    assume:['理想串联 RC。充电从 0 接直流电源，放电从指定电压经 R 闭合。电容输入 µF，电流以流入上板为正，忽略漏电与导线电阻。','Ideal series RC. Charge from zero with DC or discharge from the set voltage through R. Capacitance in µF. Positive current enters the top plate. No leakage.'],
    caption:['极板着色随电荷变。实线是电压和电荷占满值的比例，虚线是电流除以起始大小，单图按 τ 读，对比不同 τ 时共用秒刻度。','Plate shading follows charge. Solid curve shows voltage and charge relative to full values. Dashed current is relative to its initial magnitude. Time in τ. Unequal time constants share a seconds scale.'],
    math:[tex`\tau=RC,\quad U_C=U_s+(U_0-U_s)e^{-t/\tau}`,tex`Q=CU_C,\quad I=(U_s-U_C)/R`],
    source:'OpenStax University Physics 2, 10.5 · RC Circuits',
  }),
  rlcprobe:lab({
    inline:['v','i','phase','peak','resonant'],
    title:['串联 RLC 谐振与相位','Series RLC resonance and phase'],
    cue:/\bRLC|RLC\s*(?:电路|谐振|串联)|串联谐振|电路谐振|交流电路相位|感抗与容抗|series resonance|series resonant circuit/i,
    why:['电源电压到达峰值的那一刻，电流也一定到达峰值吗？','Must current peak at the same instant as the source voltage?'],
    controls:[{...volts,label:'电压峰值',en:'Peak voltage'},resistor('r',10,40),
      domain(ctl('induct','电感','Inductance',10,250,100,5,'mH'),.0001,1e7,'positive inductance in millihenries'),cap(100),
      domain(ctl('hertz','驱动频率','Drive frequency',10,200,100,1,'Hz'),.000001,1e10,'positive AC frequency in cycles per second')],
    duration:p=>2/p.hertz!,sharedEnd:true,primary:'hertz',compare:p=>({...p,hertz:p.hertz===resonant(p)?resonant(p)*2:resonant(p)}),
    fields:[['i','电流','Current','A',6],['v','电源电压','Source voltage','V',6],['phase','电压超前电流','Voltage lead','°',5],
      ['peak','电流峰值','Peak current','A',6],['resonant','谐振频率','Resonant frequency','Hz',6],['time','物理时间','Elapsed','s',8]],
    data:(p,t)=>{const a=alternating(p,t);return [a.current,a.source,a.phase*180/Math.PI,a.peak,a.f0,t].map(realValue)},
    marks:(p,end)=>{const a=alternating(p,0);return [stop('voltage','电压峰值','Voltage peak',0),
      stop('current','电流峰值','Current peak',a.atPeak),stop('cycle','1 周期','One cycle',end/2),stop('end','2 周期','Two cycles',end)]},
    frame:(_,t)=>scaled(t*1000)+' ms',
    hint:['沿图拖点，或接到谐振频率。比较两条曲线的峰和电流的幅值。','Scrub the traces or tune to resonance. Compare peak timing and current amplitude.'],
    note:acNote,feedback:acNote,
    assume:['串联 RLC 正弦稳态，理想电源，R、L、C 均为正。不算合闸瞬间。电压取峰值，电压相位减电流相位为正表示电流滞后。','Steady sinusoidal series RLC. Positive R, L and C. No switching transient. Peak voltage. Positive phase means current lags the voltage.'],
    caption:['旋转箭头只看相位。电压除以电源峰值，电流除以谐振电流峰值。单图播放 2 个周期。对比共用时间窗，Δt 表示窗内用时。','Rotating arrows show phase only. Voltage relative to peak drive, current relative to peak at resonance. Two cycles per single run. Comparisons share a time window. Δt is time from its start.'],
    math:[tex`X=\omega L-\tfrac1{\omega C},\quad Z=\sqrt{R^2+X^2}`,tex`i=\tfrac{U_m}{Z}\cos(\omega t-\phi),\quad\tan\phi=X/R`,tex`f_0=\tfrac1{2\pi\sqrt{LC}}`],
    source:'OpenStax University Physics 2, 15.3 and 15.5 · AC and resonance',
  }),
  currentprobe:lab({
    inline:['meter','total','first','second'],
    title:['串并联与电流分配','Series and parallel currents'],
    cue:/串并联|并联电路|^(?:series|parallel) circuits?$|串联电路|电流分配|电路分流|基尔霍夫电流|series and parallel current|kirchhoff.{0,3} current law|parallel circuit currents/i,
    why:['两只电阻接在回路里，经过第一只以后，回到电源的电流会减少吗？','After current passes through two resistors, will less return to the source?'],
    controls:[{...volts,initial:12},resistor('r1',4,20),resistor('r2',8,20),
      pick('parallel','接法','Wiring',[['串联','Series'],['并联','Parallel']]),
      pick('open','断开位置','Open at',[['都接通','Closed'],['断 R₁','Open R₁'],['断 R₂','Open R₂']])],
    duration:3,compare:['parallel',1,0],
    fields:[['meter','电流表读数','Ammeter','A',6],['total','电源电流','Supply','A',6],['first','经过 R₁','Through R₁','A',6],['second','经过 R₂','Through R₂','A',6],['power','电源输出功率','Source power','W',6]],
    data:(p,t)=>{const a=ammeter(p,t);return [a.current,a.total,a.one,a.two,a.power].map(realValue)},
    marks:()=>['send','one','two','return'].map((k,i)=>stop(k,location(i,true),location(i,false),i)),
    frame:(p,t,zh)=>location(ammeter(p,t).where,zh),
    forecast:{direct:true,at:'return',label:'回到电源的电流',en:'Return current',unit:'A',
      scale:p=>({min:0,max:ampRange(p),start:0,step:ampRange(p)/200}),read:p=>ammeter(p,3).total,explain:branchNote},
    given:(p,zh)=>`${p.volts} V · R₁ ${p.r1} Ω · R₂ ${p.r2} Ω · `+(p.parallel?zh?'并联':'Parallel':zh?'串联':'Series')+
      (p.open?(zh?' · 断开 R':' · open R')+p.open:''),
    hint:['点空心测点换表的位置。点电阻断开或接回，切换串并联。','Tap a test point to move the meter. Tap a resistor to open or reconnect it. Switch wiring.'],
    note:branchNote,feedback:branchNote,
    assume:['两只定值电阻，理想直流电源和电流表。沿用白板电路的稳态解。进度是表的位置，电阻处可断开一路。','Two fixed resistors. Ideal DC source and zero-resistance ammeter. Same steady-state solver as the circuit board. Clock selects meter position. One open at most.'],
    math:[tex`I_{\rm series}=U/(R_1+R_2)`,tex`I_{\rm parallel}=I_1+I_2,\quad I_j=U/R_j`],
    source:'OpenStax University Physics 2, 10.2–10.3 · Resistors and junctions',
  }),
  ...electrostatic,
}
