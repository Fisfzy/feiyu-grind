import {wrap} from './drive-angles.js'
import {clarke,phaseNames,type Phases} from './drive-phase.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 正相序。每对依次为上桥臂供电相、下桥臂回流相。第三相两管均关断。
export const pairsOn=[[0,1],[0,2],[1,2],[1,0],[2,0],[2,1]] as const
export const sixTime=(deg:number)=>deg/18000
export const sixCycle=sixTime(360)
export const flatEMF=6

/** u 是从 A+ B− 窗口起点算起的电角行程。lag 正值表示桥换相比反电势滞后。 */
export function phaseEMF(u:number,phase:number,lag:number){
  const q=wrap(u+lag-120*phase)
  return flatEMF*(q<=120?1:q<180?(150-q)/30:q<=300?-1:(q-330)/30)
}

export function sixAt(p:Params,t:number){
  let k=0
  while(k<6&&sixTime(60*(k+1))<=t)k++
  const sector=k%6,[high,low]=pairsOn[sector]!,open=3-high-low
  const raw=18000*t,whole=Math.round(raw),u=t===sixTime(whole)?whole:raw
  const rotor=u-150+p.lag!,field=k*60-30
  const currents:Phases=[0,0,0]
  currents[high]=p.amps!
  currents[low]=-p.amps!
  const emf:Phases=[phaseEMF(u,0,p.lag!),phaseEMF(u,1,p.lag!),phaseEMF(u,2,p.lag!)]
  const {alpha,beta}=clarke(currents)
  const power=(emf[high]-emf[low])*p.amps!,torque=power*p.pairs!/(100*Math.PI)
  return {u,sector,high,low,open,currents,emf,alpha,beta,field,rotor,lead:field-rotor,travel:u/p.pairs!,
    power,torque,magnitude:Math.hypot(alpha,beta),volts:emf[p.probe!]!,amps:currents[p.probe!]!}
}

function explain(p:Params,t:number,zh:boolean){
  const a=sixAt(p,t),name=phaseNames[p.probe!],z=phaseNames[a.open],v=fmt(a.volts,3)
  const path=`${phaseNames[a.high]} → ${phaseNames[a.low]}`
  if(z===name)return zh?`电流走 ${path}。${z} 相两管都关，电流为零。转子仍在改变磁链，对星点的反电势为 ${v} V。`:
    `Current flows ${path}. Both switches of ${z} are off, so its current is zero. Changing flux still induces ${v} V relative to the star point.`
  return zh?`电流走 ${path}，${z} 相悬空。现在看 ${name} 相，电流 ${fmt(a.amps)} A，反电势 ${v} V。橙色时间段才是它的悬空区。`:
    `Current flows ${path}, leaving ${z} floating. Phase ${name} now carries ${fmt(a.amps)} A with ${v} V back EMF. Its floating intervals are shaded orange.`
}

export const sixstep=lab({
  title:['无刷直流电机的六步换相','Six-step commutation in a BLDC motor'],
  cue:/^(?:无刷直流|无刷(?:电机|电动机|马达)(?:怎么转|工作原理)?|六步换相法|brushless motors?)$|无刷直流(?:电动机|电机|马达)|六步(?:换相|驱动|换向|方波)|(?:无刷|BLDC|反电势).{0,14}(?:换相|悬空相|过零|六步|三相桥)|悬空相.{0,8}反电势|\bBLDC\b|six[ -]?step.{0,15}(?:commutat|drive|inverter)|brushless DC motor|floating phase.{0,14}(?:EMF|commutat)/i,
  why:['悬空相电流为零，它的反电势也一定为零吗？','Does zero phase current mean zero back EMF?'],
  controls:[ctl('lag','换相滞后电角','Commutation lag',-30,30,0,1,'°'),
    pick('probe','观察相','Observe phase',[['A 相','Phase A'],['B 相','Phase B'],['C 相','Phase C']],2),
    ctl('amps','导通电流大小','Conducting current',.5,4,2,.1,'A'),
    ctl('pairs','极对数 p','Pole pairs',1,4,2,1,'',true)],
  duration:sixCycle,speed:.0025,compare:['lag',0,20],
  fields:[['volts','所测相反电势','Selected back EMF','V',5],['amps','所测相电流','Selected current','A',4],
    ['sector','换相步号','Commutation step','',0],['path','供电到回流','Source to return'],['open','悬空相','Floating phase'],
    ['electrical','电角行程','Electrical travel','°',5],['travel','机械行程','Mechanical travel','°',5],
    ['field','电流矢量电角位置','Current-vector electrical angle','°',5],['rotor','转子电角位置','Rotor electrical angle','°',5],
    ['lead','电流矢量超前转子','Current vector lead','°',5],['magnitude','电流矢量幅值','Current vector magnitude','A',5],
    ['power','电磁转换功率','Converted power','W',5],['torque','电磁转矩','Motor torque','N·m',6]],
  inline:['volts','amps','path','open','lead','electrical','travel','power'],
  data:(p,t)=>{
    const a=sixAt(p,t)
    return [a.volts,a.amps,a.sector+1,phaseNames[a.high]+' → '+phaseNames[a.low],phaseNames[a.open]!,
      a.u,a.travel,a.field,a.rotor,a.lead,a.magnitude,a.power,a.torque]
  },
  marks:()=>[stop('start','第 1 步开始','Step 1 starts',0),stop('probe','电角行程 15°','15° travel',sixTime(15)),
    stop('middle','第 1 步中点','Step 1 midpoint',sixTime(30)),stop('next','切到第 2 步','Step 2 starts',sixTime(60)),
    stop('third','第 3 步中点','Step 3 midpoint',sixTime(150)),stop('half','半个电周期','Half cycle',sixTime(180)),
    stop('end','下个周期开始','Next cycle starts',sixCycle)],
  frame:(_,t)=>fmt(t*1000,4)+' ms',
  given:(p,zh)=>p.probe===2&&!p.lag?(zh?`三相星形，50 Hz，${p.pairs} 对极。第一步电流 ${fmt(p.amps!)} A 从 A 进 B 出。C 相对星点的反电势在 60° 电角内从 +6 V 线性降到 −6 V。`:
    `Star connection at 50 Hz. In step 1, ${fmt(p.amps!)} A flows from A to B. C back EMF to neutral falls linearly from +6 V to −6 V over 60 electrical degrees.`):zh?`三相星形，50 Hz，${p.pairs} 对极。第一步 A 进 B 出，${fmt(p.amps!)} A。测 ${phaseNames[p.probe!]} 相对星点的反电势，平顶 ±6 V，斜边跨 60° 电角。换相滞后 ${fmt(p.lag!)}°。`:
    `Star connection, 50 Hz, ${p.pairs} pole pair${p.pairs===1?'':'s'}. First step A to B, ${fmt(p.amps!)} A. Measure ${phaseNames[p.probe!]} EMF to neutral. Plateaus ±6 V, ramps 60 electrical degrees. Lag ${fmt(p.lag!)}°.`,
  hint:['点相名换探头，点六组字母切到各步中点。沿反电势线拖时间，或拖金点改变换相时机。','Tap a phase to move the probe or a pair to visit the middle of a step. Scrub the EMF curve, or slide gold to change timing.'],
  note:explain,feedback:explain,
  assume:['星形绕组、三线制，外力维持恒速，每电周期 20 ms。理想梯形相反电势相差 120°，开关瞬时切换，导通电流给定，不计 PWM、二极管续流和换相重叠。所测反电势相对电机星点，非对母线地。A、B、C 相轴为 0°、120°、240°，电流矢量只表示基波，方向图按其幅值归一。','Three-wire star, prescribed speed, 20 ms electrical period. Ideal trapezoidal EMFs 120° apart. Instant switching with prescribed current. Ignore PWM, freewheeling and overlap. EMF is relative to motor neutral, not the DC bus. A, B, C at 0°, 120°, 240°. The current vector shows the normalized fundamental.'],
  caption:['上管送电，下管回流，Z 表示两管都关。绿箭头是合成电流方向，金线跟转子电角。底图橙色阴影标出所测相的悬空区。','High side sources, low side returns. Z means both off. Green shows current direction, gold follows rotor electrical angle. Orange shading marks intervals when the selected phase floats.'],
  math:[tex`i_\alpha=i_A,\qquad i_\beta=\frac{i_B-i_C}{\sqrt3}`,
    tex`P_e=e_Ai_A+e_Bi_B+e_Ci_C,\qquad T_e=\frac{P_e}{\omega_m},\quad \theta_e=p\theta_m`],
  forecast:{at:'probe',direct:true,label:'所测相反电势',en:'Selected phase back EMF',unit:'V',
    scale:()=>({min:-6,max:6,start:0,step:.1}),read:(p,t)=>sixAt(p,t).volts,explain},
  source:'Microchip AN885, Commutation Sequence and Six-Step Commutation 14.5.1 · MIT 6.685, notes 7, power conversion.',
})
