import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {clamp,ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {inference} from './limits-stat.js'

// M13. a 处把图上的值单独抬高 1。去心邻域内的偏差上确界是 δ(2|a|+δ)，端点不取。
// 若区间太宽，取界外、仍在开区间内的中点做证据。用增量式避免相近平方数相减。
export function punctured(p:Params,t:number){
  const a=p.at!,e=p.epsilon!,d=p.delta!,m=Math.abs(a),cap=d*(2*m+d)
  const best=e/(Math.sqrt(m*m+e)+m)
  const works=cap<=e*(1+Number.EPSILON*2)
  const distance=(a<0?-1:1)*(works?d*.85:(d+best)/2)*clamp(t/3)
  return {a,e,d,best,works,cap,h:distance,error:distance*(2*a+distance),x:a+distance,L:a*a}
}
const checkBand=(p:Params,t:number,zh:boolean)=>{
  const a=punctured(p,t)
  if(t<3)return zh?'开区间不包括两个端点，也不用检查空心的中心。':'The endpoints and the punctured center are excluded.'
  return a.works?(zh?'误差的上界不超过 ε。只在边界才可能取到上界，区间里每一点都过关。':'The upper bound is at most ε and is not attained inside the open interval.'):
    (zh?`取 x = ${fmt(a.x,8)}。横向距离小于 δ，纵向误差却大于 ε。`:`At x = ${fmt(a.x,8)}, the horizontal gap is below δ but the error exceeds ε.`)
}

// M14. 小 n 直接加。大 n 用 Euler–Maclaurin 的尾项，n≥64 时首个省略项 < 7×10⁻¹⁸。
// 块和直接对两个尾项相减，避免把极小的尾差当成 0。
const invTail=(n:number)=>{
  const r=1/n,z=r*r
  return r-z/2+r*z*(1/6+z*(-1/30+z*(1/42-z/30)))
}
export function sumsAt(n:number){
  if(n<64){
    let h=0,s=0
    for(let i=1;i<=n;i++){h+=1/i;s+=1/(i*i)}
    return {h,s}
  }
  const z=1/(n*n)
  return {h:Math.log(n)+.5772156649015329+.5/n+z*(-1/12+z*(1/120+z*(-1/252+z/240))),s:Math.PI**2/6-invTail(n)}
}
export function seriesAt(p:Params,t:number){
  const n=Math.max(1,Math.round(p.count!**clamp(t/6)))
  const a=sumsAt(n),b=sumsAt(2*n)
  return {n,...a,bh:b.h-a.h,bs:n<64?b.s-a.s:invTail(n)-invTail(2*n)}
}
const seriesTime=(n:number,k:number)=>6*Math.log(k)/Math.log(n)

// M15. 令 u=x 或 u=x²，A(x)=∫₀ᵘ(1+s)ds。把带符号面积的变化与上限的移动分开。
export function accumulation(p:Params,t:number){
  const x=p.span!*(t/3-1),u=p.square?x*x:x,dx=p.square?2*x:1
  return {x,u,dx,height:1+u,area:u+u*u/2,rate:(1+u)*dx}
}
export const models:Collection={
  epsilon:lab({
    title:['极限的 ε-δ 定义','Epsilon-delta definition of a limit'],
    cue:/函数极限|极限的?(?:定义|严格定义|证明|怎么|是|$)|(?:ε|ϵ|epsilon)[\s,，-]*(?:δ|delta)|definition of (?:a |the )?limit|limit of a function/i,
    why:['故意改掉中心那一点的值，函数靠近这里时的极限也会跟着变吗？','If one changes the value at the center, must the limit change too?'],
    controls:[domain(ctl('at','中心 a','Center a',-2,2,1,.1),-1000,1000),
      domain(ctl('epsilon','容许误差 ε','Tolerance ε',.05,2,.44,.01),1e-6,1e4,'strictly positive error tolerance'),
      domain(ctl('delta','试一个 δ','Trial δ',.01,.8,.3,.01),1e-8,1e3,'strictly positive radius')],
    duration:3,compare:['delta',.2,.3],inline:['err'],
    fields:[['bound','误差上确界','Least upper bound','',8],['check','所有点满足','All points pass'],['trial','试点距离','Trial distance','',8],['err','试点误差','Trial error','',8]],
    data:(p,t,zh)=>{const a=punctured(p,t);return [a.cap,t<3?'—':a.works?(zh?'是':'Yes'):(zh?'否':'No'),Math.abs(a.h),a.h?a.error:'—']},
    marks:()=>[stop('start','去掉中心','Puncture',0),stop('try','检查整个区间','Test interval',3)],
    hint:['拖两条竖线收窄或放宽 δ，看能不能找出一个越界点。','Drag either vertical edge for δ. Can you find a point outside the band?'],
    note:checkBand,feedback:checkBand,
    assume:['实数平方函数，单改中心值为 a²＋1。横纵坐标以中心和极限为零点，分别缩放。用整个开区间的上界判定。','Real square function except at a, where its value is a²+1. Axes show offsets with separate scales. Check the whole punctured interval.'],
    math:[tex`f(a)=a^2+1,\quad f(x)=x^2\ (x\ne a)`,tex`0<|x-a|<\delta\Rightarrow |f(x)-a^2|<\varepsilon`,tex`\sup |f(x)-a^2|=\delta(2|a|+\delta)`],
    source:'OpenStax Calculus 1, 2.5 · The Precise Definition of a Limit',
  }),
  series:lab({
    title:['调和级数与平方倒数级数','Harmonic series and reciprocal squares'],
    cue:/调和级数|级数(?:的?收敛|发散|敛散性)|平方倒数级数|harmonic series|convergence of series|reciprocal squares|p.series test/i,
    why:['两种数列的每一项都趋近 0。为什么一种加起来有限，另一种却没有上限？','Both terms tend to zero. Why can one sum keep growing without bound?'],
    controls:[domain(ctl('count','最后一个 n','Final n',1,128,64,1,'',true),1,1000000000,'positive last index, logarithmic scrub'),
      pick('view','块和或总和','View',[['接下来的 n 项','Next n terms'],['前 n 项','First n terms']])],
    duration:6,compare:['count',1024,64],inline:['block','other','h','s'],
    fields:[['block','接下来 n 项 · 1/k','Block of 1/k','',7],['other','接下来 n 项 · 1/k²','Block of 1/k²','',9],
      ['h','前 n 项 · 1/k','Sum of 1/k','',7],['s','前 n 项 · 1/k²','Sum of 1/k²','',8],['n','当前 n','Current n']],
    data:(p,t)=>{const a=seriesAt(p,t);return [a.bh,a.bs,a.h,a.s,a.n]},
    frame:(p,t)=>'n = '+seriesAt(p,t).n,
    marks:p=>[stop('start','第 1 项','First',0),...[4,16,1024].filter(n=>n<p.count!).map(n=>stop('at'+n,'n = '+n,'n = '+n,seriesTime(p.count!,n))),stop('end','指定项','Last',6)],
    hint:['沿曲线拖动 n。切换总和与每次翻倍多加的那一块。','Scrub n. Switch between partial sums and what each doubling adds.'],
    note:['从 n＋1 加到 2n。调和级数的 n 项每项至少 1/(2n)，合起来至少 1/2。平方倒数这块至多 1/n，按倍数分块，上界是收敛的等比级数。','From n+1 to 2n, n harmonic terms each contribute at least 1/(2n). Reciprocal-square blocks are at most 1/n, a geometric bound when n doubles.'],
    caption:['横轴按对数排。同样的横向距离代表同样的倍数。','Logarithmic n axis. Equal distances mean equal factors.'],
    assume:['正整数 n。每块加第 n＋1 到 2n 项。小指标直接相加，64 起用欧拉–麦克劳林尾项。','Positive integer n. Blocks n+1 through 2n. Direct small sums, Euler–Maclaurin tails from 64.'],
    math:[tex`\sum_{k=n+1}^{2n}\tfrac1k\ge\tfrac12`,tex`\sum_{k=n+1}^{2n}\tfrac1{k^2}\le\tfrac1n`],
    source:'OpenStax Calculus 2, 5.3 · Divergence and Integral Tests · NIST DLMF 2.10',
  }),
  movinglimit:lab({
    title:['微积分基本定理与链式法则','Fundamental theorem of calculus and the chain rule'],
    cue:/微积分基本定理|变上限积分|积分上限函数|链式法则|fundamental theorem of calculus|chain rule/i,
    why:['积分上限是 x²。x 从 −1 往右走时，曲线在横轴上方，面积也一定增加吗？','The upper limit is x². As x increases from −1, does a positive integrand guarantee growing area?'],
    controls:[domain(ctl('span','横轴半宽','Half-span',1,4,2,.1),.01,100,'positive half-span'),
      pick('square','上限 u','Upper limit',[['x','x'],['x²','x²']],1)],
    duration:6,compare:['square',0,1],inline:['area','rate','height','speed','x'],
    fields:[['rate','面积对 x 的导数','Area derivative','',5],['area','带符号面积','Signed area','',5],['height','上限处高度','Height at limit'],['speed','上限对 x 的导数','Limit derivative'],['x','横坐标','x']],
    data:(p,t)=>{const a=accumulation(p,t);return [a.rate,a.area,a.height,a.dx,a.x]},
    marks:p=>[stop('start','最左','Left',0),...(p.span!>1?[stop('left','x = −1','x = −1',3-3/p.span!)]:[]),
      stop('zero','x = 0','x = 0',3),...(p.span!>1?[stop('right','x = 1','x = 1',3+3/p.span!)]:[]),stop('end','最右','Right',6)],
    frame:(p,t)=>'x = '+fmt(accumulation(p,t).x,5),
    hint:['拖下图的点，看上图积分的右端往哪边走。','Drag the lower point. Track the moving bound in the upper plot.'],
    note:['先读上限处的函数高度，再乘上限随 x 变化的速度。上限往回走，速度就是负的。','Multiply the integrand at the moving bound by the speed of that bound. When it moves backward, its speed is negative.'],
    assume:['上图为直线 1＋s，下图为从 0 到 u 的带符号积分。取 u＝x 或 x²，坐标无量纲。','Top, 1+s. Bottom, signed integral from 0 to u. The bound u is x or x². Dimensionless.'],
    math:[tex`A(x)=\int_0^{u(x)}(1+s)\,ds=u+u^2/2`,tex`A'(x)=(1+u(x))\,u'(x)`],
    source:'OpenStax Calculus 1, 5.3 and 3.6 · Fundamental Theorem and Chain Rule',
  }),
  ...inference,
}
