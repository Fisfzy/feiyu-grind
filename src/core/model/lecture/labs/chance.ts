import {domain} from '../physics/controls.js'
import {relations} from './chance-relations.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {binomial} from './limits-stat.js'
import {draws} from './statistics.js'

// M18. 两个明示的数据生成过程。只改变观测的切片，不把条件概率冒充干预。
// 共同原因 Z 是等概率开关，给定 Z 后 A、B 独立。共同结果 Z = A 或 B，A、B 独立输入。
export function conditioning(p:Params,t:number){
  const collider=!!p.collider,filter=t>=2?p.group!:0
  const cells=[0,0,0,0],q=p.rate!
  for(const z of [0,1])for(const a of [0,1])for(const b of [0,1]){
    if(filter&&filter!==z+1)continue
    const prob=(k:number,r:number)=>k?r:1-r
    const r=z?q:1-q
    const value=collider?Number(z===(a|b))*prob(a,q)*prob(b,q):.5*prob(a,r)*prob(b,r)
    cells[2*a+b]=cells[2*a+b]!+value
  }
  const rate=(k:number)=>{const total=cells[k]!+cells[k+1]!;return total?cells[k+1]!/total:null}
  const yes=rate(2),no=rate(0)
  // 共同原因给定后，两次独立抽取；共同结果没有筛选前也是独立抽取。
  const independent=collider?!filter:!!filter
  return {filter,collider,cells,yes,no,difference:yes===null||no===null?null:independent?0:yes-no,total:cells.reduce((a,b)=>a+b,0)}
}
const causalNote=(p:Params,t:number,zh:boolean)=>{
  const a=conditioning(p,t)
  if(!a.total)return zh?'这一组没有样本。':'This group is empty.'
  if(a.difference===null)return zh?'这一组里缺一行，没法比较两个比例。':'One row is empty. There are no two rates to compare.'
  return a.collider?(zh?'A、B 各自独立开关，任一开就亮灯。只看亮灯时，A 没开就能断定 B 开了。':'A and B switch independently. Either turns on the light. Given a lit lamp, if A is off then B must be on.'):
    (zh?'Z 同时影响 A、B。按 Z 分组，才在相同条件下比较。':'Z influences both switches. Conditioning on Z compares like with like.')
}
const seed=domain(ctl('seed','种子','Seed',1,999,17,1,'',true),0,4294967295)
export function distribution(p:Params){
  const n=p.size!,q=p.rate!,choice=p.kind!
  const mass=choice===0?Array<number>(n).fill(1/n):choice===1?[1-q,q]:binomial(n,q).mass
  const begin=choice===0?1:0
  const mean=choice===0?(n+1)/2:choice===1?q:n*q
  const variance=choice===0?(n*n-1)/12:(choice===1?1:n)*q*(1-q)
  return {mass,begin,mean,variance}
}
export function sampleMean(p:Params,t:number){
  const a=distribution(p),count=Math.round(p.trials!*t/5),rnd=draws(p.seed!)
  const histogram=a.mass.map(()=>0)
  let sum=0,last:number|null=null
  for(let i=0;i<count;i++){
    let j=0,u=rnd()
    while(j<a.mass.length-1&&u>=a.mass[j]!){u-=a.mass[j]!;j++}
    histogram[j]=histogram[j]!+1
    last=a.begin+j
    sum+=last
  }
  return {...a,count,last,histogram,average:count?sum/count:null}
}
// M20. 灰线是全体概率 P(A)，另算一条路径。即使平稳流量不变，个人状态也会换。
export function chain(p:Params,t:number){
  const random=draws(p.seed!),u=p.out!,v=p.back!,n=Math.round(p.steps!*t/6)
  const probs=[p.initial!],track=[random()<p.initial!?1:0]
  let moves=0
  for(let k=0;k<n;k++){
    const q=probs[k]!,state=track[k]!,flip=random()<(state?u:v)
    probs.push(Math.min(1,Math.max(0,q*(1-u)+(1-q)*v)))
    track.push(flip?1-state:state)
    moves+=Number(flip)
  }
  const a=probs[n]!
  return {a,n,flowAB:a*u,flowBA:(1-a)*v,steady:u+v?v/(u+v):null,probs,track,moves}
}
const chainNote=(p:Params,_t:number,zh:boolean)=>{
  if(!p.out&&!p.back)return zh?'两边都走不动，任何初始分布都平稳。':'Neither state can move. Every initial distribution is stationary.'
  if(p.out===1&&p.back===1)return zh?'每步必换边。除非从一半一半开始，概率会来回跳，不能收敛。':'Every step switches sides. Unless the start is evenly split, the distribution oscillates.'
  return zh?'看下一步两边各流出多少。流量相同，比例就不动，单条路径仍可能换边。':'Equal flows leave the proportions unchanged. A single path may still switch.'
}
export const models:Collection={
  causal:lab({
    title:['混杂与碰撞点偏差','Confounding and collider bias'],
    cue:/混杂(?:变量|因素|偏倚|偏差|与因果|是|怎么|$)|碰撞点偏差|选择偏差|因果推断|控制变量偏差|confound(?:ing|ers?)|collider bias|causal inference/i,
    why:['多控制 1 个变量，一定能让两个开关的关系更清楚吗？','Will controlling for another variable always clarify the relationship between two switches?'],
    controls:[pick('collider','Z 的角色','Role of Z',[['共同原因','Common cause'],['共同结果','Common effect']]),
      pick('group','看哪一组','Condition',[['全部','All'],['Z = 0','Z = 0'],['Z = 1','Z = 1']],2),
      ctl('rate','开关参数 q','Switch parameter q',0,1,.8,.05)],
    compare:['collider',1,0],inline:['difference','yes','no','share'],
    fields:[['difference','两行概率差','Difference','',6],['yes','A 开时 B 开','B on given A on'],['no','A 关时 B 开','B on given A off'],['share','所选组占比','Selected share']],
    data:(p,t)=>{const a=conditioning(p,t);return[a.difference??'—',a.yes??'—',a.no??'—',a.total]},
    marks:()=>[stop('all','全部','All',0),stop('filter','按 Z 选样','Condition',2),stop('end','比较比例','Compare',4)],
    hint:['点 Z 选一组，再把共同原因换成共同结果。','Select a group then switch Z between cause and effect.'],
    note:causalNote,feedback:causalNote,
    assume:['自拟开关。共同原因时 Z 等概率。给定 Z＝1 或 0，两输入各自独立，开启概率分别是 q 或 1−q。共同结果时 A、B 独立，以 q 开启，Z 取或。','Synthetic switches. For a common cause Z is fair. Given Z=1 or 0 each switch is independent with rate q or 1−q respectively. For a common effect, independent switches with rate q feed an OR gate.'],
    math:[tex`P(B=1\mid A=a,Z=z)=\tfrac{P(B=1,A=a,Z=z)}{P(A=a,Z=z)}`],
    source:'Cole et al. · Illustrating bias due to conditioning on a collider · Causal diagrams',
  }),
  expectation:lab({
    title:['随机变量的期望与方差','Expected value and variance'],
    cue:/数学期望|随机变量|期望值|期望与方差|离散均匀分布|二项分布|伯努利分布|expected value|discrete random variable|bernoulli distribution|binomial distribution/i,
    why:['一次结果根本取不到的数，能是期望吗？','Can the mean be a value a single trial can never produce?'],
    controls:[pick('kind','分布','Distribution',[['均匀','Uniform'],['伯努利','Bernoulli'],['二项','Binomial']]),
      domain(ctl('size','面数或试验数 n','Faces or trials n',1,12,6,1,'',true),1,200),
      ctl('rate','成功概率','Success rate',0,1,.25,.05),domain(ctl('trials','抽样次数','Draws',10,200,100,10,'',true),1,5000),seed],
    compare:['kind',2,0],duration:5,inline:['mean','var','avg','last'],
    fields:[['mean','期望','Mean','',6],['var','方差','Variance','',6],['avg','样本平均','Sample mean'],['last','这一次','Last draw']],
    data:(p,t)=>{const a=sampleMean(p,t);return [a.mean,a.variance,a.average??'—',a.last??'—']},
    marks:()=>[stop('start','分布','Distribution',0),stop('end','抽完','Finish',5)],
    forecast:{at:'end',direct:true,label:'期望',en:'Expected value',unit:'',scale:p=>{
      const n=p.kind===1?1:p.size!;return {min:0,max:n,step:n<=20?.05:.1,start:0}
    },read:p=>distribution(p).mean,
    explain:(p,_,zh)=>{const a=distribution(p);return zh?`把每个结果乘它的概率再相加，得到 ${fmt(a.mean,6)}。这是平衡点，不要求一次能抽到。`:`The weighted average is ${fmt(a.mean,6)}. This balance point need not be an individual outcome.`}},
    given:(p,zh)=>p.kind===0?zh?`从 1 到 ${p.size} 等可能。`:`Equally likely integers 1 to ${p.size}.`:`n = ${p.kind===1?1:p.size}, p = ${p.rate}`,
    hint:['在横轴上标出期望，再换一种分布看平均值和离散程度。','Mark the mean on the axis, then switch distributions and compare their spreads.'],
    note:['长时间的平均和单次最可能的结果是两个问题。方差按到中心的距离平方加权。','A long-run average and the most likely single outcome are different questions. Variance weights squared distances from the mean.'],
    assume:['均匀分布取 1 到 n，伯努利取 0 或 1，二项分布数 n 次独立试验中的成功数。按给定离散概率反复独立抽取。','Uniform integers 1 through n, Bernoulli 0 or 1, or successes in n independent trials. Repeated independent draws from the displayed mass.'],
    math:[tex`E[X]=\sum x_ip_i`,tex`\mathrm{Var}(X)=\sum(x_i-E[X])^2p_i`],
    source:'Penn State STAT 414 · Lessons 8 and 11',
  }),
  steady:lab({
    title:['马尔可夫链与平稳分布','Markov chains and stationary distributions'],
    cue:/马尔可夫链|马氏链|平稳分布|稳态分布|转移概率矩阵|^转移矩阵$|markov chain|stationary distribution/i,
    why:['当两边的比例稳定了，一条路径还会换边吗？','When the proportions settle, can one path still switch sides?'],
    controls:[ctl('out','从 A 去 B','A to B',0,1,.3,.05),ctl('back','从 B 去 A','B to A',0,1,.2,.05),
      ctl('initial','开始时在 A 的概率','Initial mass in A',0,1,1,.05),
      domain(ctl('steps','步数','Steps',1,50,20,1,'',true),1,5000),seed],
    duration:6,compare:['initial',.4,1],inline:['prob','target','out','back','changes'],
    fields:[['prob','在 A 的概率','P(A)','',6],['target','平稳时在 A','Stationary P(A)'],['out','下步 A 去 B','A to B flow'],['back','下步 B 去 A','B to A flow'],['changes','样本换边次数','Path switches']],
    data:(p,t,zh)=>{const a=chain(p,t);return [a.a,a.steady??(zh?'任意':'Any'),a.flowAB,a.flowBA,a.moves]},
    marks:()=>[stop('start','起点','Start',0),stop('half','中途','Half',3),stop('end','最后一步','Final step',6)],
    frame:(p,t,zh)=>(zh?'第 ':'Step ')+Math.round(p.steps!*t/6)+(zh?' 步':''),
    hint:['拖曲线上的点回看。把起始概率放在平稳分布上，看单条路径还动不动。','Scrub the probability. Try a stationary start and watch one path.'],
    note:chainNote,feedback:chainNote,
    assume:['两个状态，转移概率固定。每步的分布严格递推，单条轨迹按种子抽样。平稳分布可能不唯一，链也可能不收敛。','Two states, fixed transitions. Exact distribution recursion plus one seeded path. Stationarity need not be unique or attracting.'],
    math:[tex`p_{n+1}=p_n(1-u)+(1-p_n)v`,tex`\pi_A=\tfrac{v}{u+v}\quad(u+v>0)`],
    source:'ProbabilityCourse 11.2.6 · Stationary and Limiting Distributions',
  }),
  ...relations,
}
