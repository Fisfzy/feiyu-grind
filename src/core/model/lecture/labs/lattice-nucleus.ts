import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// A → B → C。相同或接近的半衰期用可去奇点极限。刚开始 C 很小时直接积分级数，避免两次相减。
export function populations(p:Params,t:number){
  const seconds=t*p.parent!/2,x=Math.LN2*t/2,y=Math.LN2*seconds/p.child!,d=Math.abs(x-y)
  const small=Math.min(x,y),kernel=Math.exp(-small)*(d?-Math.expm1(-d)/d:1)
  const A=Math.exp(-x),B=x*kernel
  // 到达 C 只取决于两段等待时间之和。先取较慢的一段，避免用两个大数相减算极小的 C。
  let C=-Math.expm1(-small)-small*kernel
  if(Math.max(x,y)<.25){
    let sum=1/2,h=1,f=2
    for(let j=1;j<=13;j++){
      h=h*x+y**j;f*=-(j+2);sum+=h/f
    }
    C=x*y*sum
  }
  return {seconds,A,B,C,feed:A*Math.LN2/p.parent!,loss:B*Math.LN2/p.child!}
}
export const peakB=(p:Params)=>{
  const d=p.parent!/p.child!-1
  return 2*(d<-.5?Math.log(p.parent!/p.child!)/d:d?Math.log1p(d)/d:1)/Math.LN2
}

// AME2020 Table I · mass_1.mas20。保留质量过剩 (keV) 的表值，以下结合能按表中每核子 keV 算。
// 选取一条轻重核参照线。连线引导视线，不对不存在的同位素插值。
export const nuclides=[
  [4,2,'He',7073.9156,2424.91587],[6,3,'Li',5332.3312,14086.88044],[8,4,'Be',7062.4356,4941.672],
  [12,6,'C',7680.1446,0],[16,8,'O',7976.2072,-4737.00217],[20,10,'Ne',8032.2412,-7041.93217],
  [24,12,'Mg',8260.7103,-13933.578],[28,14,'Si',8447.7445,-21492.79711],[32,16,'S',8493.1301,-26015.53714],
  [40,20,'Ca',8551.3046,-34846.402],[56,26,'Fe',8790.3563,-60607.163],[62,28,'Ni',8794.5555,-66746.440],
  [84,36,'Kr',8717.4473,-82439.34527],[98,42,'Mo',8635.1691,-88115.980],[104,41,'Nb',8453.3832,-71810.997],
  [120,50,'Sn',8504.4880,-91097.741],[136,54,'Xe',8396.1889,-86429.170],[208,82,'Pb',7867.4530,-21748.519],
] as const
export const splits=[[8,4,4],[12,8,4],[16,12,4],[208,104,104]] as const
export function balance(p:Params){
  const [n,d,e]=splits[p.channel!]!,get=(v:number)=>nuclides.find(a=>a[0]===v)!
  const source=get(n),one=get(d),two=get(e)
  const left=p.reverse?[one,two]:[source],right=p.reverse?[source]:[one,two]
  const side=(s:typeof left)=>({
    names:s.map(k=>k[0]+k[2]).join(' + '),A:s.reduce((v,k)=>v+k[0],0),Z:s.reduce((v,k)=>v+k[1],0),
    excess:s.reduce((v,k)=>v+k[4],0)/1000,B:s.reduce((v,k)=>v+k[3]*k[0],0)/1000,
  })
  const a=side(left),b=side(right)
  return {source,one,two,a,b,q:a.excess-b.excess}
}
const life=(key:string,name:string,en:string,v:number)=>domain(ctl(key,name,en,.1,10,v,.1,'s'),1e-15,1e30,'positive half-life in seconds')
export const nuclei:Collection={
  daughter:lab({
    cue:/放射性(?:衰变|半衰期|核素)|衰变(?:链|级联|系列|平衡|常数)|母核.{0,6}(?:子核|半衰期|衰变)|原子核衰变|核衰变|核素半衰期|radioactive (?:half.life|decay)|decay chain|decay series|Bateman equations?|nuclear decay|parent.daughter decay/i,
    title:['放射性衰变链与半衰期','Radioactive decay chain and half-life'],
    why:['母核过了 2 个半衰期。还剩多少母核？消失的部分都堆在子核里了吗？','Two parent half-lives have passed. How many parents remain? Did every loss accumulate as a daughter?'],
    controls:[life('parent','母核半衰期','Parent half-life',2),life('child','子核半衰期','Daughter half-life',1)],
    duration:8,compare:p=>({...p,child:p.child===p.parent?p.parent!>1e-14?p.parent!/2:p.parent!*2:p.parent!}),primary:'child',
    fields:[['parentN','母核 A','Parent A','%',5],['daughterN','子核 B','Daughter B','%',5],['finalN','末核 C','Stable C','%',5],
      ['feed','B 生成率','B production','s⁻¹',6],['loss','B 衰变率','B decay','s⁻¹',6]],
    data:(p,t)=>{const a=populations(p,t);return [a.A*100,a.B*100,a.C*100,a.feed,a.loss]},
    inline:['parentN','daughterN','finalN'],
    marks:p=>{
      const peak=peakB(p)
      const m=[stop('start','初始','Initial',0),stop('first','减半一次','First half-life',2),stop('twice','减半两次','Two half-lives',4),stop('end','4 个半衰期','Four half-lives',8)]
      if(peak>=8||peak<1e-8)return m
      const here=m.find(a=>Math.abs(a.t-peak)<1e-9)
      if(here){here.zh+=' · B 最多';here.en+=' · B peak'}else m.push(stop('peak','B 最多','B peak',peak))
      return m.sort((a,b)=>a.t-b.t)
    },
    frame:(p,t)=>digits(p.parent!*t/2,6)+' s',
    forecast:{at:'twice',label:'母核 A',en:'Parent A',unit:'%',direct:true,scale:()=>({min:0,max:100,step:.1,start:50}),
      read:(p,t)=>populations(p,t).A*100,
      explain:(_,__,zh)=>zh?'第二次减半只作用于还剩的母核。余下 25%，另 75% 分在 B 和 C。':'The second interval halves the remaining parents. A keeps 25%. B and C share 75%.'},
    given:(p,zh)=>'A → B → C　·　'+(zh?'起初全是 A，半衰期 A、B 各为 ':'All A initially. Half-lives of A, B are ')+p.parent+' s、'+p.child+' s',
    hint:['拖竖线，找 B 从增多转为减少的时刻。再把 B 的半衰期调到和 A 一样。','Drag the time line to find when B stops growing. Give B the same half-life as A.'],
    note:(p,t,zh)=>{
      const a=populations(p,t),ratio=a.feed-a.loss
      return Math.abs(ratio)<1e-9*Math.max(a.feed,a.loss)?(zh?'B 的生成和衰变一样快，这时 B 最多。':'B peaks when its production and decay rates agree.'):
        ratio>0?(zh?'A 不断变成 B。现在补进 B 的比流向 C 的多。':'A feeds B faster than B feeds C.'):
        (zh?'A 还在变成 B，但 B 流向 C 更快。':'A still feeds B, but B feeds C faster.')},
    assume:['无分支，C 稳定。每个母核只追踪一个后继核。纵轴和变化率都以初始核数为基准。曲线给出期望占比。','Unbranched. C is stable. Follow one descendant per nucleus. Expected fractions and rates are relative to the initial population.'],
    caption:['横轴按母核半衰期 Tₐ 计。播放速度按题设换算。','Time in parent half-lives. Playback rescales with Tₐ.'],
    math:[tex`\lambda_i=\ln 2/T_i,\quad A=e^{-\lambda_A t}`,
      tex`B=\lambda_A\frac{A-e^{-\lambda_Bt}}{\lambda_B-\lambda_A},\quad C=1-A-B`,
      tex`\lambda_A=\lambda_B\Rightarrow B=\lambda_A t A`],
    source:'Gilmore · Practical Gamma-ray Spectroscopy, ch. 1 · Michigan, Radioactive decay',
  }),
  bindingcurve:lab({
    cue:/核(?:的)?结合能|比结合能|平均结合能|结合能曲线|质量亏损|核(?:裂变|聚变)|裂变(?:与|和)聚变|binding energy (?:per nucleon|curve)|nuclear (?:binding energy|fusion|fission)|fission and fusion|nuclear mass defect/i,
    title:['核结合能曲线、裂变与聚变','Nuclear binding energy, fission and fusion'],
    why:['拆开同样多的核子，有的反应放能，有的吸能。只凭“分裂”能判断符号吗？','Splitting can release or absorb energy. Can the word fission tell you the sign?'],
    controls:[pick('channel','原子核组合','Nuclei',[['8Be','8Be'],['12C','12C'],['16O','16O'],['208Pb','208Pb']],2),
      pick('reverse','反应方向','Direction',[['拆开','Split'],['合并','Combine']])],
    compare:['reverse',1,0],duration:6,
    fields:[['q','反应能 Q','Energy release','MeV',5],['A','质量数合计','Mass number','',0],['Z','质子数合计','Total protons','',0],
      ['before','起始总结合能','Initial binding','MeV',5],['after','末态总结合能','Final binding','MeV',5]],
    inline:['q','A','Z'],
    data:(p,t)=>{const {q,a,b}=balance(p);return [t>=6?q:'—',a.A,a.Z,a.B,t>=3?b.B:'—']},
    marks:()=>[stop('start','反应前','Before',0),stop('both','核对两边','Both sides',3),stop('end','比较总能量','Compare totals',6)],
    frame:(_,t,zh)=>t<3?(zh?'起始核':'Initial') :t<6?(zh?'核对核子数':'Check counts'):'Q',
    hint:['点另一个原子核，再将反应反过来。看总结合能的差怎样变号。','Pick another nucleus. Reverse the reaction and watch the total binding difference change sign.'],
    note:(p,t,zh)=>t<6?(zh?'图上是平均到每个核子的值。先乘回质量数，再把同一边的核加起来。':'Multiply by mass number to undo the average. Add nuclei on each side.'):
      balance(p).q>0?(zh?'末态静质量更小，多出的能量可以释放。能量账允许，不能据此判断反应快慢。':'Lower final rest mass allows energy release. This alone says nothing about the rate.'):
      (zh?'末态静质量更大。要补进能量，光靠拆开或合并做不到。':'Final rest mass is larger. Extra energy must come from somewhere.'),
    assume:['取 AME2020 原子质量差，只算指定基态通道的能量账。忽略电子束缚差等修正，不推算发生率、分支或路径。','AME2020 atomic mass differences for specified ground states. Ignore electronic binding corrections. No rates, branching or mechanism inferred.'],
    caption:['横轴按质量数的平方根排。点为核素样本，连线只引导视线。','Square-root spacing in mass number. Sampled nuclides. Lines only guide the eye.'],
    math:[tex`B=\bar B A,\quad Q=(\sum M_i-\sum M_f)c^2`,tex`\sum A_i=\sum A_f,\quad\sum Z_i=\sum Z_f`],
    source:'Wang et al. · AME2020 Table I · mass_1.mas20 · excess in keV, binding per nucleon in keV',
  }),
}
