import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {discrete} from './dynamics-map.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

// M27. 画面在 t=4 时到达题给的观察时刻。极小的尾部始终从对数计算。
export const positive=(log:number)=>{
  const n=log/Math.LN10
  if(n < -1e10)return '10^('+n.toExponential(4)+')'
  if(n<-4||n>5)return Math.exp((n-Math.floor(n))*Math.LN10).toPrecision(4)+'e'+Math.floor(n)
  return String(Number(Math.exp(log).toPrecision(5)))
}
export function kernel(p:Params,t:number){
  const x=p.x!,time=p.timepoint!*t/4,D=p.kappa!,s=4*D*time
  const relative=(u:number)=>s>0?Math.exp(-u*u/s):0
  const logpeak=time>0?-.5*Math.log(Math.PI*s):0
  const density=s>0?positive(logpeak-x*x/s):x===0?'δ':'0'
  const ratio=s>0?positive(Math.log(100)-x*x/s):'—'
  return {x,time,density,ratio,relative,sigma:Math.sqrt(s/2),peakAt:x*x/(2*D),logpeak}
}
export function membrane(p:Params,t:number){
  const a=p.wave?p.amp!:0,period=Math.SQRT2/p.speed!,q=t%4===0?0:a*Math.sin(Math.PI*t/4)
  const base=(x:number,y:number)=>x*(1-x)-y*(1-y)
  const u=(x:number,y:number)=>base(x,y)+(x===1||y===1?0:q*Math.sin(Math.PI*x)*Math.sin(Math.PI*y))
  return {period,time:t*period/8,u,base,q,z:u(p.x!,p.y!)}
}

// M29. 在 log(x),log(y) 上做 RK4，指数还原后保持种群为正。双稳态用解析解。
export const direction=(double:boolean,x:number,y:number)=>double?[(x-1)*(1-(x-1)**2),1-y] as const:[x*(1-y),y*(x-1)] as const
export const invariant=(x:number,y:number)=>x+y-Math.log(x)-Math.log(y)
export function portrait(p:Params,t:number){
  const x0=p.x!,y0=p.y!,double=!!p.double,points=[[x0,y0] as const]
  let a=Math.log(x0),b=Math.log(y0)
  const f=(x:number,y:number)=>[1-Math.exp(y),Math.exp(x)-1] as const
  const n=Math.ceil(t*96)
  for(let i=1;i<=n;i++){
    const u=Math.min(t,i/96),dt=u-(i-1)/96
    if(double){
      const d=x0-1,r=Math.exp(-2*u)
      points.push([1+d/Math.sqrt(r+d*d*(1-r)),1+(y0-1)*Math.exp(-u)])
    }else{
      const [k,l]=f(a,b),[m,r]=f(a+dt*k/2,b+dt*l/2),[v,w]=f(a+dt*m/2,b+dt*r/2),[c,d]=f(a+dt*v,b+dt*w)
      a+=dt*(k+2*m+2*v+c)/6
      b+=dt*(l+2*r+2*w+d)/6
      points.push([Math.exp(a),Math.exp(b)])
    }
  }
  const [x,y]=points.at(-1)!,drift=invariant(x,y)-invariant(x0,y0)
  return {x,y,points,drift,rate:direction(double,x,y)}
}
export const models:Collection={
  heatkernel:lab({
    cue:/热方程|热传导方程|导热方程|热核(?:函数|解|怎么|$)|扩散方程|heat (?:conduction )?(?:equation|kernel)|diffusion equation/i,
    title:['热方程与热核','Heat equation and heat kernel'],
    why:['原点瞬间放出 1 J 热量，隔一段距离要等多久才开始升温？','Release 1 J at the origin. How long does it take a point some distance away to begin to warm?'],
    controls:[domain(ctl('kappa','热扩散率 κ','Diffusivity',.1,3,1,.05,'m²/s'),1e-9,1e6,'positive diffusivity'),
      domain(ctl('x','探测位置','Probe',-4,4,2,.1,'m'),-1e6,1e6),domain(ctl('timepoint','观察时刻 T','Observe at T',.01,4,1,.01,'s'),1e-7,1e8,'positive time after the pulse')],
    compare:['kappa',.5,1],duration:8,
    fields:[['ratio','与中心之比','Relative to center','%',3],['density','探测点热量密度','Energy density','J/m'],['seconds','时间','Time','s',6],['total','全线热量','Total heat','J']],
    data:(p,t)=>{const a=kernel(p,t);return [a.ratio,a.density,a.time,1]},
    marks:p=>{const u=kernel(p,0).peakAt*4/p.timepoint!
      return [stop('start','脉冲','Pulse',0),stop('early','T 的 1%','1% of T',.04),stop('watch','观察时刻 T','Time T',4),
        ...(u>0&&u<8&&u!==4?[stop('peak','此处最热','Local peak',u)]:[]),stop('end','2T','Twice T',8)].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>fmt(kernel(p,t).time,7)+' s',
    // 极小尾部不能让预测尺将严格正数判成精确的 0，因此只读数，不用百分尺评分。
    hint:['横拖空心探针。先看刚放热的瞬间，再停在 T 的 1%，读探针旁边的科学记数。','Slide the open probe. Compare the pulse with 1% of T and read the small value in scientific notation.'],
    note:(_p,t,zh)=>!t?(zh?'箭头只表示点源的总量。':'The spike represents total input only.'):
      zh?'指数函数在有限位置严格为正。小到画不出高度，仍有热量。':'The exponential is positive at every finite position, even below a pixel.',
    assume:['无限均匀细杆、无散热、常数 κ，单位长度热容取 1 J/(m·K)。初值是点脉冲，瞬时传遍全线是经典扩散方程的理想化。','Infinite uniform insulated rod with constant κ and line heat capacity 1 J/(m·K). Instantaneous spread of a point pulse is an idealization of classical diffusion.'],
    math:[tex`u_t=\kappa u_{xx}`,tex`u(x,t)=\frac{e^{-x^2/(4\kappa t)}}{\sqrt{4\pi\kappa t}},\quad t>0`],
    source:'Ivrii · Partial Differential Equations, 3.1 · Heat equation on the line',inline:['density','ratio','seconds','total'],
  }),
  membrane:lab({
    cue:/拉普拉斯方程|调和函数|极值原理|最大值原理|波动方程|方膜振动|Laplace(?:'s)? equation|harmonic functions?|maximum principle|wave equation|vibrating membrane/i,
    title:['拉普拉斯方程与波动方程','Laplace equation and wave equation'],
    why:['边缘最高处是 0.25。中心能更高吗？保持边缘不动，比较静止和振动两种解。','The highest edge point is 0.25. Can the center rise above it? Hold the boundary fixed and compare static and vibrating solutions.'],
    controls:[pick('wave','方程','Equation',[['调和','Laplace'],['波动','Wave']]),ctl('x','横坐标','Probe x',0,1,.5,.01),ctl('y','纵坐标','Probe y',0,1,.5,.01),
      domain(ctl('amp','波幅 A','Amplitude',0,1,.5,.05),0,100),domain(ctl('speed','波速 c','Wave speed',.1,5,1,.1),1e-6,1e6,'positive speed')],
    duration:8,compare:['wave',1,0],
    fields:[['z','探针高度','Probe height','',5],['edge','边界最大值','Edge maximum'],['center','中心高度','Center height'],['elapsed','无量纲时间','Scaled time','',5]],
    data:(p,t)=>{const a=membrane(p,t);return[a.z,.25,a.q,a.time]},
    marks:p=>p.wave?[stop('start','相同起点','Same surface',0),stop('crest','中心最高','Center high',2),stop('zero','回到静态形状','Same shape',4),
      stop('low','中心最低','Center low',6),stop('end','一周期','One cycle',8)]:[stop('start','静止','Still',0),stop('crest','同一时刻','Compare',2),stop('end','仍静止','Unchanged',8)],
    frame:(p,t)=>'t = '+fmt(membrane(p,t).time,5),
    hint:['拖十字看穿过它的横截面，再换成波动方程。边缘一直没动。','Drag the crosshair to inspect a horizontal slice. Switch to the wave equation with the same boundary.'],
    note:(p,_t,zh)=>p.wave?(zh?'波幅大于 0 时，振动解有初速度，静态最大值原理对它不适用。':'The wave starts with nonzero velocity if A is positive. The static maximum principle does not apply.'):
      zh?'水平弯曲与竖直弯曲刚好抵消。边界上限也限制内部。':'Curvatures along the axes cancel. The edge maximum bounds the interior.',
    assume:['无量纲单位正方形，边界固定为 h。静态解满足 Δh=0。波动解满足 uₜₜ=c²Δu，初始形状相同，速度由 A 决定。','Dimensionless unit square with fixed boundary h. The static solution has zero Laplacian. A sets the initial velocity of a wave with the same initial shape.'],
    math:[tex`h=x(1-x)-y(1-y)`,tex`u=h+A\sin(\pi x)\sin(\pi y)\sin(\sqrt2\pi ct)`],
    source:'Ivrii · PDE 7.2, Maximum Principle · Herman, PDE 6.1, Vibrations of Rectangular Membranes',inline:['z','edge','center'],
  }),
  phaseplane:lab({
    cue:/相平面|动力系统.{0,6}相图|相图与稳定性|捕食者.{0,3}(?:猎物|被捕食者)|双稳态|lotka.?volterra|predator.prey|bistabil|phase (?:portrait|plane)/i,
    title:['相平面、捕食者与双稳态','Phase plane, predator–prey and bistability'],
    why:['从平衡点旁边出发，会被吸过去、绕圈，还是分向两边？','Start near equilibrium. Will the path approach, circle around or split to either side?'],
    controls:[pick('double','系统','System',[['捕食与被捕食','Predator–prey'],['双稳态','Bistable']]),
      ...['x','y'].map((key,i)=>domain(ctl(key,'起点 '+key,'Initial '+key,.1,3,i?1:1.6,.05),.001,10,'positive starting coordinates for both systems'))],
    duration:10,compare:['double',1,0],inline:['x','y','rate','orbit'],
    fields:[['x','当前 x','Current x','',6],['y','当前 y','Current y','',6],['rate','横向速度','Horizontal rate','',5],['orbit','守恒量 H','Invariant H','',6]],
    data:(p,t)=>{const a=portrait(p,t);return [a.x,a.y,a.rate[0],p.double?'—':invariant(a.x,a.y)]},
    marks:()=>[stop('start','起点','Start',0),stop('soon','先走 1','After 1',1),stop('middle','走到 5','After 5',5),stop('end','走到 10','After 10',10)],
    frame:(_p,t)=>'t = '+fmt(t),
    hint:['拖空心起点。切到双稳态，让起点在 x = 1 两边各试一次。','Drag the open start. In bistable mode try the two sides of x = 1.'],
    note:(p,_t,zh)=>p.double?(zh?'只有沿 x = 1 才能靠近中间的鞍点。两侧分别靠向 x = 0 和 2。':'Only x = 1 approaches the saddle. The two sides tend to 0 and 2.'):
      zh?'猎物 x 和捕食者 y 保持在 H 的同一条等值线上，中心附近没有吸引。':'Prey x and predators y stay on one H contour. The center does not attract.',
    assume:['两例均无量纲、正初值。捕食模型用对数坐标四阶 RK，每步至多 1/96。双稳态令 d=x−1，取解析解。方向箭头等长。','Positive dimensionless starts. Log-coordinate RK4 with steps ≤ 1/96 for predator–prey. Exact bistable solution with d=x−1. Arrows show direction only.'],
    math:[tex`x'=x(1-y),\ y'=y(x-1)`,tex`H=x+y-\ln(xy)`,tex`d'=d-d^3,\ y'=1-y`],
    source:'University of Florida · Computational Methods for Physics, Lotka–Volterra · UMD Dynamical Systems, Planar Flows',
  }),
  ...discrete,
}
