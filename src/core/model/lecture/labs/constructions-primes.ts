import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// 通过 Euler–Maclaurin 数值求得的正虚部，保留 12 位小数。只取这张表里的有限对。
export const heights=[
  14.134725141735,21.022039638772,25.010857580146,30.424876125860,
  32.935061587739,37.586178158826,40.918719012148,43.327073280915,
  48.005150881167,49.773832477672,52.970321477714,56.446247697063,
  59.347044002602,60.831778524610,65.112544048082,67.079810529494,
  69.546401711174,72.067157674482,75.704690699084,77.144840068875,
  79.337375020249,82.910380854086,84.735492980517,87.425274613125,
  88.809111207634,92.491899270558,94.651344040520,95.870634228245,
  98.831194218194,101.317851005731,103.725538040478,105.446623052326,
]
export function powers(high:number){
  const rows:{n:number;p:number;weight:number}[]=[]
  const composite=new Set<number>()
  for(let i=2;i<=high;i++)if(!composite.has(i)){
    for(let j=i*i;j<=high;j+=i)composite.add(j)
    for(let n=i;n<=high;n*=i)rows.push({n,p:i,weight:Math.log(i)})
  }
  return rows.sort((a,b)=>a.n-b.n)
}
export function partials(x:number,n:number){
  const u=Math.log(x)
  let sum=-Math.log(2*Math.PI)-.5*Math.log1p(-1/(x*x))
  const list=[sum]
  for(let j=0;j<n;j++){
    const y=heights[j]!,a=y*u
    sum-=2*Math.sqrt(x)*(.5*Math.cos(a)+y*Math.sin(a))/(.25+y*y)
    list.push(sum)
  }
  return list
}
export const residual=(x:number,n:number)=>partials(x,n)[n]!
export function explicit(p:Params,t:number){
  const x=p.x!,n=Math.floor(p.pairs!*t/8+1e-8),rows=powers(Math.floor(x))
  const psi=rows.reduce((s,r)=>s+r.weight*(r.n===x?.5:1),0)
  const delta=psi-x,estimate=residual(x,n)
  return {x,n,psi,delta,estimate,error:estimate-delta}
}
export const primes:Collection={
  zetawaves:lab({
    cue:/黎曼猜想|黎曼(?:ζ|zeta)函数|(?:ζ|zeta)\s*(?:函数\s*)?.{0,3}(?:零点|素数)|素数波动|冯.?曼戈尔特|riemann hypothesis|(?:riemann )?zeta (?:function|zeros)|chebyshev psi/i,
    title:['黎曼 ζ 函数零点与素数波动','Riemann zeta zeros and prime powers'],
    why:['几十对零点能画出波动，是不是就证明了所有非平凡零点都在中线上？','Do a few dozen pairs reproducing fluctuations prove every nontrivial zero is on the critical line?'],
    controls:[domain(ctl('x','取样点 x','Probe x',2,25,8,.1),1.01,2000,'x > 1，图示范围至 2000 / finite table view for x > 1 up to 2000'),
      ctl('pairs','共轭零点对数','Zero pairs',0,32,24,1,'',true)],
    duration:8,compare:['pairs',4,32],
    fields:[['actual','精确求和减 x','Direct sum minus x','',6],['approx','零点截断和','Truncated estimate','',6],
      ['delta','近似减实际','Signed error','',6],['terms','使用的零点对','Pairs used','',0]],
    inline:['actual','approx','terms','delta'],
    data:(p,t)=>{const a=explicit(p,t);return [a.delta,a.estimate,a.error,a.n]},
    marks:()=>[stop('start','基础项','Base terms',0),stop('half','加到一半','Half the pairs',4),stop('end','有限项近似','Truncation',8)],
    frame:(p,t)=>Math.floor(t*p.pairs!/8+1e-8)+' / '+p.pairs,
    hint:['拖 x 看素数幂的跃点。增加零点对，比较精确求和和显式公式截断，勿把图当成黎曼猜想的证明。','Move x to a prime power. Add conjugate zero pairs and compare the direct sum with a truncation. This cannot establish RH.'],
    note:(_p,_t,zh)=>zh?'每遇到 p 的正整数次幂就加 ln p，恰在跳点取一半。有限项会在跳点附近来回摆动，增加项数不保证每点都更准。':'Add ln p at every positive prime power, taking half at the jump. A finite sum rings near jumps. More terms need not improve every point.',
    assume:['比较 ψ₀(x)−x，自然对数，跳点取左右均值。最多 32 对数值零点。黎曼猜想尚未证明，图不能检查所有零点。','Compare ψ₀(x)−x with midpoint values at jumps. Natural logs and up to 32 computed zero pairs. The Riemann hypothesis remains open.'],
    caption:['细折线是直接求和，光滑线只取有限对零点。跳点取中点。','Stepped residual from prime powers. Smooth curve from finitely many zero pairs. Midpoint convention at jumps.'],
    math:[tex`\psi_0(x)-x=-\sum_\rho\frac{x^\rho}{\rho}-\log(2\pi)-\tfrac12\log(1-x^{-2})`],
    source:'NIST DLMF 25.10, 25.18 · MathWorld Explicit Formula · Clay Mathematics Institute RH',
  }),
}
