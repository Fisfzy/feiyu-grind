import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

// M16. 五个固定观测点加一个可移动点。残差始终按同一个 x 的纵向差算。
export function regression(p:Params,t:number){
  const fixed=[-2,-1,0,1,2].map(x=>({x,y:x*x}))
  const dot={x:p.x!,y:p.y!},include=p.include===1&&t>=1
  const rows=include?[...fixed,dot]:fixed,n=rows.length
  const u=rows.reduce((s,q)=>s+q.x,0)/n,v=rows.reduce((s,q)=>s+q.y,0)/n
  let xx=0,xy=0,yy=0
  for(const q of rows){
    xx+=(q.x-u)**2
    xy+=(q.x-u)*(q.y-v)
    yy+=(q.y-v)**2
  }
  const slope=xy/xx,b=v-slope*u,fit=(x:number)=>slope*x+b
  const errors=rows.map(q=>q.y-fit(q.x)),sse=errors.reduce((s,e)=>s+e*e,0)
  return {slope,b,dot,rows,include,fit,errors,sse,r2:1-sse/yy,leverage:include?1/n+(dot.x-u)**2/xx:null}
}

// M17. 从众数两边推精确二项分布，避免阶乘溢出。尾概率直接从右累加。
// n=0、p=0/1 都是单点分布。每次改变条件重新计算，种子只影响抽样，不影响理论概率。
export function binomial(n:number,p:number){
  const mode=Math.floor((n+1)*p),mass=Array<number>(n+1).fill(0)
  if(p===0||p===1||!n)mass[p===1?n:0]=1
  else{
    mass[mode]=1
    for(let k=mode;k>0;k--)mass[k-1]=mass[k]!*k/(n+1-k)*(1-p)/p
    for(let k=mode;k<n;k++)mass[k+1]=mass[k]!*(n-k)/(k+1)*p/(1-p)
    const total=mass.reduce((s,v)=>s+v,0)
    for(let k=0;k<=n;k++)mass[k]=mass[k]!/total
  }
  const tail=Array<number>(n+2).fill(0)
  for(let k=n;k>=0;k--)tail[k]=Math.min(1,tail[k+1]!+mass[k]!)
  tail[0]=1
  return {mass,tail}
}
export function tailTest(p:Params,t:number){
  const k=p.hits!,n=k+p.misses!,h0=p.nullRate!,other=p.alternate!,alpha=p.alpha!
  const base=binomial(n,h0),alt=binomial(n,other)
  const cutoff=base.tail.findIndex(v=>v<=alpha*(1+4*Number.EPSILON))
  const beta=alt.mass.slice(0,cutoff).reduce((s,v)=>s+v,0)
  const type1=base.tail[cutoff]!,type2=Math.min(1,beta)
  // 拒绝域为空等情形才有真的零概率。极小尾部可能比浮点数能表达的还小。
  const tiny1=type1===0&&cutoff<=n&&h0>0,tiny2=type2===0&&cutoff>0&&other<1
  const random=draws(p.seed!),count=Math.round(p.repeats!*t/5)
  let mistakes=0,missed=0
  // 每次只需知道是否跨过临界值。按二项分布的反累积分布抽样，同一均匀数足以决定这一事件。
  for(let j=0;j<count;j++){
    mistakes+=Number(random()<type1)
    missed+=Number(random()<type2)
  }
  const exact=base.mass[k]!,more=base.tail[k+1]!
  // 公平硬币且样本不太大时，把概率还原成同一分母下的整数，能直接数出尾部有几份。
  const denominator=h0===.5&&n<=16?2**n:null
  const counts=denominator?{exact:Math.round(exact*denominator),more:Math.round(more*denominator),denominator}:null
  return {n,k,base,alt,alpha,cutoff,exact,more,counts,value:base.tail[k]!,reject:k>=cutoff,type1,type2,tiny1,tiny2,other,h0,count,mistakes,missed}
}
const observation=(p:Params,t:number,zh:boolean)=>{
  const a=tailTest(p,t)
  if(!a.n)return zh?'还没有试验。没有数据可作拒绝的依据。':'No trials yet. No evidence to reject.'
  if(a.other<=a.h0)return zh?'下排的成功率也在原假设范围里，未拒绝不算第 2 类错误。':'The lower row also satisfies the null. Keeping it is not a type II error.'
  return zh?'上排假定成功率在原假设边界。尾巴回答在这个前提下，出现这么多或更多次成功的概率。下排换一个真实成功率。':'The top tail is the probability of this many successes or more at the null boundary. The bottom row uses a different true rate.'
}
export const inference:Collection={
  leverage:lab({
    title:['线性回归与高杠杆点','Linear regression and leverage'],
    cue:/线性回归|高杠杆点|决定系数|回归残差|残差图|linear regression|regression residual|influential points?|coefficient of determination/i,
    why:['只多放 1 个点，R² 就接近 1。原来那些点也变得像直线了吗？','One extra point pushes R² close to one. Did the original pattern become straight?'],
    controls:[domain(ctl('x','可动点 x','Movable x',-25,25,20,.5),-1e4,1e4),domain(ctl('y','可动点 y','Movable y',-50,50,40,.5),-1e4,1e4),
      pick('include','拟合时','Fit',[['去掉远点','Omit point'],['加入远点','Include point']],1),pick('errors','显示','Plot',[['散点','Data'],['残差','Residuals'],['原来 5 点的残差','Original residuals']])],
    duration:3,compare:['include',0,1],inline:['score','k'],
    fields:[['score','决定系数 R²','R²','',5],['k','斜率','Slope','',5],['b','截距','Intercept'],['sse','残差平方和','Sum of squared residuals'],['h','可动点杠杆值','Movable point leverage']],
    data:(p,t)=>{const a=regression(p,t);return [a.r2,a.slope,a.b,a.sse,a.leverage??'—']},
    marks:()=>[stop('five','原来 5 点','Original five',0),stop('fit','重拟合','Refit',1),stop('end','看每个残差','Check residuals',3)],
    hint:['拖空心点，切到残差图看原来 5 个点是否仍然有规律。','Drag the open point. Read the original five residuals for a pattern.'],
    note:['远处的点可以把直线拉向自己，自己的残差反而不大。还要看其余残差的形状。相关本身也不能说明因果。','A faraway point can pull the fit toward itself while keeping a small residual. Inspect the other residuals. Association alone cannot show cause.'],
    assume:['自拟点，固定 5 点取 x 为 −2 到 2 的整数，y＝x²。带截距的一元最小二乘。残差是实际值减拟合值。','Illustrative data. Five fixed integer x values from −2 to 2, y=x². Ordinary least squares with intercept. Residual is observed minus fitted.'],
    math:[tex`\hat b_1=\frac{\sum(x_i-\bar x)(y_i-\bar y)}{\sum(x_i-\bar x)^2}`,tex`R^2=1-\frac{\sum(y_i-\hat y_i)^2}{\sum(y_i-\bar y)^2}`],
    source:'Penn State STAT 501 · Lessons 4 and 11, residuals and influential points',
  }),
  testtail:lab({
    title:['p 值与两类错误','p-value and type I and II errors'],
    cue:/\bp\s*值|显著性水平|两类错误|第一类错误|第二类错误|二项检验|假设检验|\bp[- ]?values?\b|type (?:i|ii|1|2) error|binomial test|hypothesis testing/i,
    why:['如果原假设成立，这组结果有多罕见？这能直接告诉你原假设为真的概率吗？','How unusual is this result under the null? Does that give the probability that the null is true?'],
    controls:[...['hits','misses'].map((key,i)=>domain(ctl(key,i?'失败次数':'成功次数',i?'Failures':'Successes',0,20,i?1:9,1,'',true),0,2000)),
      ctl('nullRate','原假设上界','Null boundary',0,1,.5,.01),ctl('alternate','另一个真实概率','Other true rate',0,1,.8,.01),
      domain(ctl('alpha','显著性水平 α','Level α',.01,.2,.05,.01),1e-6,.999999,'strictly between zero and one'),
      domain(ctl('repeats','重复组数','Replicates',50,500,100,10,'',true),1,100000),
      domain(ctl('seed','种子','Seed',1,999,17,1,'',true),0,4294967295)],
    compare:['alpha',.1,.05],duration:5,art:['statistics/token'],
    inline:['prob','critical','one','two','exact'],
    fields:[['prob','单侧 p 值','Upper-tail p','',8],['critical','至少成功','Critical count'],['one','第 1 类错误率上界','Size','',6],
      ['two','第 2 类错误率','Type II risk','',6],['false','抽样误拒组数','Sampled false rejections'],['miss','抽样漏掉组数','Sampled misses'],
      ['exact','恰好这么多次的概率','Probability of this exact count','',8]],
    data:(p,t,zh)=>{const a=tailTest(p,t),ok=a.other>a.h0
      return [a.value===0&&a.h0>0?'< 1e−300':a.value,a.cutoff>a.n?(zh?'无拒绝域':'None'):a.cutoff,a.tiny1?'< 1e−300':a.type1,ok?(a.tiny2?'< 1e−300':a.type2):'—',a.mistakes,ok?a.missed:'—',
        a.exact===0&&a.h0>0&&a.h0<1?'< 1e−300':a.exact]},
    frame:(p,t)=>tailTest(p,t).count+' / '+p.repeats,
    marks:()=>[stop('tail','看尾部','Tail',0),stop('half','一半试验','Half',2.5),stop('end','重复完成','Finish',5)],
    hint:['总数不超过 12 时，在开头点柱子换成功次数。往后拖，切换 α，对照误拒和漏掉。','With up to 12 trials, tap a bar at the start to change the count. Scrub forward and vary α to compare errors.'],
    note:observation,feedback:observation,
    caption:['柱高是二项概率。柱子太密时按段相加。只模拟图中列出的错误。','Binomial mass, grouped by interval for dense plots. Only the errors shown are simulated.'],
    assume:['独立等概率试验，单侧检验 H₀ 为成功率不超过给定值。用边界的精确二项右尾作判定。下排只有高于上界才有第 2 类错误。','Independent Bernoulli trials. One-sided test at the upper null boundary using exact binomial tails. Type II error applies only above that boundary.'],
    math:[tex`H_0:q\le q_0,\quad H_1:q>q_0`,tex`p=\sum_{j=k}^n{n\choose j}q_0^j(1-q_0)^{n-j}`,tex`\text{reject if }p\le\alpha`],
    source:'Penn State STAT 504 Lesson 2 · STAT 415 Lesson 10, exact tests and power',
  }),
}
