import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 正交两相绕组，电流单位 A。单相和双相整步分别取偶数、奇数项，半步逐项取。
const commands=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]] as const
export const pulses=8
function signedSteps(k:number,reverse:number){
  return k<=reverse?k:2*reverse-k
}

export function stepAt(p:Params,k:number){
  const start=p.mode===1?1:0,stride=p.mode===2?1:2,offset=signedSteps(k,p.turn!)*stride
  const [a,b]=commands[((start+offset)%8+8)%8]!
  const electric=45*(start+offset),travel=45*offset/p.pairs!,size=45*stride/p.pairs!
  const step=k?(k<=p.turn!?size:-size):0
  return {k,a,b,level:Math.hypot(a,b),electric,rotor:electric/p.pairs!,travel,size,step}
}
export function stepAtTime(p:Params,t:number){
  // 以脉冲时刻本身做右连续比较，避免 (k/f)*f 在非整数频率下舍入到 k 的左边。
  let k=0
  while(k<pulses&&(k+1)/p.rate!<=t)k++
  return stepAt(p,k)
}

const names=[['单相整步','双相整步','半步'],['One-phase full step','Two-phase full step','Half step']]
export function stepSequence(p:Params,zh:boolean){
  if(p.turn===0)return zh?'全程反向':'reverse'
  if(p.turn===pulses)return zh?'全程正向':'forward'
  return zh?`第 ${p.turn} 步后反向`:`reverse after pulse ${p.turn}`
}
function explain(p:Params,t:number,zh:boolean){
  const a=stepAtTime(p,t),size=fmt(a.size),travel=fmt(a.travel)
  if(!a.k)return zh?`起点不算脉冲。A 相 ${a.a} A，B 相 ${a.b} A，对应初始机械位置 ${fmt(a.rotor)}°。从这里量位移。`:
    `The initial state is not a pulse. Phase A carries ${a.a} A, B carries ${a.b} A. Measure travel from the initial position of ${fmt(a.rotor)}°.`
  const count=signedSteps(a.k,p.turn!)
  return zh?`第 ${a.k} 个脉冲${a.step>0?'正':'反'}向走 ${size}°。正向步数减反向步数等于 ${count}，机械位移 ${travel}°。`:
    `Pulse ${a.k} moves ${size}° ${a.step>0?'forward':'backward'}. Forward steps minus reverse steps gives ${count}. Mechanical travel is ${travel}°.`
}

export const stepdrive=lab({
  title:['两相步进电机的步序与反转','Two-phase stepper sequence and reversal'],
  cue:/步进(?:电动机|电机|马达)|两相.{0,10}(?:步序|步进|整步|半步)|步距角|(?:two.phase |bipolar )?stepper(?: motor| sequence| drive| reversal| angle)|stepper.{0,12}(?:half.step|full.step|phase)|(?:full|half)[ -]?step.{0,10}motor/i,
  why:['绕组电流反号，转子就一定会折返吗？','Does reversing one phase reverse the next step?'],
  controls:[pick('mode','励磁方式','Excitation',[['单相整步','One-phase full step'],['双相整步','Two-phase full step'],['半步','Half step']]),
    ctl('turn','反向前的正向步数','Forward steps before reversal',0,pulses,pulses,1,'',true),
    ctl('pairs','极对数 p','Pole pairs',1,4,2,1,'',true),ctl('rate','脉冲频率','Pulse rate',1,8,4,.5,'Hz')],
  duration:p=>pulses/p.rate!,speed:.28,compare:['turn',pulses,3],
  fields:[['travel','累计机械位移','Mechanical travel','°',5],['pulse','已收脉冲','Pulse count','',0],
    ['a','A 相电流','Phase A current','A'],['b','B 相电流','Phase B current','A'],
    ['step','本步机械位移','Travel this step','°',5],['angle','当前机械位置','Mechanical position','°',5],
    ['electric','累计电角位置','Unwrapped electrical position','°',5],
    ['level','合成磁场相对强度','Relative field magnitude','',5],['size','机械步距角','Mechanical step size','°',5]],
  inline:['travel','pulse','a','b'],
  data:(p,t)=>{const a=stepAtTime(p,t);return [a.travel,a.k,a.a,a.b,a.step,a.rotor,a.electric,a.level,a.size]},
  marks:(p,end)=>[stop('zero','初始保持','Initial hold',0),stop('first','第 1 步','Pulse 1',1/p.rate!),
    stop('second','第 2 步','Pulse 2',2/p.rate!),stop('third','第 3 步','Pulse 3',3/p.rate!),
    stop('fourth','第 4 步','Pulse 4',4/p.rate!),stop('sixth','第 6 步','Pulse 6',6/p.rate!),stop('end','第 8 步','Pulse 8',end)],
  frame:(p,t,zh)=>`${fmt(t,4)} s · ${zh?'脉冲':'Pulse'} ${stepAtTime(p,t).k}`,
  given:(p,zh)=>zh?`${p.pairs} 对极，${names[0]![p.mode!]}，${stepSequence(p,true)}。脉冲 ${fmt(p.rate!)} Hz。A、B 两相正交，表中正负表示 ±1 A。理想定位，逆时针为正。`:
    `${p.pairs} pole pair${p.pairs===1?'':'s'}, ${names[1]![p.mode!]}, ${stepSequence(p,false)} at ${fmt(p.rate!)} Hz. Orthogonal phases, ±1 A. Ideal settling, CCW positive.`,
  hint:['点表中任一列跳到该脉冲。选择折返，再沿阶梯拖蓝点，看折返前后的两相电流。','Tap any column to jump to that pulse. Select a reversal, then scrub the blue step plot to compare the currents.'],
  note:explain,feedback:explain,
  assume:['理想两相永磁步进电机，正交绕组相差 90° 电角，通电相为 ±1 A。每个脉冲后直接显示最近的稳定位置，忽略惯性、负载、失步和电流建立过程。初始保持不计作一步。双相整步从 45° 电角起算。','Ideal two-phase PM stepper with windings 90 electrical degrees apart. Each active phase carries ±1 A. Show the nearest settled position after each pulse. No inertia, load, missed steps or current rise time. The initial hold is not a pulse. Two-phase full stepping starts at 45 electrical degrees.'],
  caption:['表的每列是一个保持状态，0 为起点。箭头画电流合成，金弧画刚走过的一步。阶梯是理想定位角，不表示真实轴瞬移。','Each column is a held state. Zero is the start. The vector sums the currents. Gold spans the last step. The staircase shows ideal targets, not shaft transients.'],
  math:[tex`\Delta\theta_m=\frac{\Delta\theta_e}{p},\quad |\Delta\theta_e|=90^\circ\ \text{or}\ 45^\circ`,
    tex`\theta_m-\theta_{m0}=(k_+-k_-)\,|\Delta\theta_m|`],
  forecast:{at:'second',direct:true,label:'两步后的机械位移',en:'Mechanical travel after two pulses',unit:'°',
    scale:()=>({min:-180,max:180,start:0,step:.5}),read:(p,t)=>stepAtTime(p,t).travel,explain},
  source:'Microchip AN907, Stepping Motors Fundamentals, examples 2–4 · AN1307, full and half stepping (p. 3).',
})
