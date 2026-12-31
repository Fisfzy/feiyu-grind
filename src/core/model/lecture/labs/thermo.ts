import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real} from './rigid-body.js'
import {draws} from './statistics.js'
import {transfer} from './thermo-transfer.js'

export function engine(p:Params,t:number){
  const hot=p.hot!,cold=p.cold!,R=8.31446261815324*p.moles!,g=p.adiabatic!,L=Math.log(p.expansion!),z=Math.log(hot/cold)
  const H=z/(g-1),i=Math.min(3,Math.floor(t)),u=t-i
  const logV=[L*u,L+H*u,H+L*(1-u),H*(1-u)][i]!,T=t===4?hot:[hot,hot*Math.exp(-z*u),cold,cold*Math.exp(z*u)][i]!
  const V=p.volume!*Math.exp(logV),P=R*T/V,qh=hot*R*L*Math.min(1,t),qc=cold*R*L*Math.min(1,Math.max(0,t-2))
  const deltaU=(T-hot)*R/(g-1),work=qh-qc-deltaU,eta=(hot-cold)/hot
  return {i,V,P,T,logV,L,H,z,eta,qh,qc,deltaU,work,R,ok:hot>=cold}
}
export function chambers(p:Params,t:number){
  const n=p.number!,steps=p.steps!,rnd=draws(p.seed!),right=Array.from({length:n},()=>false)
  const logs=[0],log2=Math.log(2),max=Math.floor(n/2)
  for(let i=1;i<=max;i++)logs.push(logs[i-1]!+Math.log(n-i+1)-Math.log(i))
  const S=(r:number)=>logs[Math.min(r,n-r)]!
  let k=0,active=-1,first=-1,old=0
  const stopAt=Math.min(steps,Math.round(t*steps/6)),history=[0]
  let cells=right.slice(),count=0
  for(let i=1;i<=steps;i++){
    const j=Math.floor(n*rnd())
    if(rnd()>.5){k+=right[j]?-1:1;right[j]=!right[j]}
    if(first===-1&&S(k)<S(old))first=i
    if(i===stopAt){active=j;cells=right.slice();count=k}
    history.push(S(k));old=k
  }
  return {n,max,k:count,first,history,active,cells,step:stopAt,steps,S,entropy:S(count),logP:S(count)-n*log2}
}
export const stageName=(i:number,zh:boolean)=>(zh?['等温膨胀','绝热膨胀','等温压缩','绝热压缩']:
  ['Isothermal expansion','Adiabatic expansion','Isothermal compression','Adiabatic compression'])[i]!
const reservoir=(key:string,cn:string,en:string,v:number)=>domain(ctl(key,cn,en,150,900,v,10,'K'),.1,1e6,'reservoir temperature in kelvin above zero')
const engineNote=(p:Params,t:number,zh:boolean)=>{
  const a=engine(p,t)
  if(!a.ok)return zh?'热端比冷端还低。这组条件无法按热机的方向运行。':'The designated hot side is colder. This is not a heat-engine cycle.'
  if(!a.eta)return zh?'两端温度相同，膨胀做的功要全用在压缩上，净功为 0。':'Equal reservoir temperatures give zero net work. Compression takes all expansion work back.'
  return zh?'绝热段不交换热。回到起点后内能不变，净功是热端吸热减去排给冷端的热量。':
    'The adiabats exchange no heat. Internal energy returns to its initial value. Net work is heat in minus rejected heat.'
}
const ways=(v:number)=>v<31?String(Math.round(Math.exp(v))):real(Math.exp(v%Math.LN10))+'e'+Math.floor(v/Math.LN10)
export const models:Collection={
  carnot:lab({
    title:['卡诺循环与热机效率','Carnot cycle and efficiency'],
    cue:/卡诺循环|卡诺热机|热机效率|卡诺效率|可逆热机|carnot (?:cycle|engine|efficiency)|heat engine efficiency/i,
    why:['把热机里的摩擦都去掉，吸进来的热就能全部变成功吗？','Can a frictionless cyclic engine turn every joule of absorbed heat into work?'],
    controls:[reservoir('hot','热端','Hot side',600),reservoir('cold','冷端','Cold side',300),
      positive('moles','物质的量','Amount',1,.05,'mol'),positive('volume','初体积','Initial volume',10,.5,'L'),
      domain(ctl('expansion','等温膨胀比','Isothermal expansion ratio',1.1,5,2,.1),1.000001,1e5,'expansion with positive heat input requires a volume ratio above one'),
      domain(ctl('adiabatic','热容比 γ','Heat capacity ratio',1.1,1.7,5/3,.01),1.05,2,'constant ideal-gas heat-capacity ratio above one in the supported range')],
    constraints:(p,zh)=>p.hot!<p.cold!?[zh?'热端比冷端还冷，不能按热机方向运行。调高热端或调低冷端。':'Heat engine needs a hot side at least as warm as the cold side. At equality net work vanishes.']:[],
    duration:4,primary:'cold',compare:p=>p.hot!<.4?{...p,hot:p.hot!*2}:{...p,cold:p.cold===p.hot!/2?p.hot!*.75:p.hot!/2},
    fields:[['efficiency','循环效率','Cycle efficiency','%'],['work','累计对外做功','Work to date','J'],['hot','累计吸热','Heat in','J'],['cold','累计排热','Heat out','J'],
      ['temperature','温度','Temperature','K'],['volume','体积','Volume','L'],['pressure','压强','Pressure','kPa']],
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- kept verbatim reference numerical code
    data:(p,t,zh)=>{const a=engine(p,t);return a.ok?[a.eta*100,a.work,a.qh,a.qc,a.T,a.V,a.P].map(real):Array(7).fill(zh?'热端过低':'Order reversed')},
    inline:['work','hot','cold','efficiency','temperature','pressure','volume'],
    marks:()=>['A','B','C','D','return'].map((key,i)=>stop(key,i?'完成'+stageName(i-1,true):'开始',i?'After '+stageName(i-1,false):'Start',i)),
    frame:(_,t,zh)=>t===4?zh?'回到起点':'Back at A':stageName(Math.floor(t),zh),
    hint:['沿 p–V 线拖动，比较吸热和排热。试着让两个热源一样热。','Scrub the p–V curve. Compare heat intake and rejection. Set equal reservoir temperatures.'],
    note:engineNote,feedback:engineNote,
    assume:['理想气体，可逆准静态，两段等温、两段绝热。温度用 K。热容比恒定。累计功以气体对外做功为正。','Reversible quasistatic ideal gas with two isotherms and two adiabats. Temperatures in K. Constant heat capacity ratio. Work by the gas is positive.'],
    caption:['每段进度等长。比值很大时切到双对数轴，这时不能用图上面积读功。','Equal playback time per stage. For large ratios both axes are logarithmic. In that view area is not work.'],
    math:[tex`PV=nRT,\quad PV^\gamma=\text{const}\quad\text{(adiabatic)}`,tex`W_{\rm cycle}=Q_h-Q_c,\quad\eta=1-T_c/T_h`],
    source:'OpenStax University Physics 2, 4.5 · The Carnot cycle',
  }),
  entropy:lab({
    title:['扩散、熵与微观状态数','Entropy and microstates'],
    cue:/热力学熵|微观状态数|玻尔兹曼熵|气体扩散|熵增原理|^熵增$|熵与微观状态|entropy and microstates|boltzmann entropy|entropy of mixing|ehrenfest urn/i,
    why:['粒子从一侧散开以后，左右数目会每一步都更接近一半吗？','After release from one side, must the two counts get closer to equal at every step?'],
    controls:[domain(ctl('number','粒子数','Particles',2,40,8,1,'',true),1,4096,'positive whole count of labelled particles, up to 4096'),
      domain(ctl('steps','更新步数','Updates',10,200,40,1,'',true),1,20000,'positive whole number of updates, up to 20000'),
      domain(ctl('seed','种子','Seed',1,999,42,1,'',true),0,4294967295,'32-bit seed')],
    duration:6,compare:p=>({...p,seed:(p.seed!+1)%4294967296}),primary:'seed',
    fields:[['S','熵除以 kB','Entropy / kB'],['count','微观状态数','Multiplicity'],['right','右边个数','Right count'],['probability','平衡时该计数的概率','Equilibrium count probability']],
    data:(p,t)=>{const a=chambers(p,t);return [real(a.entropy),ways(a.entropy),a.k,a.logP< -26?'10^('+real(a.logP/Math.LN10)+')':real(Math.exp(a.logP))]},
    inline:['right','count','S'],
    marks:p=>{const a=chambers(p,0)
      return [stop('start','都在左边','All left',0),...(a.first>=0?[stop('before','首次下降前','Before first dip',6*(a.first-1)/a.steps),
        stop('dip','熵首次下降','First entropy dip',6*a.first/a.steps)]:[]),stop('end','最后一步','Last step',6)]},
    frame:(p,t,zh)=>(zh?'第 ':'Step ')+Math.round(t*p.steps!/6)+(zh?' 步':''),
    hint:['拖曲线上的点回看一次计数波动。换一个种子，看看是否每次都在同一步下降。','Scrub a count fluctuation. Change seed and check when the next dip appears.'],
    note:['同样是左、右两个格，均分的安排通常远多于全在左边。少量粒子会往回走，某次计数对应的熵也能下降。','An even split usually has many more assignments than all left. A small sample can fluctuate back, lowering the entropy of the observed count.'],
    assume:['等容两格简化模型。每步随机选 1 个带编号的粒子，等概率留在原格或换格。只计左右归属，读数为该宏观计数的玻尔兹曼熵。','Two equal cells. Choose one labeled particle uniformly each update and either keep or switch it with equal probability. Only side assignments count. Displayed entropy is Boltzmann entropy for this count.'],
    caption:['位置只表示在哪一侧。图上最多画 64 个，曲线按全部粒子重算。','Positions show membership only. Up to 64 drawn, all included in the curve.'],
    math:[tex`\Omega(k)=\binom Nk,\quad S=k_B\ln\Omega,\quad P_{\rm eq}(k)=\Omega/2^N`],
    source:'OpenStax University Physics 2, 4.7. Modified Ehrenfest two-urn model with holding probability 1/2.',
  }),
  ...transfer,
}
