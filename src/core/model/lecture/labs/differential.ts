import { cosRad,sinRad } from '../physics/angles.js'
import { domain } from '../physics/controls.js'
import type {Collection} from './definitions.js'
import { vectors } from './differential-fields.js'
import { ctl,fmt,lab,type Params,stop,tex } from './lab-kit.js'

// M01. x − y 的差按一阶线性方程变化。只画初值以后 4 个横坐标单位。
export function solution(p:Params,t:number) {
  const k=p.k!,x=p.x!+t,delta=p.y!-p.x!
  const y=p.y!+t+(delta+1/k)*Math.expm1(-k*t)
  const turn=delta>0?Math.log1p(k*delta)/k:undefined
  return {x,y,slope:t===turn?0:k*(x-y),turn}
}

// M02. 按 u = ωt 求初值 x(0)=A, x'(0)=0 的解析解。
// 过阻尼用有理化慢根和 expm1，避免近临界的相消和大双曲函数溢出。
export function response(p:Params,t:number){
  const z=p.zeta!,u=p.omega!*t,A=p.amplitude!,w=p.omega!
  let s:number,c:number
  let cross:number|undefined
  if(z<1){
    const q=Math.sqrt((1-z)*(1+z)),f=Math.exp(-z*u)
    s=f*sinRad(q*u)/q
    c=f*cosRad(q*u)
    if(A!==0)cross=(Math.PI-Math.acos(z))/(q*w)
  }else if(z===1){
    c=Math.exp(-u)
    s=u*c
  }else{
    const q=Math.sqrt((z-1)*(z+1)),f=Math.exp(-u/(z+q))
    s=-f*Math.expm1(-2*q*u)/(2*q)
    c=f*(1+Math.exp(-2*q*u))/2
  }
  return {x:t===cross?0:A*(c+z*s),v:-A*w*s,cross}
}
export const regime=(z:number,zh:boolean)=>z===0?(zh?'无阻尼':'Undamped'):z<1?(zh?'欠阻尼':'Underdamped'):
  z>1?(zh?'过阻尼':'Overdamped'):(zh?'临界阻尼':'Critical damping')
const dampingNote=(p:Params,t:number,zh:boolean)=>{
  const a=response(p,t)
  if(!p.amplitude)return zh?'初始位移和速度都为 0，保持静止。':'Zero displacement and speed give the rest solution.'
  if(a.cross!==undefined&&t>=a.cross)return zh?'已经越过平衡位置。经过 0 的瞬间，速度可以不为 0。':'It crossed equilibrium. Speed need not be zero at the crossing.'
  return zh?'看同一时刻还差多远。只比较这次从静止松手的解。':'Compare distances at the same time for this release from rest.'
}
export const models:Collection={
  slopes:lab({
    inline:['slope'],
    cue:/方向场|斜率场|初值问题|一阶(?:线性)?常微分方程|常微分方程(?:怎么|是|$)|slope field|direction field|initial value problem|ordinary differential equation/i,
    title:['方向场与初值问题','Direction field and initial value problem'],
    why:['每个位置的短线都定好了，为什么还能有好几条解曲线？','Every position has its slope. How can more than one solution fit?'],
    controls:[...['x','y'].map((k,i)=>domain(ctl(k,'初始 '+k,'Initial '+k,-3,3,i?1:0,.1),-100,100)),
      domain(ctl('k','斜率系数','Slope factor',.1,3,1,.1),.001,100,'positive coefficient in this stable family')],
    duration:4,compare:['y',-1,1],
    fields:[['y','当前 y','Current y','',5],['x','当前 x','Current x'],['slope','此处斜率','Slope','',5]],
    data:(p,t)=>{const a=solution(p,t);return [a.y,a.x,a.slope]},
    marks:p=>{const {turn}=solution(p,0)
      return [stop('start','初值','Initial point',0),...(turn&&turn<4?[stop('flat','水平切线','Horizontal',turn)]:[]),stop('end','向右 4 格','Advance 4',4)]},
    frame:(p,t)=>'x = '+fmt(p.x!+t),
    hint:['沿任一方向拖空心起点。看同一片短线怎样容纳别的解。','Drag the open starting point in either direction. The field stays the same.'],
    note:['短线给出当前位置的斜率。经过一个指定起点，才选出这条解。','The short strokes give local slopes. An initial point selects this particular solution.'],
    assume:['无量纲，一阶线性常微分方程（ODE），k 为正常数。横坐标向右推进 4，纵坐标用解析解计算。','Dimensionless linear ODE with positive constant k. Advance x by four units and evaluate the exact solution.'],
    math:[tex`y'=k(x-y)`,tex`y=x-\tfrac1k+(y_0-x_0+\tfrac1k)e^{-k(x-x_0)}`],
    source:'OpenStax Calculus 2, 4.2 · Direction Fields',
  }),
  damping:lab({
    inline:['state','x','v'],
    cue:/(?:三种|不同)阻尼|欠阻尼|过阻尼|临界阻尼|阻尼(?:比|振动|振子)|二阶(?:线性)?(?:常)?微分方程|damped oscill|underdamp|overdamp|critical(?:ly)? damp|second.order (?:linear )?(?:ODE|differential equation)/i,
    title:['欠阻尼、临界阻尼与过阻尼','Damped oscillator and critical damping'],
    why:['从同样的位置静止松手，阻尼越大，回到平衡附近就越快吗？','Released from rest at the same position, does more damping always mean a faster return?'],
    controls:[domain(ctl('zeta','阻尼比 ζ','Damping ratio',0,3,1,.05),0,100,'passive damping ratio'),
      domain(ctl('omega','固有角频率','Natural angular frequency',.5,8,2,.1,'rad/s'),.01,1000),
      domain(ctl('amplitude','初始位移','Initial displacement',-3,3,1,.1,'m'),-10000,10000)],
    duration:p=>10/p.omega!,compare:['zeta',2,1],
    fields:[['x','位移','Displacement','m',5],['v','速度','Velocity','m/s',5],['time','时间','Time','s'],['state','类型','Regime']],
    data:(p,t,zh)=>{const a=response(p,t);return[a.x,a.v,t,regime(p.zeta!,zh)]},
    marks:(p,e)=>{const {cross}=response(p,0)
      return [stop('start','静止松手','Release',0),stop('look','同一时刻','Compare',4/p.omega!),
        ...(cross&&cross<e?[stop('cross','首次过零','First zero',cross)]:[]),stop('end','观察末尾','End',e)].sort((a,b)=>a.t-b.t)},
    hint:['点下面的阻尼比，或沿曲线拖动时刻。看经过 0 和留在 0 附近差在哪。','Select a damping ratio or scrub the curve. Compare passing through zero with remaining near it.'],
    note:dampingNote,feedback:dampingNote,
    assume:['线性自由振动，初速度 0，恒定非负阻尼比。无驱动。观察到固有角频率乘时间为 10。','Linear unforced motion from rest. Constant nonnegative damping ratio. Observe through ten units of normalized time.'],
    math:[tex`x''+2\zeta\omega_0 x'+\omega_0^2 x=0`,tex`x(0)=A,\quad x'(0)=0`],
    source:'OpenStax Calculus 3 · Applications of Second-Order Differential Equations, free damped motion',
  }),
  ...vectors,
}
