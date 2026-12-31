import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// 归一化的单模 class B 激光速率方程。d 以阈值反转量为单位，s 以饱和光强为单位。
// 一段固定步长表供拖回与折线共同读取。阈值穿越在一个步长内二分找根。
type Level={d:number;s:number}
export function solveLight(p:Params,refine=1){
  const pump=p.pump!,loss=p.loss!,seed=p.seed!,start=p.inversion!,T=p.lifetime!
  // 观察时长只决定截取到哪里。同一初态在任意时长下共用相同的步长，末步可不满一步。
  const rate=Math.max(50,12*(1+start+pump+seed)*(1+loss))*refine
  const n=Math.ceil(T*rate),h=1/rate,time=(i:number)=>i===n?T:i*h
  const diff=(a:Level)=>({d:pump-a.d*(1+a.s),s:loss*(a.d-1)*a.s})
  const add=(a:Level,b:Level,v:number)=>({d:a.d+v*b.d,s:a.s+v*b.s})
  const path:Level[]=[{d:start,s:seed}]
  let peak=0,top=seed,reach:number|null=null
  const trip=n>140000
  const advance=(a:Level,dt:number)=>{
    const k1=diff(a),k2=diff(add(a,k1,dt/2)),k3=diff(add(a,k2,dt/2)),k4=diff(add(a,k3,dt))
    return add(add(add(add(a,k1,dt/6),k2,dt/3),k3,dt/3),k4,dt/6)
  }
  if(!trip)for(let i=0;i<n;i++){
    const dt=i===n-1?Math.max(0,T-i*h):h
    const a=path[i]!,b=advance(a,dt)
    if(!Number.isFinite(b.d+b.s)||b.d<0||b.s<0)return {path,trip:true,peak,reach,T,time,at:()=>path[0]!}
    path.push(b)
    if((a.d<1&&b.d>=1)||(a.d>1&&b.d<=1)){
      let lo=0,hi=dt
      for(let j=0;j<38;j++){
        const m=(lo+hi)/2
        if((advance(a,m).d<1)===(a.d<1))lo=m
        else hi=m
      }
      if(a.d<1&&reach===null)reach=i*h+hi
      const s=advance(a,hi).s
      if(a.d>1&&s>top){peak=i*h+hi;top=s}
    }
    if(i===n-1&&b.s>top)peak=T
  }
  const at=(t:number)=>{
    if(trip)return path[0]!
    const i=Math.min(n-1,Math.max(0,Math.floor(t/h)))
    const q=advance(path[i]!,Math.min(h,Math.max(0,Math.min(t,T)-i*h)))
    return Math.abs(q.d-1)<1e-13?{...q,d:1}:q
  }
  return {path,trip,peak,reach,T,time,at}
}
type Light=ReturnType<typeof solveLight>
const lightCache=new WeakMap<Params,{key:string;local?:Light;extended?:Light}>()
// 原课标记始终取本组的表。对比图另存一张覆盖共同终点的表，逐帧读数可复用它。
function lightThrough(p:Params,end:number,point=false):Light{
  const key=[p.pump,p.loss,p.seed,p.inversion,p.lifetime].join('/')
  let entry=lightCache.get(p)
  if(entry?.key!==key){entry={key};lightCache.set(p,entry)}
  const slot=end>p.lifetime!?'extended':'local',T=Math.max(end,p.lifetime!)
  const saved=entry[slot]
  if(saved&&(saved.T===T||point&&!saved.trip&&saved.T>T))return saved
  const a=solveLight({...p,lifetime:T})
  return entry[slot]={...a,at:(t:number)=>t>T?lightThrough(p,t,true).at(t):a.at(t)}
}
export function laser(p:Params,end=p.lifetime!){return lightThrough(p,end)}
export const sizeMessage=(zh:boolean)=>zh?'这组条件要更小的步长。缩短演示时长再试。':'A finer grid is needed. Try a shorter time span.'
export const coherence:Collection={
  inversionlight:lab({
    inline:['light','d'],
    cue:/^(?:讲讲|什么是)?激光(?:怎么回事|是什么)?[?？]?$|^(?:explain )?lasers?(?: please)?$|粒子数反转|激光(?:器|原理|阈值|起振|的产生|的原理|的形成)|受激辐射|弛豫振荡|population inversion|stimulated emission|laser (?:gain|threshold|dynamics|oscillation)|class B laser/i,
    title:['激光阈值与粒子数反转','Laser threshold and population inversion'],
    why:['上能级的粒子数已经更多，腔里的光就一定能越走越强吗？','The upper level already has more particles. Must the light in the cavity grow?'],
    controls:[domain(ctl('pump','泵浦相对阈值','Pump / threshold',0,4,2,.1),0,500),domain(ctl('loss','寿命比','Lifetime ratio',.5,20,5,.5),.0001,1e4),
      domain(ctl('seed','起始光强','Seed intensity',0,.1,.02,.005),0,1e4),domain(ctl('inversion','起始反转量','Initial inversion',0,3,0,.05),0,500),
      domain(ctl('lifetime','观察时长','Duration',2,20,10,.5,'τ'),.00001,1000)],
    compare:['pump',.8,2],duration:p=>p.lifetime!,sharedEnd:true,
    fields:[['light','腔内相对光强','Relative intensity','',7],['d','相对反转量','Normalized inversion','',6],['rate','净增长率','Net growth rate','1/τ',6],
      ['steady','稳态相对光强','Steady intensity','',5]],
    data:(p,t,zh)=>{const a=lightThrough(p,t,true),q=a.at(t);return a.trip?[sizeMessage(zh),'—','—','—']:[q.s,q.d,p.loss!*(q.d-1),p.seed?Math.max(0,p.pump!-1):0]},
    marks:p=>{const a=laser(p)
      return [stop('start','打开泵浦','Pump on',0),...(a.reach!==null&&a.reach<a.T-1e-7?[stop('threshold','首次达到阈值','First threshold',a.reach)]:[]),
        ...(a.peak>0&&a.peak<a.T-1e-7&&Math.abs(a.peak-(a.reach??0))>1e-7?[stop('peak','时段内最高光强','Peak in interval',a.peak)]:[]),
        stop('end','观察结束','End',a.T)].sort((a,b)=>a.t-b.t)},
    frame:(_p,t)=>digits(t,4)+' τ',
    hint:['横拖游标。比较反转量越过 1 的时刻和光强峰值。把泵浦降到阈值以下再看。','Drag time. Compare the crossing of 1 with peak intensity, then lower the pump below threshold.'],
    note:(p,t,zh)=>lightThrough(p,t,true).trip?sizeMessage(zh):!p.seed?(zh?'忽略自发辐射时，初始光强为 0 会一直为 0。实际激光器能由自发辐射起振。':'Without spontaneous emission a zero seed stays dark. Spontaneous emission can start a real laser.'):
      (zh?'反转量超过 0 只说明能放大。超过 1 才能抵掉腔损耗。光变强又会消耗反转量。':'Positive inversion gives gain. It must exceed 1 to beat losses. More light then consumes the inversion.'),
    assume:['四能级近似的单模速率方程。恒泵浦，忽略自发辐射与多模竞争。τ 为反转寿命，寿命比为 τ 除以腔光子寿命。','Single-mode four-level rate model, fixed pump, no spontaneous emission or other modes. Time in inversion lifetimes τ. Ratio to photon lifetime.'],
    caption:['光强、反转量各用自己的纵轴。RK4，步内二分找阈值。','Separate scales. RK4 with substep threshold bisection.'],
    math:[tex`D'=p-D(1+S),\quad S'=\gamma(D-1)S`,tex`p>1,\ S_0>0:\ (D_\infty,S_\infty)=(1,p-1)`],
    source:'MIT 6.977, Ultrafast Optics chapter 4 · Arizona OPTI 544 semiclassical laser theory',
  }),
}
