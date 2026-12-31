import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {geometry} from './discrete-geometry.js'
import {graphs} from './discrete-graph.js'
import {clamp,ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// M23. n 个不同对象里 3 个有标记，按包含的标记数细分。无放回，次序重要时乘 k!。
export function choose(n:number,k:number){
  if(n<k||k<0)return 0
  let result=1
  for(let i=1;i<=Math.min(n-k,k);i++)result=result*(n+1-i)/i
  return result
}
export function unionCount(p:Params,t:number){
  const n=p.n!,k=p.k!,stage=Math.min(3,1+Math.floor(t/2))
  let order=1
  if(p.ordered)for(let j=1;j<=k;j++)order*=j
  const once=order*3*choose(n-1,k-1),twice=order*3*choose(n-2,k-2),all=order*choose(n-3,k-3)
  const groups=[1,2,3].map(i=>({number:choose(3,i)*choose(n-3,k-i)*order,
    weight:i-(stage>=2?choose(i,2):0)+(stage===3&&i===3?1:0)}))
  const current=once-(stage>=2?twice:0)+(stage>=3?all:0)
  return {n,k,once,twice,all,groups,current,stage,order,total:once-twice+all}
}
// M25. 用除法余数链求 d，等式成立时才能同时约掉公因数并缩小模数。
export function mod(x:number,n:number){return ((x%n)+n)%n}
export function clockCalc(p:Params){
  const a=p.factor!,n=p.modulus!,x=mod(p.x!,n),y=mod(p.y!,n)
  const rows:{u:number;v:number;q:number;r:number}[]=[]
  let u=Math.max(Math.abs(a),n),v=Math.min(Math.abs(a),n)
  while(v){const r=u%v;rows.push({u,v,q:Math.floor(u/v),r});u=v;v=r}
  const ax=mod(a*x,n),ay=mod(a*y,n)
  return {a,n,x,y,ax,ay,d:u,small:n/u,rows,equal:ax===ay,same:x===y}
}
const modNote=(p:Params,_t:number,zh:boolean)=>{
  const a=clockCalc(p)
  if(!a.equal)return zh?'乘完没落在同一格，约分的前提没有满足。':'The products differ. There is no congruence here to cancel.'
  if(a.d===1)return zh?'乘数与模数互质，每格只有一个来源，可以保留原模数。':'The factor and modulus are coprime. Each destination has one source.'
  return zh?`每个能到的格子合并了 ${a.d} 个来源。只能保证原来的数模 ${a.small} 同余。`:
    `Each reachable position merges ${a.d} sources. The original numbers need only agree modulo ${a.small}.`
}

// M81. 两个序列均用递推得到，同时用闭式做独立核对。
export function continuation(p:Params,t:number){
  const m=p.prefix!,count=m+4,now=1+Math.floor((count-1)*clamp(t/6)+1e-8)
  const rows=[{n:1,a:1,b:1,bonus:0}]
  for(let n=1;n<count;n++){
    const v=rows[n-1]!,bonus=p.extra!*choose(n-1,m-1)
    rows.push({n:n+1,a:v.a+2*n+1,b:v.b+2*n+1+bonus,bonus})
  }
  return {rows,m,count,now,point:rows[now-1]!}
}
const turn=(p:Params)=>6*p.prefix!/(p.prefix!+3)
const integer=(key:string,en:string,zh:string,initial:number)=>domain(ctl(key,zh,en,-12,12,initial,1,'',true),-1e6,1e6,'integer clock input')
export const models:Collection={
  inclusion:lab({
    inline:['current','copies'],
    title:['排列组合与容斥原理','Permutations, combinations and inclusion-exclusion'],
    cue:/排列组合|容斥(?:原理|法)?|排列数与组合数|inclusion.exclusion|permutations? and combinations?/i,
    why:['有 A、B、C 中至少一个就算入。减掉两两重复之后，含 3 个的那一组还剩几份？','Count selections containing A, B or C. After subtracting pair overlaps, how many copies of the triple remain?'],
    controls:[ctl('n','候选数 n','Pool n',3,16,5,1,'',true),ctl('k','取出 k 个','Select k',0,16,3,1,'',true),
      pick('ordered','次序','Order',[['组合','Combinations'],['排列','Permutations']])],
    duration:6,compare:['ordered',1,0],
    fields:[['current','当前计数','Running count','',0],['copies','三者都含时计几份','Weight of triple'],['factor','每组选法对应的顺序','Orders per selection','',0],['total','正确总数','Union size','',0]],
    data:(p,t)=>{const a=unionCount(p,t);return [a.current,a.all?a.groups[2]!.weight:'—',a.order,a.total]},
    marks:()=>[stop('single','单独算','Singles',0),stop('pair','减掉两两','Pairs',2),stop('triple','补回三者','Triple',4),stop('end','合计','Total',6)],
    hint:['点加减步骤，盯住三者都含的那行。再把选人改成排队。','Tap a step and follow the triple. Then change a selection to an ordered lineup.'],
    note:(p,_t,zh)=>p.k!>p.n!?(zh?'取出数多于候选数，不放回时没有选法。':'There are too few distinct objects to choose that many.'):
      zh?'三者都含时，单独算了 3 次，再减去 3 对，就一次也没留下。还得加回 1 次。':'A triple is counted three times and subtracted three times. Add one copy back.',
    assume:['n 个不同对象中指定 A、B、C，取 k 个不放回。只要包含任意一个标记就计入。次序重要时同组有 k! 种排列。','Choose k distinct objects from n with marked A, B and C. Include any selection with at least one mark. Each selected set gives k! lineups.'],
    math:[tex`3\binom{n-1}{k-1}-3\binom{n-2}{k-2}+\binom{n-3}{k-3}`,tex`P(n,k)=k!\binom{n}{k}`],
    source:'Levin · Counting principles · MathWorld Inclusion-Exclusion Principle',
  }),
  ...graphs,
  modulo:lab({
    inline:['x','y','n','d'],
    title:['同余、最大公约数与欧几里得算法','Modular arithmetic and the Euclidean algorithm'],
    cue:/同余(?:钟|式|运算|约分|怎么|是|$|、)|欧几里得算法|辗转相除|最大公(?:因|约)数|模运算|modular arithmetic|modular cancellation|euclidean algorithm|greatest common divisor|\bgcd\b/i,
    why:['两数乘同一个数以后落在同一格，乘之前也一定在同一格吗？','Two products land on one clock position. Did their inputs have to start at the same position?'],
    controls:[domain(ctl('modulus','模数 n','Modulus n',2,20,6,1,'',true),2,1e6,'integer clock with at least two positions'),
      integer('factor','Multiplier a','乘数 a',4),integer('x','Input x','输入 x',1),integer('y','Input y','输入 y',4)],
    duration:p=>2+clockCalc(p).rows.length,compare:['factor',5,4],
    fields:[['x','ax 的余数','ax residue'],['y','ay 的余数','ay residue'],['d','最大公约数','GCD'],['n','约分后的模数','Reduced modulus']],
    data:p=>{const a=clockCalc(p);return [a.ax,a.ay,a.d,a.equal?a.small:'—']},
    marks:(_p,end)=>[stop('start','输入','Inputs',0),stop('times','乘后','Products',1),stop('end','约分判断','Cancellation',end)],
    frame:(p,t,zh)=>t<1?(zh?'看原数':'Inputs'):t<2?(zh?'看乘积':'Products'):(zh?'余数链 ':'Remainders ')+Math.min(Math.floor(t)-1,clockCalc(p).rows.length),
    hint:['20 格以内点钟面改第 2 个数，沿余数链找最大公约数。','On dials up to 20, tap to change y. Follow remainders down to the GCD.'],
    note:modNote,feedback:modNote,
    assume:['整数输入和乘数，正整数模数至少 2。余数取 0 到 n−1。大钟面省略部分刻度，只画所选两项。','Integer inputs and multiplier, modulus at least two. Least nonnegative residues. Large dials thin ticks and show the chosen pair.'],
    math:[tex`d=\gcd(a,n)`,tex`ax\equiv ay\pmod n\iff x\equiv y\pmod{n/d}`,tex`\gcd(u,v)=\gcd(v,u\bmod v)`],
    source:'MIT 18.310 · Modular Arithmetic and Elementary Algebra',
  }),
  ...geometry,
  sequence:lab({
    inline:['n','a','b','bonus'],
    title:['数列通项与递推','Sequence rules and recurrences'],
    cue:/数列(?:通项|[与和]递推|的递推|规律|的规律|怎么|是|$)|数列.{0,4}下一项|递推数列|sequence rules?|sequence and recurrence|recurrence relation/i,
    why:['已经看到了开头若干个平方数，能断定下一项也一定是平方数吗？','After seeing several squares, is the next term forced to be another square?'],
    controls:[ctl('prefix','相同开头 m','Shared prefix m',1,12,4,1,'',true),domain(ctl('extra','额外系数 c','Extra coefficient c',-10,10,6,1),-1e6,1e6)],
    compare:['extra',0,6],duration:6,
    fields:[['a','第一种规律','Rule A'],['b','第二种规律','Rule B'],['bonus','这一步多加','Additional increment'],['n','项号','Index']],
    data:(p,t)=>{const v=continuation(p,t).point;return [v.a,v.b,v.bonus,v.n]},
    marks:p=>[stop('known','已知项','Known',turn(p)*(p.prefix!-1)/p.prefix!),stop('next','再走 1 项','Next',turn(p)),stop('end','再往后','Later',6)],
    frame:(p,t)=>'n = '+continuation(p,t).now,
    hint:['点一个项号，改开头长度，看两条规律何时分开。','Select an index and change how long the shared prefix lasts.'],
    note:(p,_t,zh)=>p.extra===0?(zh?'额外系数为 0。这两个写法给出了同一个数列。':'With zero coefficient both rules give the same sequence.'):
      zh?'前 m 项的附加组合数都是 0。再往后它才开始贡献。题目还要给出规律的限制才能唯一确定。':'The extra binomial vanishes through m. Uniqueness requires more restrictions on the rule.',
    assume:['正整数下标，两个序列从 1 开始。组合数下标大于上标时取 0。第二条用递推算，闭式可另行核对。','Positive integer indices, both start at one. A binomial coefficient is zero below its first possible index. Recurrence checked against a closed form.'],
    math:[tex`a_n=n^2,\quad b_n=n^2+c\binom{n-1}{m}`,tex`b_{n+1}-b_n=2n+1+c\binom{n-1}{m-1}`],
    source:'Berkeley Math 128A · Polynomial interpolation and approximation · binomial recurrence',
  }),
}
