import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

const seed=domain(ctl('seed','样本种子','Seed',1,999,17,1,'',true),0,4294967295)
export const expectedWait=(p:Params)=>p.mean!*(p.kind===0?.5:p.kind===1?1:.82)
export function renewal(p:Params,t:number){
  const mean=p.mean!,rnd=draws(p.seed!),window=mean*4,probe=mean*t
  const times=[0]
  let last=0
  // 窗口从一班车开始。补出窗口之外的下一班，避免在右端把等候截短。
  while(last<=window){
    const v=p.kind===0?1:p.kind===1?-Math.log(rnd()):times.length%2?.2:1.8
    last+=mean*v
    times.push(last)
  }
  const intervals=times.slice(1).map((end,i)=>{
    const start=times[i]!,until=Math.min(end,window),len=end-start
    return {start,end,until,len,area:(until-start)*(len+end-until)/2}
  })
  const eps=16*Number.EPSILON*mean,arrival=times.find(v=>v+eps>=probe)!
  return {mean,window,times,intervals,probe,arrival,waiting:Math.max(0,arrival-probe),
    sample:intervals.reduce((s,r)=>s+r.area,0)/window,theory:expectedWait(p)}
}

// 只用布朗运动不相交增量的正负号。下一笔在增量揭晓前已确定，第一次正号即停止。
export function game(p:Params,t:number){
  const n=p.rounds!,rnd=draws(p.seed!),k=Math.min(n,Math.floor(n*t/6+1e-10))
  const points=[0],values=[0],stakes:number[]=[]
  let open=true
  for(let i=0;i<n;i++){
    const stake=open?p.unit!*2**i:0
    const delta=Math.sqrt(-2*Math.log(rnd())*p.horizon!/n)*Math.cos(2*Math.PI*rnd())
    points.push(points[i]!+delta)
    stakes.push(stake)
    values.push(values[i]!+(delta>0?stake:-stake))
    if(delta>0)open=false
  }
  const tails=2**k,loss=(tails-1)*p.unit!,chance=1/tails
  return {points,k,n,values,stakes,loss,chance,expected:(1-chance)*p.unit!-chance*loss}
}
export const stochastic:Collection={
  renewal:lab({
    cue:/泊松过程|泊松到达|等车悖论|等待时间悖论|更新过程|检验悖论|检查悖论|Poisson (?:arrival|process)|inspection paradox|renewal process|waiting time paradox/i,
    title:['泊松过程与等车悖论','Poisson process and the inspection paradox'],
    why:['平均每 10 分钟一班。随便挑个时刻到站，平均都只要等 5 分钟吗？','Buses average ten minutes apart. Do random arrivals always wait just five minutes on average?'],
    controls:[pick('kind','到达方式','Arrivals',[['准点','Regular'],['泊松','Poisson'],['一短一长','Alternating']],1),
      domain(ctl('mean','平均间隔','Mean interval',1,30,10,.5,'min'),1e-5,1e5,'positive mean'),seed],
    duration:4,compare:['kind',0,1],
    fields:[['theory','长期平均等待','Long-run mean wait','min',5],['wait','这次等候','Current wait','min',5],['observed','图中平均','Mean over window','min',5],['arrival','到站时刻','Arrival','min',5]],
    data:(p,t)=>{const a=renewal(p,t);return [a.theory,a.waiting,a.sample,a.probe]},
    marks:()=>[stop('start','刚好赶上','On time',0),stop('half','半个平均间隔','Half interval',.5),
      stop('probe','随机到站的平均','Long-run average',2.5),stop('end','末端','End',4)],
    frame:(p,t)=>fmt(t*p.mean!,5)+' min',
    given:(p,zh)=>{const kind=[zh?'等间隔':'regular',zh?'泊松过程':'exponential (Poisson arrivals)',zh?'短长交替（0.2 与 1.8 倍）':'alternating at 0.2 and 1.8 times the mean'][p.kind!]
      return zh?`车次按${kind}到达，平均间隔 ${p.mean} 分钟，你独立选时到站。`:`Gaps are ${kind}, with mean ${p.mean} min. You arrive independently.`},
    forecast:{at:'probe',direct:true,label:'长期平均等待',en:'Long-run mean wait',unit:'min',
      scale:p=>({min:0,max:2*p.mean!,start:p.mean!*.5,step:p.mean!/1000}),
      read:p=>expectedWait(p),explain:(p,_t,zh)=>p.kind===1?(zh?'泊松过程的间隔服从指数分布。从你到站开始，剩余等待仍有相同的均值。':'Exponential gaps are memoryless. The remaining wait has the original mean.'):
        zh?'按间隔长度给每段加权。长空档更容易遇见，段内平均等半段。':'Weight gaps by their length. Longer gaps are more likely and each contributes half its length.'},
    hint:['横拖到站时刻。斜线的高度是这一次的等待。切换车次间隔再看。','Slide the arrival marker. The height is this wait. Compare the three schedules.'],
    note:['等候图下的面积除以窗口长度，得到这一小段的平均。只有看足够长的时间，才适合和理论均值比较。','Area under the waiting curve divided by window length is this sample mean. Use long windows when comparing to theory.'],
    assume:['随机到站与车次独立。准点、独立指数间隔、0.2 和 1.8 倍交替。图从一班车开始，恰好赶上算 0，空心点是刚错过。','Independent arrival. Fixed, exponential or alternating 0.2/1.8 gaps. Window starts with a bus. Exact arrival waits zero. Open dots show a just-missed bus.'],
    math:[tex`E[W]=\frac{E[X^2]}{2E[X]}`,tex`X\sim\mathrm{Exp}(\lambda)\implies E[W]=1/\lambda`],
    source:'Gallager · MIT 6.262, Renewal Processes, residual life and Poisson arrivals',inline:['wait','theory','observed'],
  }),
  martingale:lab({
    cue:/布朗运动|鞅过程|公平赌局|加倍下注|可选停时|鞅的?停止|(?:^|讲讲)鞅(?:$|怎么回事)|Brownian motion|martingale|optional stopping theorem/i,
    title:['布朗运动、鞅与有限轮数','Brownian motion, martingales and finite stopping'],
    why:['每次只猜下一段涨跌，猜错把下一笔翻倍。赢的机会很大，平均也会有赚吗？','Guess the sign of each new increment and double after a loss. Does a high chance of a win mean a positive average payoff?'],
    controls:[domain(ctl('rounds','最多轮数','Round cap',1,10,4,1,'',true),1,30,'finite cap for exact integer outcome counts'),
      domain(ctl('unit','首笔点数','First stake',.1,10,1,.1),.00001,1e6,'positive units'),
      domain(ctl('horizon','观察时间','Horizon',.1,10,1,.1,'s'),1e-6,1e6,'positive duration'),seed],
    duration:6,compare:['rounds',8,4],inline:['sample','w','mean','loss'],
    fields:[['sample','这条路径的净点数','Sample payoff','',5],['bad','全负概率','All losses'],['loss','全负共损失','Worst loss','',5],['mean','净点数期望','Mean payoff'],['w','当前布朗值','Brownian value','√s',6]],
    data:(p,t)=>{const a=game(p,t);return[a.values[a.k]!,a.k?'1 / '+2**a.k:'—',a.loss,0,a.points[a.k]!]},
    marks:p=>[stop('start','开始前','Before play',0),...(p.rounds!>1?[stop('first','第一轮','Round one',6/p.rounds!)]:[]),stop('end','轮数上限','Round limit',6)],
    frame:(p,t)=>game(p,t).k+' / '+p.rounds,
    hint:['换轮数上限。折线看这一条样本，下面两种结果把所有可能都算进来。','Change the round cap. The path is one sample. The two outcomes below account for all possibilities.'],
    note:['每次都猜正，遇到第一个正增量就停。能赢的路径多，全输那条路径的损失也跟着翻大。','Always predict positive and stop at the first positive increment. More paths win, but the all-negative loss grows too.'],
    assume:['标准布朗运动在等时点的正态增量，点间直连仅示意。正负各半，零增量概率为 0。只演有限轮虚拟点数，点数过程是鞅。','Independent Gaussian increments of standard Brownian motion. Lines only join sampled points. Both signs equally likely. Virtual points with a finite cap form a martingale.'],
    math:[tex`\Delta W\sim\mathcal N(0,\Delta t)`,tex`(1-2^{-n})u-2^{-n}(2^n-1)u=0`],
    source:'Illinois MATH 562 · Brownian Motion · Cornell MATH 6710, martingales and optional stopping',
  }),
}
