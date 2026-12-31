import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp, ctl, fmt, lab, pick, stop, tex } from './lab-kit.js'

/** 仅用于小规模课堂抽样。每次从同一种子重算，开区间避免 log(0)。 */
export function draws(seed:number){
  let x=seed
  function uniform(){
    x=(Math.imul(1664525,x)+1013904223)>>>0
    return (x+.5)/4294967296
  }
  for(let j=0;j<16;j++)uniform()
  return uniform
}
const seed=domain(ctl('seed','种子','Seed',1,999,17,1,'',true),0,4294967295,'a 32-bit seed')
export const sizeAt=(t:number,n:number,e=6)=>Math.min(n,Math.floor(n*clamp(t/e)+1e-8))
// 只缓存这一组条件下的前缀数。拖回去直接读同一个前缀，换条件时重新播种。
const prefixes=new WeakMap<Params,{prob:number;seed:number;values:Uint32Array}>()
function counts(p:Params){
  const hit=prefixes.get(p)
  if(hit&&hit.seed===p.seed&&hit.prob===p.chance&&hit.values.length===p.trials!+1)return hit.values
  const sample=draws(p.seed!),values=new Uint32Array(p.trials!+1)
  for(let i=1;i<values.length;i++)values[i]=values[i-1]!+Number(sample()<p.chance!)
  prefixes.set(p,{prob:p.chance!,seed:p.seed!,values})
  return values
}
function coinAt(p:Params,t:number){
  const n=sizeAt(t,p.trials!),series=counts(p),heads=series[n]!
  return {n,heads,last:n>0&&heads>series[n-1]!,rate:n?heads/n:undefined}
}
export function toss(p:Params,t:number){
  const item=coinAt(p,t),series=counts(p)
  return {...item,xs:Array.from({length:item.n},(_,j)=>series[j+1]!/(j+1))}
}

/** 同一个像素列里的极高点和极低点按原顺序保留。最后一次无论如何都画。 */
export function coinTrace(p:Params,t:number,width:number){
  const item=coinAt(p,t),series=counts(p),xs:number[]=[]
  const stride=Math.max(1,Math.ceil(item.n/width))
  for(let lo=1;lo<=item.n;lo+=stride){
    let low=lo,high=lo
    for(let j=lo+1;j<=item.n&&j<lo+stride;j++){
      if(series[j]!/j<series[low]!/low)low=j
      if(series[j]!/j>series[high]!/high)high=j
    }
    xs.push(Math.min(low,high))
    if(high!==low)xs.push(Math.max(low,high))
  }
  if(item.n&&xs.at(-1)!==item.n)xs.push(item.n)
  return {...item,points:xs.map(j=>({j,rate:series[j]!/j}))}
}
export function coverage(p:Params,t:number){
  const U=draws(p.seed!),sigma=2/Math.sqrt(p.sample!),z=[1.645,1.96,2.576][p.level!]!
  const radius=z*sigma,mean=10,n=sizeAt(t,100,7)
  const bars=Array.from({length:n},()=>{
    // 正态总体的样本均值仍服从正态。直接抽它，避免伪造 100 份原始记录。
    const center=mean+sigma*Math.sqrt(-2*Math.log(U()))*Math.cos(2*Math.PI*U())
    return {lo:center-radius,hi:center+radius,center,covers:Math.abs(center-mean)<=radius}
  })
  const count=bars.filter(v=>v.covers).length
  return {n,bars,count,mean,radius,sigma,miss:n-count}
}
export function flagged(p:Params,t:number){
  const real=p.base!*10,other=1000-real
  const yes=real*p.hit!/100,no=other*p.falseRate!/100
  return {real,other,yes,no,all:yes+no,prob:100*yes/(yes+no),phase:Math.min(3,Math.floor(t+1e-9))}
}
export function sampling(p:Params,t:number){
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- kept verbatim reference numerical code
  const u=draws(p.seed!),n=sizeAt(t,120),bins:number[]=Array(10).fill(0),current:number[]=[]
  // 旧课每组占 16 个数。新样本在原 120 组之后成批补齐，换样本量时同一组共享前缀。
  const sums=new Float64Array(n)
  for(let start=0;start<p.sample!&&n;start+=16){
    for(let row=0;row<120;row++)for(let j=0;j<16;j++){
      const x=u()
      if(row>=n||start+j>=p.sample!)continue
      sums[row]=sums[row]!+x
      if(row===n-1)current.push(x)
    }
  }
  let last=0,sum=0
  for(const s of sums){
    last=s/p.sample!
    sum+=last
    const b=Math.floor(10*last)
    bins[b]=bins[b]!+1
  }
  return {n,bins,current,last,mean:n?sum/n:0,se:Math.sqrt(1/(12*p.sample!))}
}
export function mix(p:Params,t:number){
  const a=p.a!,b=p.b!,phase=clamp((t-1)/2)
  const weights=[a,b],easy=[90,80],hard=[40,30]
  const rows=weights.map((w,i)=>{
    const first=easy[i]!,second=hard[i]!
    return {first,second,w,total:(first*w+second*(100-w))/100}
  })
  return {rows,phase,gap:rows[0]!.total-rows[1]!.total}
}
export const models:Collection={
  coin:lab({
    cue:/抛硬币|掷硬币|硬币.{0,6}(?:频率|概率)|大数定律|coin toss|coin flip|law of large numbers/i,
    title:['抛硬币与大数定律','Coin tosses and the law of large numbers'],
    why:['抛得越多，正面比例每一步都会更接近真实概率吗？','Does each additional toss bring the observed rate closer to the true probability?'],
    controls: [
      domain(ctl('trials','总次数','Tosses',20,1000,200,10,'',true),1,100000,'a positive whole number of tosses'),
      ctl('chance','正面概率','P(heads)',0,1,.5,.05),
      seed,
    ],
    duration:6,compare:['seed',38,17],art:['statistics/token'],
    fields:[['freq','正面比例','Observed heads','%'],['heads','正面次数','Heads'],['n','已经抛了','Tosses'],['diff','频率减概率','Signed error']],
    data:(p,t)=>{const a=coinAt(p,t);return [a.n?a.rate!*100:'—',a.heads,a.n,a.n?a.rate!-p.chance!:'—']},
    marks:(p,e)=>[
      ...(p.trials!>=10?[stop('ten','前 10 次','10 tosses',e*10/p.trials!)]:[]),
      ...(p.trials!>1?[stop('half','前一半','First half',e*Math.floor(p.trials!/2)/p.trials!)]:[]),
      stop('end','全部抛完','Last toss',e),
    ].sort((a,b)=>a.t-b.t),
    frame:(p,t)=>sizeAt(t,p.trials!)+' / '+p.trials,
    hint:['拖折线上的点回看。换种子看另一串结果。','Scrub the trace. Change the seed to try another sequence.'],
    note:['次数增加时，单次结果对比例的影响变小。偏差仍会有时变大。','Each new observation carries less weight. The error can still increase on a step.'],
    math:[tex`\hat p_n=H_n/n,\qquad n\ge1`,tex`\operatorname{Var}(\hat p_n)=p(1-p)/n`],
    assume:['独立、固定正面概率的伯努利试验。次数与种子为整数。点为离散试次，密集时按区间保留高低点和最后一点。','Independent Bernoulli trials, constant success probability. Counts and seed are integers. The dense trace retains local extrema and the final observation.'],
    source:'OpenStax · Statistics, 3.1',
  }),
  coverage:lab({
    cue:/置信区间|置信水平|confidence intervals?|interval coverage/i,
    title:['置信区间的覆盖率','Confidence interval coverage'],
    why:['95% 的方法做 100 次，一定正好有 95 条盖住真值吗？','Must exactly 95 of 100 intervals from a 95% method cover the mean?'],
    controls: [
      pick('level','置信水平','Confidence',[['90%','90%'],['95%','95%'],['99%','99%']],1),
      domain(ctl('sample','每次样本量','Sample size',4,100,16,1,'',true),1,1000000,'positive sample size with known population variance'),
      seed,
    ],
    compare:['sample',64,16],duration:7,
    fields:[['miss','没盖住的条数','Misses'],['count','盖住的条数','Hits'],['width','每条宽度','Width'],['n','已抽样次数','Intervals drawn']],
    data:(p,t)=>{const a=coverage(p,t);return [a.miss,a.count,2*a.radius,a.n]},
    marks:(_,e)=>[stop('one','第 1 条','First',e/100),stop('twenty','20 条','Twenty',e*.2),stop('end','100 条','All 100',e)],
    frame:(p,t)=>coverage(p,t).n+' / 100',
    hint:['上下拖进度点逐条看。种子不动、只换样本量，比较区间宽度。','Drag vertically to inspect intervals. Compare widths under the same standardized draws.'],
    note:['区间随样本变，真均值固定。置信水平描述长期覆盖率，不能保证每 100 次都正好达标。','Intervals vary. The mean stays fixed. Confidence refers to long-run coverage.'],
    caption:['中线为固定真均值 · 每条是新抽的一次','Fixed mean at center · one sample per line'],
    math:[tex`\bar X\sim N(10,4/n)`,tex`\bar X\pm z_{1-\alpha/2}\,2/\sqrt n`],
    assume:['正态总体均值 10，已知标准差 2。直接模拟 100 次独立样本均值。切换样本量共用同一批标准化偏差，分位数取近似值。','Normal population with mean 10 and known SD 2. Simulate 100 sample means. Same standardized draws across n. Rounded normal quantiles.'],
    source:'OpenStax · Known population standard deviation',
  }),
  bayes:lab({
    cue:/贝叶斯|基率谬误|\bbayes\b|bayesian probability|base.rate fallacy/i,
    title:['贝叶斯公式与基率','Bayes rule and base rates'],
    why:['有章的卡片能认出 90%，被标记的卡片里就有 90% 真的有章吗？','If 90% of stamped cards are flagged, are 90% of flagged cards stamped?'],
    controls: [
      domain(ctl('base','有章比例','Base rate',.1,90,1,.1,'%'),0.0001,100,'a positive prior in percent'),
      domain(ctl('hit','有章时标记率','Hit rate',1,100,90,1,'%'),0.0001,100,'positive hit rate in percent'),
      ctl('falseRate','无章时误报率','False alarm',0,100,10,1,'%'),
    ],
    duration:3,compare:['base',50,1],
    fields:[['prob','标记中有章的比例','Stamped among flags','%'],['true','正确标记','True positives'],['false','误报','False positives'],['flags','标记总数','Total flags']],
    data:(p,t)=>{const a=flagged(p,t);return [a.phase===3?a.prob:'—',a.phase>=1?a.yes:'—',a.phase>=2?a.no:'—',a.phase===3?a.all:'—']},
    marks:(_,e)=>[stop('base','先分组','Split',0),stop('yes','看有章组','Stamped',1),stop('no','再数误报','False alarms',2),stop('all','合并标记','All flagged',e)],
    frame:(p,t)=>flagged(p,t).phase+' / 3',
    forecast:{at:'all',direct:true,label:'标记中有章的比例',en:'Stamped among flags',unit:'%',scale:()=>({min:0,max:100,start:50,step:.1}),
      read:(p,t)=>flagged(p,t).prob,explain:(p,t,zh)=>{const a=flagged(p,t)
        return zh?`分母要用全部标记。${fmt(a.yes)} 张真的有章，另有 ${fmt(a.no)} 张误报。`:`Count all flags in the denominator. There are ${fmt(a.yes)} true and ${fmt(a.no)} false flags.`}},
    given:(p,zh)=>zh?`有章占 ${p.base}%，有章时 ${p.hit}% 会被标记，无章时 ${p.falseRate}% 也会被标记。`:`Stamped ${p.base}%. Flag rate ${p.hit}% if stamped, ${p.falseRate}% otherwise.`,
    hint:['左右拖动上方分界点，改变有章卡片的比例。','Drag the upper split to change the base rate.'],
    note:['先算两组分别贡献多少标记。问题问的是被标记的那一组，分母要换。','Compute flags from each group separately. Change the denominator to all flagged cards.'],
    caption:['按 1,000 张卡片折算期望数','Expected counts per 1,000 cards'],
    math:[tex`P(S\mid F)=\frac{P(F\mid S)P(S)}{P(F\mid S)P(S)+P(F\mid \neg S)P(\neg S)}`],
    assume:['自拟卡片，S 为有章，F 为被标记。按每 1,000 张的期望数折算，允许小数。所有输入均用百分数。','S means stamped, F flagged. Expected counts per 1,000 can be fractional. Inputs in percent.'],
    source:'OpenStax · Principles of data science, 3.4',
  }),
  sampling:lab({
    cue:/中心极限定理|抽样分布|样本均值的分布|sampling distribution|central limit theorem/i,
    title:['样本均值的抽样分布','Sampling distribution of the mean'],
    why:['每组多抽几个数，原来均匀的数也跟着挤向中间吗？','When the averages cluster, do the individual draws start clustering too?'],
    controls:[domain(ctl('sample','每组个数','Draws per group',1,16,1,1,'',true),1,1000,'a whole number of independent draws per group'),seed],
    duration:6,compare:['sample',16,1],
    fields:[['se','均值的标准差（理论值）','SD of means (theory)','',4],['last','本组均值','Latest mean'],['mean','各组均值的平均','Mean of means'],['n','已抽组数','Groups']],
    data:(p,t)=>{const a=sampling(p,t);return [a.se,a.n?a.last:'—',a.n?a.mean:'—',a.n]},
    marks:(_,e)=>[stop('one','第 1 组','First group',e/120),stop('thirty','30 组','30 groups',e/4),stop('end','120 组','120 groups',e)],
    frame:(_,t)=>sizeAt(t,120)+' / 120',
    hint:['拖上面的空心圆改变每组个数，下面每根柱子数落进来的均值。','Drag the ring to resize each group. The bars count group means.'],
    note:['上面保留本组的原数，下面每组只放入 1 个均值。每组从 1 个数增加到 16 个数，均值的标准差缩到原来的 1/4。','Only one mean per group enters the histogram. Going from 1 draw to 16 divides its standard deviation by 4.'],
    math:[tex`X_i\sim U(0,1)`,tex`E(\bar X)=1/2,\quad \sigma_{\bar X}=1/\sqrt{12n}`],
    assume:['独立均匀抽样。同一种子下，每组按同一顺序取前 n 个数。下图每格宽 0.1，柱高按组数计。120 组只是一次模拟。','Independent uniform draws. Use the same first n draws for each group at a fixed seed. Bin width 0.1. Counts from one run of 120 groups.'],
    source:'OpenStax · The central limit theorem for sample means',
  }),
  simpson:lab({
    cue:/辛普森悖论|辛普森反转|Simpson.{0,2}s paradox/i,
    title:['辛普森悖论','Simpson’s paradox'],
    why:['甲在简单题和难题上都领先，总正确率一定更高吗？','If A does better on both easy and hard items, must A win overall?'],
    controls:[ctl('a','甲的简单题占比','Easy share in A',1,99,20,1,'%'),ctl('b','乙的简单题占比','Easy share in B',1,99,80,1,'%')],
    duration:3,compare:['a',80,20],
    fields:[['gap','甲减乙','A minus B'],['aTotal','甲总正确率','A overall','%'],['bTotal','乙总正确率','B overall','%'],['shares','简单题占比（甲、乙）','Easy share (A, B)']],
    data:(p,t,zh)=>{const a=mix(p,t);const shares=fmt(p.a!)+'% · '+fmt(p.b!)+'%';return a.phase===1?[zh?fmt(a.gap)+' 个百分点':fmt(a.gap)+' percentage points',...a.rows.map(r=>r.total),shares]:['—','—','—',shares]},
    marks:(_,e)=>[stop('groups','分开看','By group',1),stop('merge','看权重','Weights',2),stop('end','合起来看','Combined',e)],
    frame:(_p,t,zh)=>t<=1?zh?'分组':'Separate':t<3?zh?'合并':'Merging':zh?'合计':'Total',
    hint:['拖两条分界线，改变各自做的题里有多少简单题。','Drag either split to change the share of easy items.'],
    note:['整块宽度是这一组题的占比，涂实的高度是正确率。合并时按宽度加权。这样的差异不能单独证明谁教得更好。','Each block is as wide as its share. Filled height shows accuracy. Weight by width to combine. Totals alone cannot establish a teaching effect.'],
    caption:['自拟题组 · 两次比较都保留原分组正确率','Example item sets · subgroup rates stay fixed'],
    math:[tex`r=w r_E+(1-w)r_H`,tex`r_A=0.4+0.5w_A,\;r_B=0.3+0.5w_B`],
    assume:['两组题量可以不同。横向占比在各自组内归一，E 为简单题，H 为难题。正确率按理论比例计。','Weights normalized within each set. E easy, H hard. Rates treated as given proportions.'],
    source:'Stanford Encyclopedia of Philosophy · Simpson’s Paradox',
  }),
}
