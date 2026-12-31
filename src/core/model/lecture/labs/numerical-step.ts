import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// 只在完整步上读值。解析式推进到同一时刻，尾部不足一步不偷换步长。
function grid(x:number){
  const r=Math.round(x)
  return Math.abs(x-r)<=8*Number.EPSILON*Math.max(1,x)?r:Math.floor(x)
}
function power(log:number,negative:boolean,n:number){
  const l=n===0?0:log*n,sign=negative&&n%2?-1:1
  const y=sign*Math.exp(l),s=sign*(Math.max(0,l)+Math.log1p(Math.exp(-Math.abs(l))))/Math.LN10
  const text=l===-Infinity?'0':l<-18||l>18?(sign<0?'−':'')+'10^('+digits(l/Math.LN10,7)+')':digits(y,6)
  return {text,s,y:Math.abs(l)>18?(l===-Infinity?0:text):y}
}
export function evolution(p:Params,t:number){
  const k=p.k!,h=p.h!,end=p.end!,z=-k*h,n=grid((end/h)*(t/6)),last=grid(end/h)
  const q=z*(1+z*(1/2+z*(1/6+z/24)))
  const log=(x:number)=>x>=-1?Math.log1p(x):Math.log(-1-x)
  const row=(n:number)=>({n,time:n*h,exact:power(z,false,n),euler:power(log(z),z< -1,n),rk:power(log(q),q< -1,n)})
  return {...row(n),last,row,z,alpha:1+z,beta:1+q,k,h,end}
}
export const discretization:Collection={
  timestep:lab({
    cue:/显式欧拉法|前向欧拉|欧拉法(?!则)|龙格[–—-]?库塔|步长稳定性|欧拉格式|\bRK[- ]?4\b|Runge[-– ]Kutta|Euler.?s? method|step.?size stability/i,
    title:['欧拉法、RK4 与步长稳定性','Euler method and RK4 stability'],
    why:['真实解一直减小，往前多跨一点，数值解就只会少走几步吗？','The exact solution decays. Does taking a larger step just mean fewer steps?'],
    controls:[domain(ctl('h','步长 h','Step h',.05,4,2.5,.05,'s'),1e-5,1e4),
      domain(ctl('k','衰减率 k','Decay rate',0,3,1,.05,'s⁻¹'),0,1e4),
      domain(ctl('end','观察到','Horizon',1,20,10,1,'s'),1e-5,1e5)],
    duration:6,compare:p=>({...p,h:p.h===1?2.5:1}),
    fields:[['euler','显式欧拉','Forward Euler','',8],['rk','四阶 RK','RK4','',8],['exact','精确解','Exact solution','',8],
      ['factor','欧拉每步倍率','Euler factor','',8],['rkfactor','RK4 每步倍率','RK4 factor','',8],['step','整步数','Full steps']],
    data:(p,t)=>{const a=evolution(p,t);return[a.euler.y,a.rk.y,a.exact.y,a.alpha,a.beta,a.n]},
    marks:p=>[stop('start','初值','Start',0),...(p.h!<p.end!*.999999?[stop('one','完整 1 步','One full step',6*p.h!/p.end!)]:[]),stop('end','最后整步','Last grid point',6)],
    frame:(p,t)=>'t = '+digits(evolution(p,t).time,7)+' s',
    hint:['拖横轴上第 1 步。看欧拉每步倍率何时到 −1，再比较 RK4 和精确解。','Drag the first step on the axis. Find the Euler factor −1 and compare RK4 with the exact value.'],
    note:(p,t,zh)=>{const a=evolution(p,t)
      if(!a.last)return zh?'时间不够走满 1 步，只能比较初值。':'No full step fits. Only the initial value can be compared.'
      return zh?'初值每步都乘同一个数。倍率为负会正负交替，绝对值大于 1 还会越偏越远。':'Each step multiplies by the same factor. Negative factors flip sign and magnitudes above 1 grow.'},
    assume:['固定步长解标量衰减方程，初值 1，无量纲。读数只比同一整步。纵轴大幅时压缩，超过 240 步只画抽样点。','Fixed steps, scalar decay, unit initial value. Compare at the last full grid point. Compress large values and subsample beyond 240 steps.'],
    math:[tex`y'=-ky,\quad y(t)=e^{-kt}`,tex`z=-kh,\quad E=1+z`,tex`R=E+z^2/2+z^3/6+z^4/24`,tex`y_n=E^n\ \text{or}\ R^n`],
    source:'UC Berkeley · Math 128A Chapter 5, Initial-Value Problems · Driscoll & Braun, Fundamentals of Numerical Computation 11.3, absolute stability',
    inline:['euler','rk','exact','factor','rkfactor','step'],
  }),
}
