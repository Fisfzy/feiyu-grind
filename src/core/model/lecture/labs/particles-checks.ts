import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 名称、静能 MeV、电荷 e、重子数、总轻子数。中微子质量在本题能标忽略。
const matter:[string,number,number,number,number][]=[
  ['p',938.272088,1,1,0],['e⁻',.51099895,-1,0,1],['e⁺',.51099895,1,0,-1],
  ['n',939.565421,0,1,0],['γ',0,0,0,0],['νₑ',0,0,0,1],['ν̄ₑ',0,0,0,-1],
  ['μ⁻',105.6583755,-1,0,1],['μ⁺',105.6583755,1,0,-1],['p̄',938.272088,-1,-1,0],
]
export const particles=matter.map(v=>v[0])
const incoming=[[0,1],[1,2],[0,0],[4,4]] as const
export const sources=incoming.map(([i,j])=>particles[i]+' + '+particles[j])
function pair(i:number,j:number){
  const a=matter[i]!,b=matter[j]!
  return {names:[a[0],b[0]],mass:a[1]+b[1],nullMass:!a[1]||!b[1],totals:[a[2]+b[2],a[3]+b[3],a[4]+b[4]]}
}
export function channel(p:Params){
  const [i,j]=incoming[p.initial!]!,a=pair(i,j),b=pair(p.first!,p.second!),cm=p.energy!
  const diff=a.totals.map((v,k)=>b.totals[k]!-v)
  const open=(v:typeof a)=>v.nullMass?cm>v.mass:cm>=v.mass
  return {a,b,diff,cm,threshold:Math.max(a.mass,b.mass),open:open(a)&&open(b),ok:open(a)&&open(b)&&diff.every(v=>!v)}
}
export const verdict=(ok:boolean,zh:boolean)=>ok?zh?'通过这 4 项':'Passes 4 checks':zh?'被排除':'Ruled out'

export function breaking(p:Params){
  const a=p.squared!,b=p.quartic!,v=Math.sqrt(Math.max(0,-a/b))
  const curvature=a+3*b*v*v,vector=p.charge!*v
  const potential=(x:number)=>a*x*x/2+b*x**4/4
  const proton=938.272088,valence=2*2.16+4.70
  return {a,b,v,curvature,radial:Math.sqrt(Math.max(0,curvature)),vector,potential,min:potential(v),proton,valence,ratio:100*valence/proton}
}
export const checks:Collection={
  reaction:lab({
    cue:/^(?:讲讲)?标准模型(?:怎么回事)?$|^(?:explain )?(?:the )?standard model(?: please)?$|粒子反应的?必要条件|粒子(?:物理|反应).{0,6}守恒|轻子数|重子数|粒子反应能否|标准模型.{0,6}(?:反应|守恒)|粒子物理标准模型|particle conservation laws?|lepton number|baryon number|standard model of particle physics/i,
    title:['粒子反应与守恒律','Particle conservation laws'],
    why:['质心能量够，电荷也对得上，质子和电子就能变成中子和光子吗？','Enough CM energy and the right charge. Can a proton and electron produce a neutron and photon?'],
    controls:[pick('initial','入射粒子','Incoming pair',sources.map(v=>[v,v])),
      ...['first','second'].map((key,i)=>pick(key,'出射 '+(i+1),'Outgoing '+(i+1),particles.map(v=>[v,v]),i+3)),
      domain(ctl('energy','质心总能量','CM energy',0,2500,1000,10,'MeV'),0,1e9)],
    compare:['second',5,4],duration:6,
    fields:[['pass','必要条件','Necessary tests'],['mass','两端静能和的较大值','Larger rest sum','MeV',6],
      ['deltaq','电荷差','Charge difference','e',0],['deltab','重子数差','Baryon difference','',0],
      ['deltal','总轻子数差','Total lepton difference','',0],['margin','相对出射静能余量','Above final rest sum','MeV',6]],
    data:(p,t,zh)=>{const a=channel(p)
      return [t>=6?verdict(a.ok,zh):'—',a.threshold,...a.diff.map((v,i)=>t>=i+2?v:'—'),a.cm-a.b.mass]},
    inline:['pass','deltaq','deltab','deltal'],
    marks:()=>[stop('start','配对','Pick pair',0),stop('energy','静能门槛','Rest energy',1),stop('charge','电荷','Charge',2),
      stop('baryon','重子数','Baryons',3),stop('lepton','总轻子数','Leptons',4),stop('end','查缺口','Check gaps',6)],
    hint:['点出射粒子换种类。逐列比出入，方向取出射减入射。让能量过线，再查量子数。','Tap outgoing particles. Compare final minus initial. After checking energy, test the quantum numbers.'],
    note:(p,_t,zh)=>{
      const a=channel(p)
      if(!a.open)return zh?'质心能量至少要容得下两边各自的静能总和。无质量粒子还要带走正能量。':'Both rest-energy sums must fit the CM energy. A massless particle must also carry positive energy.'
      if(!a.ok)return zh?'差不为 0 的那行已经能排除这组反应。把能量再调高，那一行也不会变。':'A nonzero difference rules this pair out. Adding energy cannot repair a quantum number.'
      return zh?'这里只筛掉不可能的组合。还没查角动量、相互作用顶点和反应几率。':'This only screens out forbidden pairs. Angular momentum, interaction vertices and rates still need checking.'
    },
    assume:['普通低能粒子反应的守恒检查，2 入 2 出。核对电荷、重子数、总轻子数和质心静能门槛。忽略中微子质量，不分轻子味。','Ordinary two-body channels, testing charge, baryon number, total lepton number and CM rest thresholds only. Neutrino masses neglected, no flavor test.'],
    caption:['Δ 取出射总和减入射总和。勾号只代表该项符合。','Δ means outgoing minus incoming. A check applies to one test only.'],
    math:[tex`\Delta Q=\Delta B=\Delta L=0`,tex`\sqrt s\ge\max(\sum m_{\rm in},\sum m_{\rm out})`],
    source:'OpenStax University Physics 3, 11.2 · CODATA 2022 rest energies, c=1',
  }),
  higgs:lab({
    cue:/希格斯(?:机制|场|粒子|玻色子)|自发对称(?:性)?破缺|质子质量来源|higgs (?:mechanism|field|boson)|spontaneous symmetry breaking|origin of proton mass/i,
    title:['希格斯机制与自发对称破缺','Higgs mechanism and spontaneous symmetry breaking'],
    why:['势能最低点离开 0 时，哪些质量跟着出现？把质子里 3 个价夸克的质量加起来够吗？','What gets a mass when the minimum moves away from zero? Can three valence masses account for a proton?'],
    controls:[domain(ctl('squared','二次项系数 a','Quadratic a',-4,4,-1,.1),-1e6,1e6),
      domain(ctl('quartic','四次项系数 λ','Quartic λ',.1,3,1,.1),1e-6,1e6,'positive quartic for a bounded symmetry-breaking potential'),
      domain(ctl('charge','规范耦合 g','Gauge coupling g',0,2,.5,.05),0,100)],
    compare:['squared',1,-1],duration:6,
    fields:[['vector','规范场质量','Gauge field mass','',6],['minimum','真空半径 v','Vacuum radius','',6],
      ['radial','径向质量','Radial mass','',6],['potential','最低势能','Minimum potential','',6],
      ['sum','价夸克质量和','Valence sum','MeV',2],['ratio','相对质子质量','Ratio to proton','%',5]],
    data:(p,t)=>{const a=breaking(p);return [t>=4?a.vector:'—',t>=2?a.v:'—',t>=4?a.radial:'—',t>=2?a.min:'—',t>=6?a.valence:'—',t>=6?a.ratio:'—']},
    inline:['vector','minimum','radial','sum','ratio'],
    marks:()=>[stop('start','看势能','Potential',0),stop('minimum','找最低点','Minimum',2),stop('mass','看质量项','Mass terms',4),stop('end','对照质子','Proton check',6)],
    hint:['拖系数 a 穿过 0。比较势谷位置、曲率与规范场质量。最后单独核对质子和价夸克的质量尺度。','Drag a through zero. Compare radius, curvature and gauge mass. Separately check proton and valence mass scales.'],
    note:(_p,t,zh)=>t<6?(zh?'横轴沿场空间切一条直线，a<0 时两个谷底对应同一个最低半径。径向质量看曲率，规范场质量看 g 乘这个半径。':'A slice through field space cuts the ring of minima at opposite points when a is negative. Radial mass follows curvature. Gauge mass is g times the radius.'):
      (zh?'价夸克质量直接相加远不够。质子的大部分质量来自强相互作用的动力学。这两个数只能比较量级，不能相减当作质量分解。':'The sum of valence masses falls far short. QCD dynamics accounts for most proton mass. This scale comparison is not a mass decomposition.'),
    assume:['约定单位的 Abelian Higgs 树级模型。径向场归一化使 m_A=gv。质子另用实测静能与 2 GeV 下 MS-bar 夸克质量作独立比较，不由上图预测。','Tree-level Abelian Higgs model in scaled units, with m_A=gv. Independent proton comparison uses measured rest energy and MS-bar quark masses at 2 GeV.'],
    caption:['上图为场空间截面，横坐标没有空间距离含义。下方的 MeV 对照与模型独立。','Field-space slice, not physical distance. MeV comparison independent of the model.'],
    math:[tex`V(r)=ar^2/2+\lambda r^4/4`,tex`v=\sqrt{\max(0,-a/\lambda)},\quad m_A=gv,\quad m_h^2=V''(v)`],
    source:'Cambridge Part III, Higgs mechanism · PDG 2024 quark masses · CERN, The other 99%',
  }),
}
