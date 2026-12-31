import {ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'
import {phaseFrame} from './machines.js'

// 160 ms 内至少能跟完一个磁极的机械整圈。即使在最高转速和最大转差下，累计落后也不足一圈。
export const motorEnd=.16

// 固定供电条件下，仅在额定负载以内用空载和额定两个稳态点标定小转差段。
export function slipAt(p:Params,load:number){
  return (p.idle!*(100-load)+p.rated!*load)/100
}

export function motorAt(p:Params,t:number){
  const field=phaseFrame({...p,reverse:0},t)
  const slip=slipAt(p,p.load!),delta=field.rpm*slip/100,gap=field.mechanical*slip/100
  return {sync:field.rpm,rpm:field.rpm-delta,slip,delta,gap,rotor:field.mechanical-gap,
    mechanical:field.mechanical,electrical:field.theta,turn:p.pairs!/p.hz!,ms:field.ms}
}

export function speedScale(p:Params){
  const {sync}=motorAt(p,0),min=10*Math.floor(.94*sync/10)
  return {min,max:10*Math.ceil(1.01*sync/10),start:min,step:sync>=1000?1:.1}
}

function explain(p:Params,t:number,zh:boolean){
  const a=motorAt(p,t),sync=fmt(a.sync),slip=fmt(a.slip),delta=fmt(a.delta)
  if(!p.load&&!p.idle)return zh?'这里空载且忽略损耗，无需转矩，转速达到同步值。实际空载要克服损耗，仍需少量转差。':
    'At zero load with no losses, no torque is needed. A real motor still needs some slip to cover losses.'
  return zh?`磁场转速由频率和极对数决定，保持 ${sync} r/min。转差率 ${slip}%，转子每分钟比磁场少转 ${delta} 圈。`:
    `Frequency and pole pairs fix the field at ${sync} r/min. At ${slip}% slip, the rotor makes ${delta} fewer turns per minute.`
}

export const slipmotor=lab({
  title:['异步电机负载与转差','Induction motor load and slip'],
  cue:/^(?:转差和负载|转差与转速|转差与负载)$|异步(?:电动?)?机|感应电(?:动)?机|转差率|同步转速.{0,12}转差|(?:电机|转子|负载).{0,15}(?:转差|同步转速)|(?:induction|asynchronous) motors?|motor slip|slip (?:speed|ratio)|synchronous (?:field )?speed/i,
  why:['轴上加了负载，磁场也会跟着转子一起慢下来吗？','Does a heavier shaft load slow down the rotating field?'],
  controls:[ctl('load','负载转矩占额定值','Load torque',0,100,50,1,'%'),
    ctl('hz','供电频率','Supply frequency',25,75,50,1,'Hz'),ctl('pairs','极对数 p','Pole pairs',1,4,2,1,'',true),
    ctl('rated','额定转差率','Rated slip',1,5,4,.1,'%'),ctl('idle','空载转差率','No-load slip',0,.8,0,.1,'%')],
  duration:motorEnd,speed:.02,compare:['load',50,100],
  fields:[['rpm','转子转速','Rotor speed','r/min',5],['sync','磁场同步转速','Synchronous speed','r/min',5],
    ['slip','转差率','Slip','%',4],['delta','转速差','Speed difference','r/min',5],
    ['gap','累计落后机械角','Mechanical lag','°',4],['mechanical','磁场机械角','Field mechanical angle','°',4],
    ['rotor','转子机械角','Rotor mechanical angle','°',4],['electrical','电角','Electrical angle','°',4]],
  inline:['rpm','sync','slip','gap','mechanical','electrical'],
  data:(p,t)=>{
    const a=motorAt(p,t)
    return [a.rpm,a.sync,a.slip,a.delta,a.gap,a.mechanical,a.rotor,a.electrical]
  },
  marks:(p,end)=>[stop('start','标记对齐','Aligned',0),stop('cycle','一个电周期','One electrical cycle',1/p.hz!),
    stop('turn','磁场转一圈','One field turn',p.pairs!/p.hz!),stop('end','观察结束','Window end',end)],
  frame:(_,t)=>fmt(1000*t,4)+' ms',
  hint:['横拖橙点给轴加负载。再拖底下的时间点，看同一磁极和转子标记相隔多少。','Drag the orange point sideways to vary shaft load. Scrub the bottom timeline to compare one pole with the rotor mark.'],
  given:(p,zh)=>zh?`${fmt(p.hz!)} Hz，${2*p.pairs!} 极，负载转矩 ${fmt(p.load!)}%。转差率从空载 ${fmt(p.idle!)}% 到额定 ${fmt(p.rated!)}% 线性变化。`:
    `${fmt(p.hz!)} Hz, ${2*p.pairs!} poles, ${fmt(p.load!)}% load torque. Slip is linear from ${fmt(p.idle!)}% at no load to ${fmt(p.rated!)}% at full load.`,
  note:explain,feedback:explain,
  assume:['三相对称，正相序。各组按固定电压、频率下空载到额定的两个点近似小转差稳态。改条件表示另一工况，标记从对齐开始。不外推到启动、加速、堵转或过载。空载零转差只对应理想无损极限。','Balanced three-phase supply, positive sequence. Each run uses a steady low-slip approximation between no load and rated torque at fixed voltage and frequency. Marks start aligned. Excludes startup, acceleration, stall and overload. Zero no-load slip assumes no losses.'],
  caption:['外壳固定。蓝三角跟一个磁极，橙点跟转子。仅比较接近同步转速的稳态，负载按额定转矩的百分比。','Housing fixed. Blue tracks one field pole, orange the rotor. Steady operation near synchronism only. Load is a percentage of rated torque.'],
  math:[tex`n_s=\frac{60 f}{p},\qquad s=\frac{n_s-n}{n_s}`,tex`s\simeq s_0+(s_N-s_0)\frac{T_L}{T_N}`,
    tex`\theta_m=\frac{\theta_e}{p},\qquad \Delta\theta_m=s\,\theta_m`],
  forecast:{at:'turn',direct:true,label:'转子稳态转速',en:'Steady rotor speed',unit:'r/min',
    scale:speedScale,read:(p,t)=>motorAt(p,t).rpm,explain},
  source:'University of Utah ECE 5670/6670 Lab 8, Torque Curves of Induction Motors (p. 2) · ECE 3600, Induction Motors (p. 3)',
})
