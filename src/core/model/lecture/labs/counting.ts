import {domain} from '../physics/controls.js'
import {stochastic} from './counting-time.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

const mod=(x:number,m:number)=>(x%m+m)%m
const gcd=(x:number,y:number):number=>y?gcd(y,x%y):x

// 只列举一个周期内第一行能打勾的位置，最多 n 个。平方表另从 0 数到 n-1。
export function remainders(p:Params){
  const m=p.m!,n=p.n!,a=mod(p.a!,m),b=mod(p.b!,n),d=gcd(m,n),period=m*(n/d)
  const candidates=Array.from({length:n/d},(_,j)=>a+j*m)
  const solution=candidates.find(x=>x%n===b)
  const squares=Array.from({length:n},(_,x)=>x*x%n),roots=squares.flatMap((v,i)=>v===b?[i]:[])
  return {m,n,a,b,d,period,candidates,solution,squares,roots}
}
export function remainderRow(p:Params,t:number){
  const a=remainders(p),row=p.square?a.squares:a.candidates
  const count=Math.min(row.length,1+Math.floor(t*(row.length-1)/5+1e-9))
  const found=p.square?a.roots.filter(i=>i<count):a.solution!==undefined&&a.solution<=row[count-1]!?[a.solution]:[]
  return {...a,row,count,found}
}

const cache=new WeakMap<Params,Uint32Array>()
// li(x) = Ei(log x)，x ≥ 2。逐项递推 (log x)^j/j!，余项相对和低至双精度舍入量时停止。
export function li(x:number){
  const z=Math.log(x)
  let sum=.5772156649015329+Math.log(z),a=1
  for(let j=1;j<=128;j++){
    a*=z/j
    sum+=a/j
    if(j>z&&a/j<Number.EPSILON*sum)break
  }
  return sum
}
export function primeTable(p:Params){
  const N=p.limit!,old=cache.get(p)
  if(old?.length===N+1)return old
  const pi=new Uint32Array(N+1)
  for(let i=2;i*i<=N;i++)if(pi[i]===0)for(let j=i*i;j<=N;j+=i)pi[j]=1
  for(let i=2;i<=N;i++)pi[i]=pi[i-1]!+1-pi[i]!
  cache.set(p,pi)
  return pi
}
export function primeCount(p:Params,t:number){
  const pi=primeTable(p),x=2+Math.floor(t*(p.limit!-2)/6+1e-9)
  const count=pi[x]!,approx=li(x),prev=Math.floor(x/2)
  return {x,count,approx,density:100*count/x,last:count-pi[prev]!,pi}
}

export const models:Collection={
  remainders:lab({
    cue:/中国剩余定理|孙子定理|同余方程组|二次剩余|平方剩余|Chinese remainder theorem|simultaneous congruences|quadratic residue/i,
    title:['中国剩余定理与二次剩余','Chinese remainder theorem and quadratic residues'],
    why:['两行条件各自都找得到数，放到一起还有解吗？','Each condition has a solution on its own. Can one number satisfy both?'],
    controls:[pick('square','检查什么','Check',[['同余组','Congruences'],['平方','Squares']]),
      ...['m','n'].map((k,i)=>domain(ctl(k,'模数 '+k,'Modulus '+k,2,16,i?6:4,1,'',true),2,10000,'moduli 2 to 10000 for an enumerated classroom table')),
      ...['a','b'].map((k,i)=>domain(ctl(k,'余数 '+k,'Remainder '+k,0,15,i?2:1,1,'',true),-1e8,1e8))],
    duration:5,compare:p=>({...p,b:p.b===3?2:3}),inline:['sol'],
    fields:[['sol','当前解','Found so far'],['d','最大公约数','GCD'],['period','公周期','Joint period'],['count','已检查','Rows scanned']],
    data:(p,t,zh)=>{const a=remainderRow(p,t)
      const label=a.found.length>8?a.found.length+(zh?' 个解':' solutions'):a.found.join(', ')
      return [label||(t===5?(zh?'无解':'None'):'—'),p.square?'—':a.d,p.square?a.n:a.period,a.count]},
    marks:()=>[stop('start','第一项','First',0),stop('part','逐个试','Check rows',2.5),stop('end','一个周期','One period',5)],
    hint:['点下面的数换第二个余数。再切到平方，找哪些数平方以后有这个余数。','Change the second target below. Switch to squares and check which inputs hit that residue.'],
    note:(p,_t,zh)=>p.square?(zh?'把一个周期内的 x 全部平方再取余，表里没出现的值就取不到。':'Square every residue. Values missing from the full row are impossible.'):
      zh?'把两个余数对最大公约数再取余，必须相同。相同就有解，每隔一个最小公倍数重复。':'The targets must agree modulo the GCD. When they do, one solution repeats every LCM.',
    assume:['正整数模数，负余数先化到非负代表。平方表列出全部像，包括 0。大表只显示当前一段。','Positive integer moduli. Use nonnegative representatives. Square images include zero. A window shows part of a large table.'],
    math:[tex`x\equiv a\pmod m,\quad x\equiv b\pmod n`,tex`\gcd(m,n)\mid(b-a)`,tex`x^2\equiv b\pmod n`],
    source:'K. Conrad · Chinese Remainder Theorem · MathWorld, Quadratic Residue',
  }),
  primecount:lab({
    cue:/素数分布|质数分布|素数定理|素数计数|质数定理|对数积分函数|prime number theorem|prime counting function|distribution of primes|logarithmic integral/i,
    title:['素数分布与对数积分函数','Distribution of primes and logarithmic integral'],
    why:['素数占的比例在下降，素数的总数也会停在某个数吗？','Primes grow less dense. Does their total count eventually stop?'],
    controls:[domain(ctl('limit','最大整数','Last integer',10,500,100,1,'',true),2,2000000,'sieve up to two million integers'),
      pick('density','纵轴','Vertical axis',[['累计个数','Count'],['所占比例','Proportion']])],
    duration:6,compare:['density',1,0],
    fields:[['count','素数个数','Prime count'],['estimate','对数积分','Logarithmic integral','',5],['share','素数占比','Density','%',5],['new','后半段新增','In upper half'],['x','查到','Through']],
    data:(p,t)=>{const a=primeCount(p,t);return[a.count,a.approx,a.density,a.last,a.x]},
    marks:p=>[stop('start','从 2 起','From 2',0),...(p.limit!>3?[stop('part','前一半','Halfway',3)]:[]),stop('end','查到上限','Last integer',6)],
    frame:(p,t)=>'x = '+primeCount(p,t).x,
    hint:['沿曲线拖动。切换纵轴，对照累计个数和占比。虚线是近似。','Scrub the curve. Compare the count with its share. Dashes show an approximation.'],
    note:['后半段只数 x/2 到 x 之间新增的素数。有限图不能证明无限性。若素数只有有限多个，它们的乘积加 1 必有表外的素因子。','Count new primes above x/2. A finite plot cannot prove infinitude. For any finite list, its product plus one has a prime divisor outside that list.'],
    assume:['从 1 到 x 计占比。筛法精确计数，li 取主值定义，用 Ei 的级数。大范围曲线按屏宽抽样，点读数仍逐整数查表。','Share among integers 1 to x. Exact sieve counts and the principal-value li via the Ei series. Wide plots are subsampled, while probes read each integer.'],
    math:[tex`\pi(x)=\#\{p\le x:p\ \mathrm{prime}\}`,tex`\pi(x)\sim\operatorname{li}(x)\sim x/\ln x`],
    source:'NIST DLMF 6.16(ii), Logarithmic integral and prime numbers · 6.6, Power Series',inline:['count','estimate','share','new'],
  }),
  ...stochastic,
}
