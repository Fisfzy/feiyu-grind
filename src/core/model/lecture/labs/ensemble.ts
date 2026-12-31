import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {frames} from './ensemble-frames.js'
import {magnets} from './ensemble-spin.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// E/k_B 按 K 给出。两个能级各有 g 个等能微观态，先归一再求平均。
export function levels(p:Params,t:number){
  const T=p.temperature!*t/6,E=p.gap!,g=p.degeneracy!,lo=p.lower!,x=T?E/T:E?Infinity:0
  const factor=Math.exp(-x),Z=lo+g*factor,prob=g*factor/Z
  const mean=E*prob,variance=E*E*prob*(1-prob),heat=factor?x*x*prob*(1-prob):0
  return {T,E,g,lo,factor,Z,prob,mean,variance,heat}
}
const temperature=domain(ctl('temperature','终温','Final temperature',0,600,300,5,'K'),0,1e12)
const count=(k:string,z:string,e:string,n:number)=>domain(ctl(k,z,e,1,12,n,1,'',true),1,1e6)
const thermal=()=>[stop('start','从 0 K 起','At 0 K',0),stop('half','温度一半','Half temperature',3),stop('end','终温','Target',6)]
export function gases(p:Params,t:number){
  const T=p.temperature!*t/6
  const slots=Array.from({length:11},(_,i)=>{
    const j=i-5,E=p.spacing!*j*j,gap=E-p.fermi!,z=E-p.bose!
    const f=gap===0?.5:!T?+(gap<0):1/(Math.exp(gap/T)+1)
    const b=z===0?null:!T?0:1/Math.expm1(z/T)
    return {j,E,f,b}
  })
  const sum=slots.reduce((s,r)=>s+r.f,0),energy=slots.reduce((s,r)=>s+r.f*r.E,0)
  return {slots,T,sum,energy,focus:slots[p.mode!+5]!}
}
export const models:Collection={
  partitionz:lab({
    inline:['chance','one'],
    cue:/玻[尔耳][兹茲]曼(?:分布|因子|权重)|配分函数|正则系综|Boltzmann (?:weight|factor|distribution)|partition function|canonical ensemble/i,
    title:['玻尔兹曼分布与配分函数','Boltzmann distribution and partition function'],
    why:['高能级上每个状态都更难碰到。把所有高能状态加在一起，也一定不到一半吗？','Each excited state is less likely. Must all excited states combined have probability below half?'],
    controls:[temperature,domain(ctl('gap','能隙除以 kB','Gap / kB',0,1200,300,10,'K'),0,1e12),count('degeneracy','高能态个数','Upper states',3),count('lower','低能态个数','Lower states',1)],
    duration:6,compare:['degeneracy',1,3],
    fields:[['chance','高能级总概率','Upper probability','%',5],['one','单个高能态概率','Per upper state','%',6],['sum','配分函数','Partition function','',6],
      ['mean','平均能量除以 kB','Mean energy / kB','K',5],['heat','热容除以 kB','Heat capacity / kB','',6]],
    data:(p,t)=>{const a=levels(p,t);return [100*a.prob,100*a.factor/a.Z,a.Z,a.mean,a.heat]},
    marks:p=>{const r=p.gap!/(p.temperature!*Math.log(p.degeneracy!/p.lower!))
      return [...thermal(),...(r>1e-6&&r<1&&Math.abs(r-.5)>1e-6?[stop('equal','两层等可能','Equal totals',6*r)]:[])].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>digits(levels(p,t).T,5)+' K',
    given:(p,zh)=>(zh?'低能态 / 高能态的个数 ':'Lower / upper states ')+p.lower+' / '+p.degeneracy+'　·　Δ/kB = '+p.gap+' K　·　T = '+p.temperature+' K',
    forecast:{at:'end',direct:true,label:'高能级总概率',en:'Upper probability',unit:'%',digits:5,
      scale:()=>({min:0,max:100,step:.1,start:50}),read:(p,t)=>100*levels(p,t).prob,
      explain:(_p,_t,zh)=>zh?'先把单态权重乘以状态个数，再除以两个能级的总权重。':'Multiply each weight by its number of states, then divide by the total weight.'},
    hint:['拖上层的小格改变等能态个数。看单个状态和整个能级的概率怎样变。','Drag the upper row to vary multiplicity. Compare a single state and the whole level.'],
    note:(p,_t,zh)=>!p.gap?(zh?'能隙为 0，各微观态等可能。':'With zero gap all microstates are equally likely.'):
      (zh?'温度升高，单个高能态的劣势变小。整个能级的概率还要看有多少个状态。':'Warming weakens the penalty per excited state. The level total also depends on multiplicity.'),
    assume:['单粒子二能级正则系综，基态能量 0。能量按 kB 折算为 K。0 K 取正温极限。','Single-particle two-level canonical ensemble. Ground energy zero. Energies divided by kB. Positive-temperature limit at zero.'],
    caption:['格子表示状态个数，能级间隔示意。','Boxes count states. Schematic level spacing.'],
    math:[tex`x=\Delta/(k_BT),\quad Z=g_0+g_1 e^{-x}`,tex`p_1=g_1e^{-x}/Z,\quad C/k_B=x^2p_1(1-p_1)`],
    source:'UCSD Statistical Mechanics chapter 4 · UCLA Astro 115, Boltzmann factors',
  }),
  occupation:lab({
    inline:['fermion','boson','energy'],
    cue:/费米(?:子分布|分布|能级|面|气体|狄拉克|.{1,3}狄拉克)|玻色(?:子分布|分布|统计|气体|.{0,3}爱因斯坦分布)|玻色.{0,5}费米.{0,4}占据|量子统计|Fermi (?:gas|level|surface)|Fermi.Dirac|Bose.Einstein distribution|quantum statistics/i,
    title:['费米分布与玻色分布','Fermi-Dirac and Bose-Einstein distributions'],
    why:['降到 0 K，平均动量为 0，能说每个电子的动能都为 0 吗？','At 0 K the mean momentum is zero. Must every electron have zero kinetic energy?'],
    controls:[domain(ctl('temperature','终温','Final temperature',0,20,4,.1,'K'),0,1e9),
      domain(ctl('spacing','第一激发能除以 kB','First excitation / kB',.1,10,1,.1,'K'),1e-6,1e9),
      domain(ctl('fermi','费米子 μ 除以 kB','Fermion μ / kB',-10,30,5,.1,'K'),-1e12,1e12),
      domain(ctl('bose','玻色子 μ 除以 kB','Boson μ / kB',-10,0,-1,.1,'K'),-1e12,0,'μ cannot exceed the ground energy 0'),
      ctl('mode','动量编号','Momentum mode',-5,5,2,1,'',true)],
    duration:6,compare:['fermi',1.5,5],
    fields:[['fermion','该态费米子均数','Fermions per state','',6],['boson','该态玻色子均数','Bosons per state','',6],
      ['energy','费米总动能除以 kB','Fermion kinetic sum / kB','K',6],['count','费米粒子数期望','Expected fermions','',5],['level','该态能量除以 kB','State energy / kB','K',5]],
    data:(p,t,zh)=>{const a=gases(p,t)
      return [a.focus.f,a.focus.b??(zh?'μ 到达基态，公式未定义':'Undefined at ground μ'),a.energy,a.sum,a.focus.E]},
    marks:thermal,frame:(p,t)=>digits(gases(p,t).T,5)+' K',
    hint:['点一对相反动量。看费米子和玻色子每态的平均数，比较 0 K 和升温后。','Pick opposite momenta. Compare occupations at zero and after warming.'],
    note:(p,_t,zh)=>p.bose===0?(zh?'玻色基态在 μ = 0 时要另算，不能把发散值当作粒子数。':'Handle the Bose ground state separately at μ = 0. Divergence is not a count.'):
      (zh?'相反动量成对抵消，动能却相加。每个单自旋费米态最多容纳 1 个粒子。玻色态可超过 1。':'Opposite momenta cancel. Kinetic energies add. Each single-spin fermion state holds at most one. A boson mode can hold more.'),
    assume:['环上 11 个截断动量态，单自旋、非相互作用。固定各自化学势，粒子数可变。0 K 取固定 μ 的正温极限，能量恰等于 μ 时费米占据为 1/2。','11 momentum modes on a ring, single spin, ideal gases with separate fixed chemical potentials. Variable number. Zero-T fixed-μ limit gives 1/2 at equality for fermions.'],
    caption:['上下两排各有纵轴，每对正负编号动能相等。','Separate scales. Opposite modes have equal kinetic energy.'],
    math:[tex`E_j=E_1j^2,\quad x=(E_j-\mu)/(k_BT)`,tex`n_F=(e^x+1)^{-1},\quad n_B=(e^x-1)^{-1}`],
    source:'Harvard · Schwartz lecture 10, Quantum Statistical Mechanics',
  }),
  ...magnets,...frames,
}
