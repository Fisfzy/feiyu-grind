import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 每个开关有 ±c 两个门槛。初始一上一下成对。走过哪些门槛只由时钟位置确定。
const cycle=[0,1,0,-1,0,1]
export function domainState(p:Params,t:number){
  const peak=p.peak!,coercive=p.coercive!,limit=Math.max(0,Math.min(5,t))
  const thresholds=Array.from({length:12},(_,i)=>{
    const c=coercive*(i+1)/8
    // 峰值恰在门槛上时，正反两程的跳变点都应落在峰顶。
    return Math.abs(c-peak)<=Number.EPSILON*c?peak:c
  })
  const spins=thresholds.flatMap(()=>[-1,1]),history=[{H:0,M:0,t:0}]
  let M=0,H=0
  for(let j=0;j<limit;j++){
    const dir=cycle[j+1]!-cycle[j]!,from=cycle[j]!*peak,until=Math.min(1,limit-j)
    H=from+dir*peak*until
    for(const [i,c] of thresholds.entries()){
      if(!peak||c>peak||dir*H<=0)continue
      // 只有从零向峰值的一程能越过对应门槛。直接比较到达时刻，避免按整个峰值放宽门槛。
      const arrival=j+c/peak
      if(arrival-limit>Number.EPSILON*arrival)continue
      const tick=Math.min(limit,arrival),transition=dir*c
      history.push({H:transition,M,t:tick})
      spins[2*i]=dir;spins[2*i+1]=dir
      M=spins.reduce((s,x)=>s+x)/spins.length
      history.push({H:transition,M,t:tick})
    }
    history.push({H,M,t:j+until})
  }
  return {H,M,spins,history,thresholds,positive:spins.filter(v=>v>0).length}
}

// 两流体近似及 London 平板解。cosh 商改写为非正指数，避免厚板溢出。
export function cooling(p:Params,t:number){
  const tc=p.tc!,target=p.temp!,d=p.half!,applied=p.applied!,initial=Math.max(1.25*tc,target)
  // 在场比空间判定终温，避免先开方再乘 Tc 把相等的温度推到超导一侧。
  const atEnd=target>0&&target<tc&&applied>0&&applied<1&&Math.abs(1-(target/tc)**2-applied)<=2*Number.EPSILON
  const threshold=atEnd?target:tc*Math.sqrt(Math.max(0,1-applied))
  const boundary=p.ideal?tc:threshold
  const crossing=initial<=target||boundary<target?null:boundary===target?6:6*(initial-boundary)/(initial-target)
  // 与回看按钮和图中标记共享同一个时刻，临界点本身属于正常态。
  const onMark=crossing!==null&&Math.abs(t-crossing)<=Number.EPSILON*crossing
  const T=t>=6?target:onMark?boundary:initial+(target-initial)*t/6,ratio=T/tc
  const critical=!p.ideal&&onMark&&applied<=1?applied:ratio<1?1-ratio**2:0
  const superconducting=!p.ideal&&T<threshold,perfect=!!p.ideal&&T<tc
  const lambda=superconducting?1/Math.sqrt(1-ratio**4):null
  function profile(x:number){
    if(!lambda)return applied
    return applied*(Math.exp((x-d)/lambda)+Math.exp((-x-d)/lambda))/(1+Math.exp(-2*d/lambda))
  }
  return {T,initial,d,critical,threshold,crossing,perfect,superconducting,lambda,profile,center:profile(0)}
}
export const materials:Collection={
  domains:lab({
    cue:/磁滞(?:回线|现象)?|磁畴|矫顽力|铁磁性|剩磁|magnetic hysteresis|ferromagnet|magnetic domains?|hysteresis loop/i,
    title:['磁畴和磁滞回线','Magnetic domains and hysteresis loops'],
    why:['外场回到 0，磁化也一定回到 0 吗？同一块铁前后两次撤掉外场会怎样？','Must magnetization vanish when the field returns to zero? Compare two field removals.'],
    controls:[domain(ctl('peak','峰值外场','Peak field',0,2,1,.125,'A/m'),0,1e7),
      domain(ctl('coercive','门槛尺度','Switching scale',.25,2,1,.125,'A/m'),1e-6,1e7,'positive switching thresholds')],
    duration:5,compare:['peak',.5,1],
    fields:[['mag','归一化磁化','M / Ms','',6],['strength','当前外场','Field','A/m',6],['up','正向小区','Positive domains','',0],
      ['down','反向小区','Negative domains','',0]],
    inline:['mag','strength','up','down'],
    data:(p,t)=>{const a=domainState(p,t);return [a.M,a.H,a.positive,24-a.positive]},
    marks:()=>[stop('start','初始抵消','Balanced',0),stop('plus','正向峰值','Peak',1),stop('off','第一次撤场','Field off',2),
      stop('minus','反向峰值','Reverse',3),stop('again','再次撤场','Off again',4),stop('end','回到正峰','Positive peak',5)],
    hint:['拖外场路径，停在 3 次外场为 0 的位置。比较箭头朝向的数量，再换峰值。','Scrub the field history. Compare arrow counts at the three zero-field instants, then change the peak.'],
    note:(_p,_t,zh)=>zh?'每对小区有相同翻转门槛。反向外场没过负门槛，曾翻到正向的小区仍指向正向。开头总和为 0，两种方向都在。':'Each pair has the same switching threshold. A positive domain stays positive until the negative threshold is crossed. Zero initial sum includes both signs.',
    assume:['24 个独立等权矩形磁滞单元，门槛为 ±jH₀/8，j=1…12，等号时翻转。忽略相互作用、畴壁和温度。按给定历史重放。','24 independent equal rectangular hysterons. Switch at ±jH₀/8 including equality, j=1…12. No interactions, wall motion or temperature. Prescribed field history.'],
    caption:['箭头是等权磁区示意。折线给出施加外场的顺序，横轴 H 可往返。','Equal-weight regions. The piecewise path follows the applied field, which reverses direction.'],
    math:[tex`M/M_s=\frac{1}{24}\sum_i s_i,\quad s_i=\pm1`],
    source:'Modelica, Preisach elementary hysteresis operators · Cornell CBETA 045, hysteresis and degaussing',
  }),
  meissner:lab({
    cue:/迈斯纳|梅斯纳|超导(?:体|电性|现象|临界温度)?|伦敦穿透|meissner|superconduct(?:or|ivity|ing)|london penetration/i,
    title:['超导临界温度与迈斯纳效应','Superconductivity and the Meissner effect'],
    why:['先加磁场，再冷却。如果材料只变成零电阻，原先穿过它的磁场会自己消失吗？','Field first, cooling second. Would zero resistance alone expel the field already inside?'],
    controls:[pick('ideal','模型','Model',[['超导平板','Superconductor'],['理想导体','Perfect conductor']]),
      domain(ctl('tc','零场临界温度','Zero-field Tc',1,20,7.2,.1,'K'),.001,1000,'positive transition temperature'),
      domain(ctl('temp','冷却终温','Final temperature',0,15,3.6,.1,'K'),0,2000),
      domain(ctl('applied','外场 / Bc(0)','Applied / Bc(0)',0,1,.2,.01),0,10),
      domain(ctl('half','半厚度 / λ₀','Half-thickness / λ₀',5,40,10,1),1,1e4,'slab at least one zero-temperature penetration depth on either side')],
    duration:6,compare:['ideal',1,0],
    fields:[['center','中心场 / Bc(0)','Center / Bc(0)','',7],['temp','温度','Temperature','K',6],['limit','临界场比','Bc(T) / Bc(0)','',6],
      ['depth','穿透深度 / λ₀','Depth / λ₀','',6],['state','状态','State']],
    data:(p,t,zh)=>{const a=cooling(p,t)
      return [a.center,a.T,p.ideal?'—':a.critical,a.lambda??'—',a.superconducting?zh?'超导':'Superconducting':a.perfect?zh?'磁通保持':'Frozen flux':zh?'正常态':'Normal']},
    inline:['center','temp','state'],
    marks:p=>{
      const t=cooling(p,6).crossing
      return [stop('start','先有外场','Field on',0),...(t!==null&&t>0&&t<6?[stop('critical','临界条件','Threshold',t)]:[]),stop('end','看中心','Center',6)]
    },
    hint:['拖冷却时钟，切换超导平板和理想导体。保持相同外场，再把终温或场强调高。','Scrub cooling. Switch between a superconductor and perfect conductor in the same field. Raise temperature or field.'],
    note:(p,t,zh)=>{
      const a=cooling(p,t)
      return p.ideal?(zh?'理想导体在零电阻前已经有场。冻结原有磁通，内部仍有磁场。':'The field was present before perfect conduction. Frozen flux leaves it inside.'):
        a.superconducting?(zh?'外场低于临界场，平衡超导体把磁场排向两面。薄板的中心仍可能有场。':'Below the critical field, the equilibrium superconductor expels flux toward its faces. A thin slab can retain a field at its center.'):
          (zh?'温度还要低于临界温度，外场也要低于当下临界场。等号处画正常态一侧。':'Both temperature and applied field must be below their limits. Equality shows the normal side.')
    },
    assume:['I 型平衡近似，无钉扎，外场平行无限宽平板。用经验临界场和两流体穿透深度，长度以 λ₀ 为单位。理想导体在相同 Tc 下冻结原有场。','Type-I equilibrium approximation, no pinning, parallel field on a wide slab. Empirical critical field, two-fluid penetration depth. Length in λ₀. Perfect conductor freezes prior flux below Tc.'],
    caption:['曲线横向穿过平板，纵向是平行磁场的大小。温度按演示进度线性降低。','Across-slab position versus parallel field magnitude. Temperature falls linearly with progress.'],
    math:[tex`b_c=1-(T/T_c)^2,\quad\lambda/\lambda_0=(1-(T/T_c)^4)^{-1/2}`,tex`B(x)=B_a\cosh(x/\lambda)/\cosh(d/\lambda)`],
    source:'MIT 6.732, Meissner effect · Maryland Phys732 slab · two-fluid penetration depth',
  }),
}
