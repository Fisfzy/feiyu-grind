import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'
const seed=domain(ctl('seed','随机种子','Seed',1,100,17,1,'',true),0,4294967295,'a 32-bit seed')
const amount=domain(ctl('steps','总步数或样本数','Total steps or samples',20,4000,2000,20,'',true),1,1e6,'whole count, up to one million in this replay')
const idx=(n:number,t:number)=>Math.min(n,Math.floor(t*n/6+1e-8))
// 两个更新矩阵的整数次幂。直接拖到第 n 步时不必重复积 n 步。
export function energyStep(h:number,k:number){
  const z=Math.sqrt(1-h*h/4),angle=2*Math.asin(h/2),v=-Math.sin(k*angle)/z
  const x=Math.cos(k*angle)+h*v/2
  const a=1-h*h/2+h**4/24,b=h-h**3/6,phase=Math.atan2(b,a)
  const log=Math.log1p(-(h**6)/72+h**8/576),amp=Math.exp(.5*k*log)
  return {x,v,energy:x*x+v*v,modified:x*x+v*v-h*x*v,rx:amp*Math.cos(k*phase),rv:-amp*Math.sin(k*phase),
    rk:Math.exp(k*log),log10:k*log/Math.LN10,lower:1/(1+h/2),upper:1/(1-h/2)}
}
type Point={x:number;y:number;inside:boolean}
function randomTable(seed:number,n:number){
  const u=draws(seed),hits=new Uint32Array(n+1),points:Point[]=[]
  for(let i=1;i<=n;i++){
    const x=u(),y=u(),inside=x*x+y*y<=1
    if(i<=300)points.push({x,y,inside})
    hits[i]=hits[i-1]!+Number(inside)
  }
  return {seed,hits,points}
}
const trials=new WeakMap<Params,ReturnType<typeof randomTable>>()
export function longRun(p:Params,t:number){
  const total=p.steps!,k=idx(total,t),now=energyStep(p.step!,k)
  let tab=trials.get(p)
  if(p.method&&(!tab||tab.seed!==p.seed||tab.hits.length!==total+1)){
    tab=randomTable(p.seed!,total)
    trials.set(p,tab)
  }
  const hits=(i:number)=>tab?.hits[i]??0
  const estimate=(i:number)=>i?4*hits(i)/i:null
  const se=(i:number)=>Math.sqrt(Math.PI*(4-Math.PI)/i)
  return {total,k,now,estimate,hits,se,points:tab?.points.slice(0,k)??[]}
}
type Prefix={seed:number;x:Float64Array;y:Float64Array}
const errorsBySeed=new WeakMap<Params,Prefix>()
function sampleTable(seed:number,n:number){
  const u=draws(seed),x=new Float64Array(n+1),y=new Float64Array(n+1)
  for(let i=1;i<=n;i++){
    const r=Math.sqrt(-2*Math.log(u())),phi=2*Math.PI*u()
    x[i]=x[i-1]!+r*Math.cos(phi)
    y[i]=y[i-1]!+r*Math.sin(phi)
  }
  return {seed,x,y}
}
export const lengthFloor=(p:Params)=>(p.correct?0:Math.abs(p.bias!))+5*Math.max(p.sigma!,p.calibration!)
export const linearRange=(p:Params)=>lengthFloor(p)<Math.min(p.length!,p.width!)
export function measuring(p:Params,t:number){
  const total=p.repeats!,k=idx(total,t)
  let tab=errorsBySeed.get(p)
  if(!tab||tab.seed!==p.seed||tab.x.length!==total+1){
    tab=sampleTable(p.seed!,total)
    errorsBySeed.set(p,tab)
  }
  const {x,y}=tab
  const bias=p.correct?0:p.bias!,sigma=p.sigma!,cal=p.calibration!,target=p.length!*p.width!
  const at=(i:number)=>{
    if(i<=0)return null
    const a=bias+sigma*x[i]!/i,b=bias+sigma*y[i]!/i,noise=sigma/Math.sqrt(i)
    const A=p.length!+a,B=p.width!+b
    const random=noise*Math.hypot(A,B)
    const shared=cal*(p.independent?Math.hypot(A,B):Math.abs(A+B))
    const u=Math.hypot(random,shared)
    return {A,B,noise,area:A*B,error:a*p.width!+b*p.length!+a*b,random,shared,u}
  }
  return {total,k,bias,sigma,cal,target,at,now:at(k),limit:bias*(p.length!+p.width!+bias)}
}
function stops(n:number){
  return [stop('start','开始','Start',0),...(n>1?[stop('first','第 1 次','First',6/n)]:[]),
    ...(n>3?[stop('half','过半','Halfway',6*Math.ceil(n/2)/n)]:[]),stop('end','最后','Last',6)]
}

export const errors:Collection={
  longrun:lab({
    cue:/计算物理|辛积分|辛欧拉|保辛算法|辛算法|蒙特卡罗(?:积分|法|模拟|估计)?|蒙特卡洛|monte carlo(?: integration)?|symplectic (?:integrat|euler)|computational physics/i,
    title:['辛积分与蒙特卡罗误差','Symplectic integration and Monte Carlo error'],
    why:['第 1 步更接近真值，走 2000 步还会更好吗？换成随机抽样，多抽 1 个点就一定更准吗？','Does a more accurate first step give a better energy at step 2000? In random sampling, must one more point improve the estimate?'],
    controls:[pick('method','方法','Method',[['振子积分','Oscillator'],['蒙特卡罗','Monte Carlo']]),
      domain(ctl('step','步长 ωΔt','Step ωΔt',.05,1.5,.8,.05),1e-6,1.999999,'oscillatory symplectic Euler branch requires 0 < ωΔt < 2'),
      amount,seed],
    duration:6,primary:'steps',compare:p=>p.method?{...p,seed:p.seed===43?17:43}:{...p,step:p.step===.2?.8:.2},
    fields:[['sym','辛欧拉能量比','Symplectic E/E₀','',8],['rk','RK4 能量比','RK4 E/E₀','',8],
      ['modified','辛欧拉修正量','Modified invariant','',8],['step','步数或点数','Steps or samples','',0],
      ['estimate','π 的估计','Estimate of π','',7],['se','理论标准误','Theoretical SE','',7],['count','圆内点数','Inside','',0]],
    data:(p,t)=>{const a=longRun(p,t),b=a.now
      return p.method?['—','—','—',a.k,a.estimate(a.k)??'—',a.k?a.se(a.k):'—',a.hits(a.k)]:
        [b.energy,b.rk||'10^('+digits(b.log10,6)+')',b.modified,a.k,'—','—','—']},
    inline:['sym','rk','step','estimate','se','count'],marks:p=>stops(p.steps!),
    frame:(p,t)=>'n = '+idx(p.steps!,t),
    hint:['从第 1 步拖到末尾，比较能量。切到蒙特卡罗，固定点数换种子，比较估计值和标准误。','Scrub from one step to the end. For Monte Carlo change the seed at fixed sample size and compare estimate and standard error.'],
    note:(p,_t,zh)=>p.method?(zh?'命中率乘 4 估计 π。独立抽样标准误按 1/√n 降低，单条曲线仍会走远、再靠近。':'Four times the hit rate estimates π. The independent-sample SE falls as 1/√n even as one path wanders.'):
      (zh?'辛欧拉精确保留一个修正量，真实能量比在界内振荡。这里 RK4 每步略损失能量，长期会积累。':'Symplectic Euler preserves a modified quantity. Physical energy stays in a band. Here RK4 loses some energy on each step.'),
    assume:['单位简谐振子从 x=1、v=0 开始。先更新速度的辛欧拉与经典 RK4 固定步长。另一图独立均匀采单位方形，标准误用已知 π 核对。','Unit oscillator starts at x=1, v=0. Fixed-step kick-first symplectic Euler versus classical RK4. Independent uniform square sampling in a separate panel. Known π for theoretical SE.'],
    caption:['长序列蓝点按步抽取。蒙特卡罗散点最多显示前 300 个，计数包含全部。','Long runs show sampled steps. Monte Carlo shows the first 300 dots but counts them all.'],
    math:[tex`v'=v-hx,\quad x'=x+hv',\quad x^2+v^2-hxv=1`,tex`E_{n+1}^{RK4}/E_n^{RK4}=1-h^6/72+h^8/576`,
      tex`\hat\pi=4K/n,\quad \sigma_{\hat\pi}=\sqrt{\pi(4-\pi)/n}`],
    source:'Rochester, Symplectic integrators, lecture 7 · US Naval Academy, estimating π',
  }),
  uncertainty:lab({
    cue:/测量(?:误差|不确定度)|(?:误差|不确定度)(?:的)?(?:合成|传递|传播)|系统误差|随机误差|不确定度评定|measurement (?:error|uncertainty)|propagation of (?:error|uncertaint)|uncertainty propagation|systematic error/i,
    title:['测量误差与不确定度传递','Measurement error and uncertainty propagation'],
    why:['一把尺每次都多读 1 mm，量 100 次会把它抵消吗？长和宽都用这把尺，面积的不确定度怎么算？','A ruler reads 1 mm high every time. Will 100 repeats fix it? How does a shared calibration affect area uncertainty?'],
    controls:[
      domain(ctl('length','真实长度','True length',50,200,100,1,'mm'),.001,1e7,'positive dimension in mm'),
      domain(ctl('width','真实宽度','True width',20,100,50,1,'mm'),.001,1e7,'positive dimension in mm'),
      domain(ctl('bias','固定零点偏差','Fixed zero offset',-3,3,1,.1,'mm'),-1000,1000),
      domain(ctl('sigma','单次随机标准差','Single-reading SD',0,2,.5,.1,'mm'),0,1000,'nonnegative standard deviation'),
      domain(ctl('calibration','校准标准不确定度','Calibration standard uncertainty',0,1,.25,.05,'mm'),0,1000,'nonnegative uncertainty'),
      domain(ctl('repeats','重复次数','Repeats',1,200,100,1,'',true),1,100000,'positive whole count up to 100000 per series'),seed,
      pick('correct','已知偏差','Known bias',[['保留','Retain'],['扣除','Subtract']]),
      pick('independent','校准误差','Calibration',[['同一把尺','Shared'],['相互独立','Independent']])],
    constraints:(p,zh)=>!linearRange(p)?
      [zh?'对这把尺，长和宽都要大于剩余偏差的绝对值加上较大标准差的 5 倍，才能用这里的一阶近似。':'The linear approximation requires dimensions large compared with offset and uncertainty. Use lengths above |remaining offset| + 5 max(σ, u_cal) here.']:[],
    duration:6,primary:'correct',compare:p=>p.correct&&!linearRange({...p,correct:0})?{...p,independent:1-p.independent!}:{...p,correct:1-p.correct!},
    fields:[['error','面积偏差','Area error','mm²',7],['random','随机分量','Random component','mm²',7],
      ['shared','校准分量','Calibration component','mm²',7],['combined','合成标准不确定度','Combined uncertainty','mm²',7],
      ['length','长的均值','Mean length','mm',7],['width','宽的均值','Mean width','mm',7],['area','两均值的积','Product','mm²',7]],
    data:(p,t)=>{const b=measuring(p,t).now
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- kept verbatim reference numerical code
      return b?[b.error,b.random,b.shared,b.u,b.A,b.B,b.area]:Array(7).fill('—')},
    inline:['error','random','shared','combined'],marks:p=>stops(p.repeats!),frame:(p,t)=>'n = '+idx(p.repeats!,t),
    hint:['同一批读数先保留、再扣掉已知偏差。拖点增加次数，再把校准从共用改成独立。','Keep the same readings and subtract the known offset. Drag to increase repeats, then compare shared and independent calibration.'],
    note:(_p,_t,zh)=>zh?'增加次数会减小独立随机分量。已知偏差要单独修正。剩余校准不确定度不会随重复次数消失，同一把尺还带来协方差项。':'Averaging reduces independent noise. Correct the known bias separately. Residual calibration uncertainty persists, and a shared ruler adds covariance.',
    assume:['模拟长、宽各 n 次，独立正态读数噪声的标准差已知。固定偏差另算。剩余校准量完全相关或相互独立，一阶传播。未扣偏差时展示分量，不作覆盖区间。','Independent Gaussian reading errors with known SD. Fixed offset shown separately. Residual calibration errors shared or independent. First-order propagation, no coverage claim for uncorrected values.'],
    caption:['已知偏差与校准标准不确定度分开。虚线为无随机噪声时的面积偏差。','Known bias separated from calibration uncertainty. Dashed line gives area error without random noise.'],
    math:[tex`S=AB,\quad u_r^2=(A^2+B^2)\sigma^2/n`,tex`u_S^2=u_r^2+(A^2+B^2+2\rho AB)u_c^2,\quad\rho\in\{0,1\}`],
    source:'NIST Technical Note 1297, section 5 and Appendix A',
  }),
}
