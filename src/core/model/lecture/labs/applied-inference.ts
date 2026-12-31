import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

// 三组各 3 点，组内偏差 −s,0,s。检验任一两组用总残差的 6 个自由度。
// 双侧 t6 尾概率以 u=t/sqrt(t²+6) 换元后是 15/8 ∫[u,1](1−z²)²dz。
export function tTail(t:number){
  const u=Math.abs(t)/Math.hypot(t,Math.sqrt(6)),y=6/(6+t*t)/(1+u)
  return Math.min(1,y**3*(20-15*y+3*y*y)/8)
}
export const pairs=[[0,1],[1,2],[0,2]] as const
const term=(x:number,expected:number)=>x?x*Math.log(x/expected):0
const logChance=(x:number,n:number)=>x===0?'−∞':x===n?'+∞':digits(Math.log(x/(n-x)),5)
export function groups(p:Params,t:number){
  const s=p.spread!,means=[p.a!,p.b!,p.c!],n=p.size!,hits=[p.left!,p.mid!,p.right!]
  const mean=means.reduce((a,b)=>a+b,0)/3
  const between=3*means.reduce((v,x)=>v+(x-mean)**2,0),within=6*s*s,F=between/(2*s*s),tail=(1+F/3)**-3
  const ps=pairs.map(([i,j])=>tTail((means[i]!-means[j]!)/(s*Math.sqrt(2/3))))
  const total=hits.reduce((a,b)=>a+b,0),pool=total/(3*n),invalid=hits.some(x=>x>n)
  const logits=invalid?[]:hits.map(x=>logChance(x,n))
  const pieces=invalid?[]:hits.map(x=>2*(term(x,total/3)+term(n-x,n-total/3)))
  const deviance=Math.max(0,pieces.reduce((a,b)=>a+b,0))
  const small=Math.min(total/3,n-total/3)<5
  const threshold=p.alpha!/(p.correct?3:1)
  return {s,means,mean,between,within,F,tail,ps,hits,n,total,pool,invalid,logits,pieces,deviance,small,
    threshold,part:Math.min(3,Math.floor(t/2)),binary:!!p.binary,chi:Math.exp(-deviance/2)}
}
const location=(key:string,v:number)=>domain(ctl(key,'均值 '+key.toUpperCase(),'Mean '+key.toUpperCase(),-3,3,v,.1),-1e6,1e6)
const yes=(k:string,v:number,name:string)=>domain(ctl(k,name+' 成功数',name+' successes',0,20,v,1,'',true),0,1e6)
const issue='Success counts must not exceed group size'
const risk=(v:number)=>v===0?'< 1e-300':v<1e-5?digits(v,5):v

// 每次改条件重建；播放、拖回只按前缀读数。缓存只跟随当前条件对象。
function prepare(p:Params){
  const a=p.alpha!,b=p.beta!,s=p.hits!,n=s+p.misses!
  const series=Uint8Array.from({length:n},(_,i)=>Number(i>=n-s))
  const u=draws(p.seed!)
  if(p.shuffle)for(let i=n-1;i>0;i--){
    const j=Math.floor(u()*(i+1)),x=series[i]!
    series[i]=series[j]!;series[j]=x
  }
  const allocate=draws((p.seed!+871)>>>0)
  const group=Uint8Array.from({length:n},(_,i)=>Number(i>=Math.ceil(n/2)))
  if(p.block)for(let i=0;i<n;i+=2){
    const r=Number(allocate()>.5)
    group[i]=r
    if(i+1<n)group[i+1]=1-r
  }
  const prior=a/(a+b),averages=new Float64Array(n+1)
  const hits=new Uint32Array(n+1),pairs=new Uint32Array(n+1)
  const cA=new Uint32Array(n+1),sA=new Uint32Array(n+1)
  averages[0]=prior
  for(let i=0;i<n;i++){
    const y=series[i]!
    hits[i+1]=hits[i]!+y
    pairs[i+1]=pairs[i]!+y*(series[i-1]??0)
    cA[i+1]=cA[i]!+Number(!group[i])
    sA[i+1]=sA[i]!+Number(!group[i])*y
    averages[i+1]=(a+hits[i+1]!)/(a+b+i+1)
  }
  return {prior,series,group,n,hits,pairs,cA,sA,averages}
}
const prefix=new WeakMap<Params,{key:string;data:ReturnType<typeof prepare>}>()
export function updating(p:Params,t:number){
  const key=[p.alpha,p.beta,p.hits,p.misses,p.shuffle,p.block,p.seed].join('/')
  let stored=prefix.get(p)
  if(stored?.key!==key){stored={key,data:prepare(p)};prefix.set(p,stored)}
  const {prior,series,group,n,hits,pairs,cA,sA,averages}=stored.data
  const a=p.alpha!,b=p.beta!,k=Math.min(n,Math.floor(n*t/6+1e-9))
  const count=hits[k]!,runs=pairs[k]!,ca=[cA[k]!,k-cA[k]!],ya=[sA[k]!,count-sA[k]!]
  const weight=(a+b)/(a+b+k),value=(a+count)/(a+b+k),empirical=k?count/k:0
  const cross=runs-empirical*(2*count-(series[0]??0)-(series[k-1]??0))+(k-1)*empirical**2
  const corr=count&&count!==k?cross/(k*empirical*(1-empirical)):null
  const diff=ca[0]&&ca[1]?ya[1]!/ca[1]-ya[0]!/ca[0]:null
  return {prior,value,weight,empirical,corr,diff,ca,ya,group,series,averages,n,k,count}
}
const shape=(key:string,label:string,v:number)=>domain(ctl(key,label,label,.1,20,v,.1),1e-6,1e8,'Beta shapes must be positive')
const num=(key:string,label:string,en:string)=>domain(ctl(key,label,en,0,60,10,1,'',true),0,1e5,'up to 100000 observations of each outcome')
export const analysis:Collection={
  groupmeans:lab({
    cue:/方差分析|多重比较|多重检验|广义线性模型|二项逻辑回归|\bANOVA\b|analysis of variance|Bonferroni|multiple comparisons?|generalized linear models?|\bGLM\b/i,
    title:['方差分析与广义线性模型','ANOVA and generalized linear models'],
    why:['同一批数据，有一对的 p 值不到 0.05。三组一起检验也一定低于 0.05 吗？','A pair gives p below 0.05. Must the overall three-group test also give p below 0.05?'],
    controls:[pick('binary','数据','Outcome',[['连续值','Continuous'],['成功次数','Counts']]),location('a',-1.1),location('b',0),location('c',1.1),
      domain(ctl('spread','组内标准差','Within SD',.1,3,1,.1),1e-5,1e5),
      pick('correct','两两阈值','Pair thresholds',[['各用 α','Individual α'],['Bonferroni','Bonferroni']]),
      domain(ctl('alpha','显著性水平','Significance',.01,.15,.05,.01),1e-8,.999999),
      domain(ctl('size','每组试验数','Trials per group',1,50,20,1,'',true),1,1e6),
      yes('left',3,'A'),yes('mid',10,'B'),yes('right',17,'C')],
    constraints:(p,zh)=>p.binary&&groups(p,0).invalid?[zh?'成功数不能超过每组的试验次数。':issue]:[],
    compare:p=>p.binary?{...p,left:p.left===p.right?(p.left===0?p.size!:0):p.right!}:{...p,correct:1-p.correct!},duration:6,
    fields:[['p','整体 p','Global p','',7],['test','F 或 G²','F or G²','',6],['cut','每对阈值','Pair threshold','',7],
      ['count','低于阈值的对数','Pairs below cutoff'],['between','组间平方和','Between SS'],['within','组内平方和','Within SS']],
    data:(p,t,zh)=>{const a=groups(p,t)
      if(a.binary)return a.invalid?[zh?'成功数超过组大小':issue,'—','—','—','—','—']:
        [a.small?'—':risk(a.chi),a.deviance,'—','—','—','—']
      return [risk(a.tail),a.F,a.threshold,a.ps.filter(v=>v<a.threshold).length,a.between,a.within]},
    marks:()=>[stop('start','数据','Data',0),stop('means','各组中心','Group fits',2),stop('global','整体检验','Overall test',4),stop('end','分开核对','Check separately',6)],
    hint:['拖每组的中心，比较整体检验和 3 对比较。改为成功次数，换用二项分布和 logit。','Drag each group center. Compare the overall test to three pairwise checks. Switch to counts for binomial logit.'],
    note:(p,t,zh)=>{const a=groups(p,t)
      if(a.binary)return a.invalid?(zh?'成功数不能超过每组试验数。':issue):a.small?(zh?'合并后的期望频数小于 5，只列偏差，不报渐近 p 值。':'Expected count below 5. Show deviance without an asymptotic p-value.'):
        (zh?'比较共用成功率和各组各估一个成功率。成功数在边界时，组的 logit 没有有限估计。':'Compare one probability with three fitted proportions. Endpoint counts have no finite group logit.')
      return zh?'整体 F 检验问 3 个均值是否相同。Bonferroni 把总阈值分给 3 对，不要求 3 次检验互相独立。':'The F-test checks equality of all three means. Bonferroni splits α over three pairs without assuming independence.'},
    assume:['连续值每组 3 点，样本标准差相同。F 和共用残差的双侧 t 按独立同方差正态误差算。计数模式假定独立二项，各组等大，G² 用自由度 2 的卡方近似。','Three values per group, equal sample SD. F and pooled two-sided t assume independent normal errors of equal variance. Counts use independent equal-size binomials and an asymptotic chi-square with 2 df.'],
    math:[tex`F=(SS_B/2)/(SS_W/6)`,tex`t_{ij}=(\bar x_i-\bar x_j)/(s\sqrt{2/3})`,tex`\mathrm{logit}(p)=\ln[p/(1-p)]`,tex`G^2=2\sum O\ln(O/E)`],
    source:'Ohio University · Exploratory One-Way ANOVA · Penn State STAT 504, Binary Logistic Regression',inline:['p','test','cut','count','between','within'],
  }),
  priorupdate:lab({
    cue:/贝叶斯更新|贝叶斯推断|贝叶斯推理|共轭先验|后验均值|先验分布|实验设计|时间序列自相关|一阶自相关|Bayesian updat|beta[- ]binomial|Bayesian inference|conjugate prior|experimental design|lag.one autocorrelation|time series autocorrelation/i,
    title:['贝叶斯更新、实验设计与时间序列自相关','Bayesian updating, experimental design and lag-one autocorrelation'],
    why:['先验和数据相冲突，最后听谁的？如果成功全挤在后半段，还能直接比较前后两组吗？','Will the prior always win? If successes cluster late, can we fairly compare an early and a late group?'],
    controls:[shape('alpha','α',8),shape('beta','β',2),num('hits','成功','Successes'),num('misses','失败','Failures'),
      pick('shuffle','顺序','Order',[['先失败','Failures first'],['打散','Shuffle']]),
      pick('block','分配','Assignment',[['前后分组','Early vs late'],['两两随机','Random per pair']]),
      domain(ctl('seed','种子','Seed',1,999,17,1,'',true),0,4294967295)],
    duration:6,compare:['block',1,0],inline:['mean','weight','lag','diff','n'],
    fields:[['mean','后验均值','Posterior mean','',8],['weight','先验权重','Prior weight','',8],['lag','一阶自相关','Lag-one autocorrelation','',7],
      ['diff','B 减 A 成功率','B minus A rate','',7],['n','观测数','Observations']],
    data:(p,t)=>{const a=updating(p,t);return[a.value,a.weight,a.corr??'—',a.diff??'—',a.k]},
    frame:(p,t)=>'n = '+Math.floor((p.hits!+p.misses!)*t/6+1e-9),
    marks:p=>[stop('start','只有先验','Prior',0),...(p.misses&&p.hits&&!p.shuffle?[stop('break','首个成功前','Before first success',6*p.misses/(p.misses+p.hits))]:[]),stop('end','全部观测','All data',6)],
    given:(p,zh)=>zh?`先验 Beta(${p.alpha}, ${p.beta})，后来观察到 ${p.hits} 次成功、${p.misses} 次失败。按独立同分布来算。`:
      `Beta(${p.alpha}, ${p.beta}) prior, ${p.hits} successes and ${p.misses} failures. Assume identical independent trials.`,
    forecast:{at:'end',direct:true,label:'后验均值',en:'Posterior mean',unit:'',
      scale:()=>({min:0,max:1,start:.5,step:.01}),digits:5,read:p=>updating(p,6).value,
      explain:(p,t,zh)=>{const a=updating(p,t)
        return zh?`先验均值的权重是 ${digits(100*a.weight,5)}%。样本越多，先验占比越小。`:`The prior mean has weight ${digits(100*a.weight,5)}%. Its share falls as the sample grows.`}},
    hint:['横拖看数据怎样拉动均值。保留观测和次序，只把前后分组改成每两次随机分给 A、B。','Scrub the mean. Keep observations and order fixed and assign A and B randomly within pairs.'],
    note:['贝叶斯计算先假定各次独立、成功率固定。这里人为安排先后，分组不改变结果。若时间本身有影响，要另建时间模型。','The update assumes independent trials and constant probability. Assignment has no effect in this constructed sequence. Time effects need their own model.'],
    assume:['Beta 先验，二元等间隔观测。自相关分母取全段平方和，常数序列不定义。按对随机分配，落单的随机给一组。','Beta prior, equally spaced binary outcomes. Lag one uses full centered sum of squares and is undefined for constant samples. Assign pairs randomly and randomize an odd remainder.'],
    math:[tex`p\mid y\sim\mathrm{Beta}(\alpha+s,\beta+n-s)`,tex`E[p\mid y]=(\alpha+s)/(\alpha+\beta+n)`,tex`r_1=\frac{\sum_{i=2}^n d_i d_{i-1}}{\sum_i d_i^2},\quad d_i=y_i-\bar y`],
    source:'Bayes Rules! Ch. 3, Beta-Binomial Bayesian Model · NIST 1.3.5.12 and 4.4.4.3, Autocorrelation and Drift',
  }),
}
