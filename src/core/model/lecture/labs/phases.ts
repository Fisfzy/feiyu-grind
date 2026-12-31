import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {optics} from './phases-light.js'
import {soft} from './phases-soft.js'

const hbar=6.62607015e-34/(2*Math.PI),kB=1.380649e-23,atomicMass=1.66053906892e-27
export function gasLimit(p:Params,t:number){
  const n=p.density!*1e20,m=p.mass!*atomicMass
  const tc=2*Math.PI*hbar**2/(m*kB)*(n/2.612375348685488)**(2/3)*1e9
  const initial=Math.max(1.4*tc,p.temp!)
  const critical=p.temp!<tc?6*(initial-tc)/(initial-p.temp!):null
  const temp=t===6?p.temp!:t===critical?tc:initial+(p.temp!-initial)*t/6
  const fraction=(T:number)=>Math.max(0,1-(T/tc)**1.5)
  const ratio=(speed:number,c:number)=>Math.hypot(c,speed/2)
  return {tc,initial,critical,temp,fraction,condensed:fraction(temp),ratio}
}

// 对称 Jacobi 旋转，全谱连同波函数一起算。能量先按最大跃迁强度归一。
function diagonalize(links:number[]){
  const n=links.length+1,scale=Math.max(...links)||1
  const range=links.concat(0).map((_,i)=>i)
  const A:number[][]=range.map(i=>range.map(j=>Math.abs(i-j)===1?links[Math.min(i,j)]!/scale:0))
  const U:number[][]=range.map(i=>range.map(j=>Number(i===j)))
  for(let sweep=0;sweep<60;sweep++){
    let largest=0
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const a=A[i]![j]!
      largest=Math.max(largest,Math.abs(a))
      if(Math.abs(a)<1e-15)continue
      const tau=(A[j]![j]!-A[i]![i]!)/(2*a)
      const t=(tau<0?-1:1)/(Math.abs(tau)+Math.hypot(1,tau)),c=1/Math.hypot(1,t),s=t*c
      A[i]![i]=A[i]![i]!-t*a;A[j]![j]=A[j]![j]!+t*a;A[i]![j]=A[j]![i]=0
      for(let k=0;k<n;k++){
        if(k!==i&&k!==j){
          const x=A[k]![i]!,y=A[k]![j]!
          A[i]![k]=A[k]![i]=c*x-s*y;A[j]![k]=A[k]![j]=s*x+c*y
        }
        const u=U[k]![i]!,v=U[k]![j]!
        U[k]![i]=c*u-s*v;U[k]![j]=s*u+c*v
      }
    }
    if(largest<1e-14)break
  }
  return range.map(i=>({E:A[i]![i]!*scale,u:U.map(row=>row[i]!)})).sort((a,b)=>a.E-b.E)
}
export function edgeChain(p:Params){
  const v=p.swap?p.outer!:p.inner!,w=p.swap?p.inner!:p.outer!,n=2*p.cells!
  const links=Array.from({length:n-1},(_,i)=>i%2?w:v)
  const states=diagonalize(links)
  const positive=Math.abs(states[n/2]!.E),eps=Math.max(v,w)*1e-11
  const closest=states.filter(a=>Math.abs(Math.abs(a.E)-positive)<=eps)
  const weights=Array.from({length:n},(_,i)=>closest.reduce((s,z)=>s+z.u[i]!**2,0)/closest.length)
  return {v,w,links,states,closest,weights,edge:weights[0]!+weights[n-1]!,positive,
    gap:2*Math.abs(v-w),pair:positive+eps<Math.abs(v-w),n}
}
export const models:Collection={
  ...soft,...optics,
  condensation:lab({
    cue:/玻色(?:爱因斯坦)?凝聚|玻色.?爱因斯坦凝聚|超流(?:体|性)?(?!量)|朗道临界速度|bose.?einstein condens|bose condensation|superfluid|landau critical velocity/i,
    title:['玻色凝聚与超流','Bose condensation and superfluidity'],
    why:['同样冷到 200 nK，稀释以后还能凝聚吗？有凝聚就一定有非零临界流速吗？','At 200 nK, does dilution affect condensation? Does a condensate guarantee a positive critical velocity?'],
    controls:[domain(ctl('density','数密度','Number density',.01,3,1,.01,'10²⁰ m⁻³'),1e-9,1e5,'positive density in units of 10²⁰ m⁻³'),
      domain(ctl('temp','终温','Final T',0,600,200,5,'nK'),0,1e9),
      domain(ctl('mass','粒子质量','Boson mass',1,200,87,1,'u'),.01,1e5,'positive boson mass in u'),
      domain(ctl('sound','对照声速','Comparison sound speed',.1,5,2,.1,'mm/s'),0,1e4)],
    duration:6,compare:['density',.125,1],
    fields:[['fraction','理想气体凝聚比例','Ideal condensate','%',5],['tc','凝聚温度','Condensation Tc','nK',6],['temp','当前温度','Temperature','nK',5],
      ['landau','理想气体朗道临界速度','Ideal Landau speed','mm/s',2],['sound','对照谱的临界速度','Comparison speed','mm/s',5]],
    data:(p,t)=>{const a=gasLimit(p,t);return [100*a.condensed,a.tc,a.temp,0,p.sound!]},
    inline:['fraction','tc','temp','landau','sound'],
    marks:p=>{const a=gasLimit(p,6)
      return [stop('start','从高温出发','Start warm',0),...(a.critical!==null?[stop('critical','温度到达 Tc','At Tc',a.critical)]:[]),stop('end','查两种条件','Compare',6)]},
    hint:['拖数密度或温度。再看右图的激发能除以动量，向左逼近零动量，看谁的下限是 0。','Drag density or temperature. On the excitation plot take energy divided by momentum toward zero momentum.'],
    note:(_p,_t,zh)=>zh?'临界温度跟数密度的 2/3 次方成正比。即使有凝聚，理想气体的 E/p 仍能任意小。右图另给有声速的低温激发谱对照。':'Critical temperature scales as density to the 2/3 power. Even with a condensate, ideal E/p approaches zero. A separate low-temperature spectrum has a sound speed.',
    assume:['均匀三维单组分理想玻色气体，热力学极限。另用零温 Bogoliubov 色散查朗道判据，声速独立给出。不把凝聚比例当超流比例。','Uniform three-dimensional ideal Bose gas in the thermodynamic limit. Separate zero-temperature Bogoliubov example with specified sound speed. Condensate and superfluid fractions differ.'],
    caption:['左为热平衡，右为另一个零温判据。右图两轴单位都是 mm/s。','Left, thermal equilibrium. Right, separate zero-T criterion, both axes mm/s.'],
    math:[tex`T_c=\frac{2\pi\hbar^2}{mk_B}(n/\zeta(3/2))^{2/3}`,tex`N_0/N=\max(0,1-(T/T_c)^{3/2})`,tex`v_L=\inf_{p>0} E/p,\quad E/p=\sqrt{c_s^2+(p/2m)^2}`],
    source:'MSU PHY831 ideal Bose gas · Landau criterion and Bogoliubov dispersion, MIT',
  }),
  edgestates:lab({
    cue:/拓扑材料|拓扑绝缘体|SSH\s*(?:链|模型)|边缘态|边界态|su.schrieffer.heeger|ssh (?:chain|model)|topological insulator|topological edge/i,
    title:['SSH 链与拓扑边缘态','SSH chain and topological edge states'],
    why:['两种链的体能隙一样，只把链端的强键换成弱键，靠近零能的态会往哪里去？','Same bulk gap, opposite end bonds. Where do the states nearest zero energy sit?'],
    controls:[domain(ctl('inner','跃迁 A','Hopping A',0,2,.5,.05),0,1e5),
      domain(ctl('outer','跃迁 B','Hopping B',0,2,1,.05),0,1e5),
      ctl('cells','元胞数','Cells',2,12,6,1,'',true),pick('swap','端点第一根键','First bond',[['A 开头','A first'],['B 开头','B first']])],
    duration:6,compare:p=>p.inner===p.outer?{...p,inner:p.outer===0?1:p.outer!*.5}:{...p,swap:1-p.swap!},
    fields:[['edge','两端格点权重和','End sites weight','%',5],['gap','无限链体能隙','Bulk gap','',6],
      ['nearest','距零最近的能量绝对值','Nearest absolute energy','',8],['count','一同平均的态数','States averaged','',0],['inside','有态落在体能隙内','Inside bulk gap']],
    data:(p,t,zh)=>{const a=edgeChain(p);return [t>=6?100*a.edge:'—',t>=2?a.gap:'—',t>=4?a.positive:'—',t>=4?a.closest.length:'—',t>=4?a.pair?zh?'有':'Yes':zh?'无':'No':'—']},
    inline:['gap','nearest','edge','inside'],
    marks:()=>[stop('start','排强弱键','Bonds',0),stop('gap','查体能隙','Bulk gap',2),stop('finite','算有限链谱','Finite chain',4),stop('end','量两端权重','End weight',6)],
    hint:['点选以 A 还是 B 开头。保持两种键强度不变，改链长，对照两端权重与近零劈裂。','Swap the first bond, then extend the chain with both hoppings fixed. Compare end weight and near-zero splitting.'],
    note:(p,_t,zh)=>{
      const a=edgeChain(p)
      if(!a.gap)return zh?'两种键等强，体能隙闭合。不能把有限尺寸的能级间隔当作体能隙。':'Equal bonds close the bulk gap. Finite level spacing alone is not a bulk gap.'
      if(a.pair)return zh?'有限链两头可以互相耦合，靠近零能的两态可能分开一点。图中柱高是它们的平均格点概率。':'Ends hybridize on a finite chain. The near-zero levels may split. Bars show averaged site probabilities.'
      return zh?'这里只看见体能带中的态。端键、链长都会影响有限链能否分辨出隙内态。':'Only bulk-band states appear here. Termination and length affect whether a finite chain resolves in-gap states.'
    },
    assume:['开边界 SSH 紧束缚模型，无在位势，跃迁同一能量单位。实对称矩阵对角化。等距零能的态取平均。只看边界态，不计算电导。','Open SSH chain, zero on-site terms, common energy units. Diagonalize the real symmetric matrix. Average all states tied nearest zero. No conductance calculation.'],
    caption:['粗线表示较强的键。能级横排，柱高给出格点权重。','Thicker bonds are stronger. Energy levels run horizontally. Bars give site weights.'],
    math:[tex`H_{j,j+1}=H_{j+1,j}=v,w,v,\ldots`,tex`E_\pm(k)=\pm\sqrt{v^2+w^2+2vw\cos k}`,tex`E_g=2|v-w|`],
    source:'Asbóth, Oroszlány and Pályi, A Short Course on Topological Insulators, ch. 1',
  }),
}
