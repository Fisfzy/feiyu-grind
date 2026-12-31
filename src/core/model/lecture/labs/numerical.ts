import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {optimize} from './numerical-opt.js'
import {discretization} from './numerical-step.js'

export const cubic=(x:number)=>x*x*x-2*x+2
export const slope=(x:number)=>3*x*x-2
export const roundAt=(n:number,t:number)=>Math.floor(n*t/6+1e-10)
export function rootTrace(p:Params,t:number){
  const bisect=!!p.bisect
  let lo=p.lo!,hi=p.hi!,x=bisect?(lo+hi)/2:p.x!,issue=''
  if(bisect){
    if(lo>=hi)issue='order'
    else if(cubic(lo)===0)x=lo
    else if(cubic(hi)===0)x=hi
    else if(cubic(lo)*cubic(hi)>0)issue='sign'
  }
  const rows=[{lo,hi,x,y:cubic(x)}]
  const steps=roundAt(p.steps!,t)
  for(let i=0;i<steps&&!issue;i++){
    const y=cubic(x),d=slope(x)
    if(y===0)break
    if(bisect){
      if(cubic(lo)*y<0)hi=x
      else lo=x
      const next=(lo+hi)/2
      if(next===x||next===lo||next===hi){issue='precision';break}
      x=next
    }else{
      if(Math.abs(d)<1e-14){issue='flat';break}
      const next=x-y/d
      if(next===x){issue='precision';break}
      x=next
    }
    rows.push({lo,hi,x,y:cubic(x)})
  }
  return {rows,issue,x,y:cubic(x),lo,hi,bisect}
}
export function rootIssue(issue:string,zh:boolean){
  if(issue==='flat')return zh?'导数太接近 0，无法确定切线截距。':'Derivative too close to zero for a tangent intercept.'
  if(issue==='precision')return zh?'已到浮点精度，停止细分。':'Stopped at floating-point resolution.'
  if(issue==='order')return zh?'区间左端必须小于右端。':'The lower end must be below the upper end.'
  if(issue==='sign')return zh?'两端同号，本例不能用二分法夹根。':'Matching signs do not bracket this root.'
  return ''
}

// Runge 特例。Q 是全部节点的首一乘积。1-(1+25x²)P_n 在每个节点为零。
// 对称节点令这个偶多项式为 Q 的倍数，在 i/5 处归一成 1。成对相乘避开病态线性方程组。
export const rungeFn=(x:number)=>1/(1+25*x*x)
export function interpolant(n:number,cheb:boolean){
  const positive=Array.from({length:Math.ceil(n/2)},(_,i)=>cheb?Math.cos(Math.PI*i/n):1-2*i/n)
  const nodes=positive.map(x=>-x).concat(n%2?[]:[0],positive.slice().reverse())
  const evalAt=(x:number)=>{
    const q=x*x
    let error=n%2?1:-25*q
    for(const u of positive)error*=(u*u-q)/(u*u+.04)
    return (1-error)*rungeFn(x)
  }
  // 同一批采样另做复合梯形求积，不把插值曲线与折线下面积混为一谈。
  let trapezoid=0
  for(let i=1;i<=n;i++){
    const l=nodes[i-1]!,r=nodes[i]!
    trapezoid+=(r-l)*(rungeFn(l)+rungeFn(r))/2
  }
  return {nodes,evalAt,trapezoid}
}
export function interpolation(p:Params,t:number){
  const degree=p.degree!,a=interpolant(degree,!!p.cheb),x=p.x!,value=a.evalAt(x)
  return {...a,degree,value,truth:rungeFn(x),error:Math.abs(value-rungeFn(x)),shown:roundAt(degree,t),integral:2*Math.atan(5)/5}
}
const bounded=(key:string,zh:string,en:string,n:number)=>domain(ctl(key,zh,en,-3,3,n,.05),-1e4,1e4)
export const models:Collection={
  newtonroot:lab({
    cue:/^(?:讲讲)?求根(?:怎么回事)?$|牛顿(?:迭代|求根|法求根|拉夫逊)|二分(?:法求根|求根)|求根法|方程求根|牛顿法(?!则)|二分法(?!则|查找|搜索)|Newton.?Raphson|Newton.?s method|bisection method|root finding/i,
    title:['牛顿求根与二分法','Newton’s method and bisection method'],
    why:['函数光滑，切线也画得出来。牛顿法就一定会越走越靠近根吗？','The curve is smooth and the tangents exist. Does Newton iteration always approach a root?'],
    controls:[pick('bisect','方法','Method',[['牛顿法','Newton'],['二分法','Bisection']]),bounded('x','牛顿起点','Newton start',0),
      bounded('lo','左端','Lower endpoint',-2),bounded('hi','右端','Upper endpoint',0),
      domain(ctl('steps','迭代次数','Iterations',1,16,6,1,'',true),1,128)],
    constraints:(p,zh)=>{const msg=rootIssue(rootTrace(p,0).issue,zh);return msg?[msg]:[]},
    compare:p=>p.bisect?{...p,bisect:0}:rootTrace({...p,bisect:1},0).issue?{...p,x:p.x===0?-2:0}:{...p,bisect:1},
    duration:6,
    fields:[['x','近似根','Estimate','',9],['fx','函数值','Function value','',8],['width','区间长度','Width','',7],['step','已迭代','Iterations']],
    data:(p,t,zh)=>{const a=rootTrace(p,t);return a.issue==='order'||a.issue==='sign'?[rootIssue(a.issue,zh),'—','—',0]:[a.x,a.y,p.bisect?a.hi-a.lo:'—',a.rows.length-1]},
    marks:p=>[stop('start','起点','Start',0),...(p.steps!>1?[stop('one','第 1 步','First',6/p.steps!)]:[]),...(p.steps!>2?[stop('two','第 2 步','Second',12/p.steps!)]:[]),stop('end','最后一步','Last',6)],
    frame:(p,t)=>'n = '+(rootTrace(p,t).rows.length-1),
    hint:['拖空心点换牛顿起点。再切到二分法，盯着两端符号和区间宽度。','Drag the open Newton start. Switch to bisection and track endpoint signs and width.'],
    note:(p,t,zh)=>rootIssue(rootTrace(p,t).issue,zh)||(p.bisect?(zh?'保留函数值异号的那一半。区间每轮缩短一半。':'Keep the sign change. The bracket halves with each step.'):
      zh?'切线与横轴的交点给下一次近似。若回到同一个点，后面还会重复。':'Use the tangent intercept as the next iterate. Returning to an earlier point repeats the cycle.'),
    assume:['固定三次多项式。二分法要求端点异号或正好为根。切线过平或浮点数不再变化时明示停止。','Fixed cubic. Bisection needs opposite signs or a root at an endpoint. Stop for a flat tangent or no representable change.'],
    math:[tex`f(x)=x^3-2x+2`,tex`x_{n+1}=x_n-f(x_n)/f'(x_n)`,tex`m=(a+b)/2`],
    source:'Texas A&M · Newton–Raphson method · Stanford Math 114, Bisection Method',
  }),
  runge:lab({
    cue:/Runge\s*现象|龙格现象|龙格效应|^(?:讲讲)?插值(?:怎么回事)?$|多项式插值|拉格朗日插值|切比雪夫节点|数值积分|梯形求积|复合梯形|Runge.?s? phenomenon|polynomial interpolation|Chebyshev (?:nodes|points)|trapezoidal rule|numerical integration/i,
    title:['多项式插值、Runge 现象与数值积分','Polynomial interpolation, Runge phenomenon and quadrature'],
    why:['每一个采样点都穿过了。再加几个点，两个点之间会更贴吗？','The interpolant passes through every sample. Will adding samples improve the gaps?'],
    controls:[pick('cheb','节点','Nodes',[['等距','Equidistant'],['端点加密','Chebyshev']]),
      domain(ctl('degree','次数 n','Degree',1,26,10,1,'',true),1,60,'1 to 60 for finite display of endpoint growth'),ctl('x','探针位置','Probe',-1,1,.95,.01)],
    duration:6,compare:['cheb',1,0],
    fields:[['err','探针绝对误差','Probe error','',7],['value','插值','Interpolant','',6],['true','函数值','Function','',6],['trap','复合梯形','Composite trapezoid','',6],['integral','精确积分','Exact integral','',6]],
    data:(p,t)=>{const a=interpolation(p,t);return[a.error,a.value,a.truth,a.trapezoid,a.integral]},
    marks:()=>[stop('start','取样','Sample',0),stop('middle','展开折线','Trace chords',3),stop('end','对照插值','Interpolant',6)],
    hint:['把探针拖到靠近端点的位置。改次数或节点分布。灰色折线下的梯形面积单独计算。','Drag near an endpoint. Change degree or spacing. The gray chords give a separate trapezoid area.'],
    note:['等距高次插值靠近端点时可能剧烈摆动。复合梯形只在邻点间连直线，两种误差要分开看。','High-degree equidistant interpolation can swing near endpoints. Trapezoids join neighboring points linearly and have a different error.'],
    assume:['区间 [−1,1]，n+1 个等距点或切比雪夫极值点。使用此函数的对称节点乘积式，极端幅值时纵轴作带符号的对数压缩。','On [−1,1], n+1 equal points or Chebyshev extrema. Symmetric node product for this function. Signed log display for large excursions.'],
    math:[tex`f(x)=1/(1+25x^2)`,tex`x_j=\cos(j\pi/n)`,tex`T=\sum_j (x_{j+1}-x_j)(f_j+f_{j+1})/2`,tex`I=2\arctan(5)/5`],
    source:'Driscoll & Braun · FNC, Stability of polynomial interpolation · Colorado, Interpolating Quadrature',inline:['err','value','true'],
  }),
  ...discretization,
  ...optimize,
}
