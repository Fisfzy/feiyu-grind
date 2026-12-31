import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'

// 50 Hz，2 极对。忽略定子电阻，固定漏抗；最大转矩与端电压平方成正比。
export const syncRPM=1500,runEnd=2.4
const sk=.25,ws=syncRPM*Math.PI/30,h=.0005
export const maxTorque=(p:Params)=>p.volts!*p.volts!/500
export function inductionTorque(peak:number,rpm:number){
  const s=1-rpm/syncRPM
  return peak*(2*sk*s)/(s*s+sk*sk)
}

// 空载段可直接积分。以速度占比 x 表示，避免启动附近 1−s 的相消。
function freeTime(p:Params,x:number){
  return p.inertia!*ws/(2*maxTorque(p)*sk)*(x*(1-.5*x)-sk*sk*Math.log1p(-x))
}
function freeSpin(p:Params,t:number){
  if(!t)return {rpm:0,angle:0}
  let left=0,right=1
  for(let i=0;i<56;i++){
    const mid=(left+right)/2
    if(freeTime(p,mid)<t)left=mid
    else right=mid
  }
  const x=(left+right)/2,k=p.inertia!*ws/(2*maxTorque(p)*sk)
  // ∫ω dt = ωs(t − ∫s dt)。角度与转速共享物理时间，不以末速乘整段时间。
  return {rpm:syncRPM*x,angle:Math.max(0,6*syncRPM*(t-k*x*(1-x+x*x/3+sk*sk)))}
}

export function runLimit(p:Params){
  const peak=maxTorque(p),start=inductionTorque(peak,0),load=p.load!,ratio=load/peak
  if(load>peak)return {peak,start,outcome:'stall',final:0} as const
  const root=Math.sqrt((1-ratio)*(1+ratio))
  const low=sk*ratio/(1+root),high=load<=start?1:sk*(1+root)/ratio
  const barrier=load>=start?syncRPM*(1-high):undefined
  const delay=barrier===undefined?undefined:freeTime(p,barrier/syncRPM)
  // 限速点处两根合并，只能从高速侧靠近。低速侧与峰值以上均会停转。
  const outcome=delay!==undefined&&p.after!<delay?'stall':load===peak?'critical':
    p.after===delay&&delay!==undefined?'unstable':'stable'
  const upper=syncRPM*(1-low),final=outcome==='stall'?0:outcome==='unstable'?barrier!:upper
  return {peak,start,outcome,final,upper,barrier,delay} as const
}

type Spin={rpm:number;angle:number}
function solve(p:Params){
  const limit=runLimit(p),{peak,outcome,final}=limit
  const applied=freeSpin(p,p.after!),demand=p.load!,gain=30/(Math.PI*p.inertia!)
  const threshold='delay' in limit&&limit.delay===p.after
  if(threshold)applied.rpm=final
  const slope=(v:number)=>(inductionTorque(peak,v)-demand)*gain
  function advance({rpm:v,angle}:Spin,dt:number):Spin{
    if(!dt||v===final)return {rpm:v,angle:angle+6*v*dt}
    // 负载突加以后用四阶 RK 联立积分速度与机械角，每步不超过 0.5 ms。
    const k1=slope(v),b=v+dt*k1/2,k2=slope(b),c=v+dt*k2/2,k3=slope(c),d=v+dt*k3,k4=slope(d)
    const raw=v+dt*(k1+2*k2+2*k3+k4)/6
    // 单向制动，不允许穿过静止点。二分定位刹停瞬间，只累计此前的转角。
    if(raw<0&&dt>1e-10){
      const mid=advance({rpm:v,angle},dt/2)
      return advance(mid,dt/2)
    }
    const rpm=final>0&&Math.abs(raw-final)<64*Number.EPSILON*syncRPM?final:clamp(raw,Math.min(v,final),Math.max(v,final))
    return {rpm,angle:angle+dt*(v+2*b+2*c+d)}
  }
  const post=[applied]
  function at(t:number){
    if(t<p.after!)return freeSpin(p,t)
    const elapsed=t-p.after!,n=Math.floor(elapsed/h)
    while(post.length<=n)post.push(advance(post[post.length-1]!,h))
    return advance(post[n]!,Math.max(0,elapsed-n*h))
  }
  return {at,limit,outcome}
}

// 同一条件的动画和曲线只算一遍，最多保留两组并排数据。
const runs=new Map<string,ReturnType<typeof solve>>()
export function inductionRun(p:Params){
  const key=[p.volts,p.load,p.inertia,p.after].join('/')
  let run=runs.get(key)
  if(!run){
    if(runs.size>=2)runs.delete(runs.keys().next().value!)
    run=solve({...p})
    runs.set(key,run)
  }
  return run
}

export function runningAt(p:Params,t:number){
  const run=inductionRun(p),{rpm,angle}=run.at(t),{peak,start,final}=run.limit
  const on=t>=p.after!,load=on?p.load!:0,torque=on&&rpm===final&&rpm>0?load:inductionTorque(peak,rpm)
  const held=rpm===0&&torque<=load,margin=torque-load
  const alpha=held?0:margin/p.inertia!
  return {rpm,angle,on,torque,load,brake:held?torque:load,held,margin,alpha,peak,start,final,slip:100*(1-rpm/syncRPM)}
}

function explain(p:Params,t:number,zh:boolean){
  const a=runningAt(p,t),run=inductionRun(p),v=fmt(a.rpm,2),m=fmt(a.torque,3)
  if(!a.on)return zh?`还没加载。电磁转矩 ${m} N·m 带动转子加速，转速已到 ${v} r/min。转速越接近同步值，转差越小。`:
    `No brake yet. ${m} N·m drives the rotor at ${v} r/min. Slip falls as speed approaches synchronism.`
  if(a.held)return zh?`静止时能给出 ${m} N·m，${a.margin===0?'恰好抵住负载':'小于负载要求'}。制动器把轴保持在零速，无法自行起转。`:
    `At rest, ${m} N·m ${a.margin===0?'just balances':'falls short of'} the brake demand. The brake holds the shaft at zero. It cannot start by itself.`
  if(run.outcome==='stall')return zh?(a.load>a.peak?`要求 ${fmt(a.load)} N·m，超过峰值 ${fmt(a.peak)} N·m。惯量使转速不能突变，轴还会转一段才停。`:
    '接入负载太早。转子还没越过低速侧的交点，减速后电磁转矩更小，最终会停。'):
    a.load>a.peak?`Demand of ${fmt(a.load)} N·m exceeds the ${fmt(a.peak)} N·m peak. Inertia keeps the shaft turning before it stops.`:
    'The brake came on below the low-speed crossing. Slowing down reduces motor torque even further. The motor will stall.'
  if(run.outcome==='critical')return zh?'负载正好等于峰值。高速侧可以靠近 1125 r/min，跌到它以下就再也加速不回去。':
    'The brake demands peak torque. Speed can approach 1125 r/min from above. A fall below that speed cannot be recovered.'
  if(run.outcome==='unstable')return zh?'恰在低速交点。小幅提速会继续加速，小幅减速会继续减速，这个平衡不稳定。':
    'Exactly at the low-speed crossing. A small speed gain leads to more acceleration, a small loss to more deceleration. This balance is unstable.'
  return zh?`此刻 ${v} r/min，电磁转矩 ${m} N·m。转速趋向 ${fmt(a.final,2)} r/min，在那里两种转矩平衡。`:
    `At ${v} r/min, motor torque is ${m} N·m. Speed tends to ${fmt(a.final,2)} r/min, where motor and brake balance.`
}

export const inductionrun=lab({
  title:['异步电机启动、带载与失速','Induction motor startup and stall'],
  cue:/^异步[启起]动[和与]负载$|(?:感应电(?:动)?机|异步(?:电(?:动)?)?机).{0,14}(?:启动|起动|带载|加载|起转|堵转|临界转矩|失速|最大转矩|负载突变|(?:突然|突|刚)加负载|带负载.{0,6}(?:不动|起不来|起动|启动)|转矩[、\s-]*转速曲线)|(?:启动|起动|堵转|失速|带载).{0,10}(?:异步|感应)电|(?:induction|asynchronous) motor.{0,24}(?:start|stall|breakdown|pull.out|accel|load step)|(?:start|stall|breakdown torque).{0,15}(?:induction|asynchronous) motor/i,
  why:['转起来能带动的负载，从静止也一定能带起来吗？','Can the motor start against its running load?'],
  controls:[{...ctl('load','负载要求','Brake demand',0,30,12,.5,'N·m'),crossing:p=>!p.after?inductionTorque(maxTorque(p),0):maxTorque(p)},
    {...ctl('after','加载时刻','Brake applied at',0,1.2,.6,.02,'s'),crossing:p=>{const l=runLimit(p);return 'delay' in l?l.delay??0:0}},
    ctl('inertia','总转动惯量 J','Combined inertia J',.02,.06,.03,.001,'kg·m²'),
    ctl('volts','端电压百分比','Supply voltage',60,110,100,1,'%')],
  duration:runEnd,speed:.24,primary:'load',compare:p=>({...p,after:p.after?0:.6}),
  fields:[['rpm','轴转速','Shaft speed','r/min',5],['torque','电磁转矩','Motor torque','N·m',5],
    ['load','此刻负载要求','Current brake demand','N·m',5],['alpha','机械角加速度','Angular acceleration','rad/s²',5],
    ['slip','转差率','Slip','%',6],['peak','峰值转矩','Peak torque','N·m',5],['start','起动转矩','Starting torque','N·m',5],
    ['final','长期极限转速','Limiting speed','r/min',5],['angle','累计机械角','Shaft angle','°',5],
    ['brake','实际制动转矩大小','Actual brake torque magnitude','N·m',5]],
  inline:['rpm','torque','load','peak'],
  data:(p,t)=>{const a=runningAt(p,t);return [a.rpm,a.torque,a.load,a.alpha,a.slip,a.peak,a.start,a.final,a.angle,a.brake]},
  marks:(p,end)=>[stop('start','接通电源','Power on',0),stop('brake','接入负载','Brake applied',p.after!),
    stop('later','加载后 0.1 秒','0.1 s later',p.after!+.1),stop('end','观察结束','End of run',end)],
  frame:(_,t)=>fmt(t,4)+' s',
  given:(p,zh)=>zh?`50 Hz、4 极，电压 ${fmt(p.volts!)}%，J = ${fmt(p.inertia!,5)} kg·m²。从静止开始，${fmt(p.after!)} s 接入 ${fmt(p.load!)} N·m 制动负载，轴不会倒转。`:
    `50 Hz, 4 poles, ${fmt(p.volts!)}% voltage, J = ${fmt(p.inertia!,5)} kg·m². Start from rest. Demand ${fmt(p.load!)} N·m at ${fmt(p.after!)} s. The brake prevents reversal.`,
  hint:['横拖金色三角换加载时刻，上下拖橙点改负载。再沿蓝线拖时间，观察转矩差怎样改变斜率。','Slide the gold triangle to time the brake. Drag orange vertically for load. Scrub the blue curve to see how torque changes its slope.'],
  note:explain,feedback:explain,
  assume:['三相对称、50 Hz、两极对，忽略定子电阻和机械损耗。用准稳态转矩曲线积分机械运动，不含合闸电磁暂态。临界转差率 0.25，额定电压下峰值 20 N·m。单向恒转矩制动，停住后静摩擦按需抵消驱动转矩。','Balanced 50 Hz supply, two pole pairs. Neglect stator resistance and mechanical loss. Quasi-steady torque with mechanical dynamics, no switching transients. Peak slip 0.25, 20 N·m peak at rated voltage. Constant brake demand while turning. Static friction can hold the shaft at rest.'],
  caption:['蓝线跟踪轴速，绿色曲线给出各转速的电磁转矩。橙线是制动要求，虚线表示尚未加载。转盘白点随轴转。','Blue tracks shaft speed. Green shows available torque. Orange is brake demand, dashed until applied. The disc mark follows the shaft.'],
  math:[tex`s=1-\frac{n}{1500},\quad T_e=\frac{2T_b s s_b}{s^2+s_b^2},\quad s_b=0.25`,
    tex`T_b=20(U/U_N)^2\ \mathrm{N\,m},\quad J\dot\omega=T_e-T_L\quad(\omega>0)`],
  forecast:{at:'end',direct:true,label:'2.4 秒时轴转速',en:'Shaft speed at 2.4 s',unit:'r/min',
    scale:()=>({min:0,max:1500,start:750,step:5}),read:(p,t)=>runningAt(p,t).rpm,explain},
  source:'MIT 6.685 Electric Machines, notes 10 pp. 2–3 · University of Illinois ECE 431 manual, induction motor torque and mechanical dynamics.',
})
