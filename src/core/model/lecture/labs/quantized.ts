import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {approximation} from './quantized-bound.js'
import {information} from './quantized-qubit.js'
import {lines} from './quantized-spectral.js'
import {draws} from './statistics.js'

// x 用振子长度。基态与第一激发态叠加，略去共同的整体相位。
export function stationaryMix(p:Params,t:number){
  const q=p.excited!/100,φ=p.phase!*Math.PI/180-Math.PI*t/4
  const c=Math.abs(Math.cos(φ))<1e-14?0:Math.cos(φ),a=Math.sqrt(1-q),b=Math.sqrt(2*q),cross=a*b*c
  const prob=p.mixture?0:cross
  const density=(x:number)=>Math.exp(-x*x)/Math.sqrt(Math.PI)*((a+b*x*(p.mixture?0:c))**2+
    b*b*x*x*(p.mixture?1:Math.sin(φ)**2))
  return {q,φ,mean:prob,right:.5+prob/Math.sqrt(Math.PI),density,second:.5+q}
}
export function orbitalShape(state:number,r:number){
  const z=state? r : 2*r,first=state===0
  const radial=first?4*r*r*Math.exp(-2*r):state===1?(r*(2-r))**2*Math.exp(-r)/8:r**4*Math.exp(-r)/24
  const P=1+z+z*z/2+(state===1?z**4/8:state===2?z**3/6+z**4/24:0)
  const density=(u:number)=>first?Math.exp(-2*r)/Math.PI:
    (state===1?2-r:r*u)**2*Math.exp(-r)/(32*Math.PI)
  let inside=1-P*Math.exp(-z)
  if(r<.1){
    let m=1
    inside=0
    for(let j=0;j<15;j++){
      inside+=m*(first?4*r**3/(3+j):state===1?(.5*r**3/(3+j)-.5*r**4/(4+j)+r**5/(8*(5+j))):r**5/(24*(5+j)))
      m*=-z/(j+1)
    }
  }
  return {radial,density,inside}
}
// 由球壳累积概率反解半径。2p_z 的 cosθ 分布密度为 3u²/2。每个点是一次独立制备后的测量。
type Dot={x:number;y:number;z:number;r:number}
const clouds=new WeakMap<Params,{key:string;dots:Dot[]}>()
export function samples(p:Params){
  const key=[p.state,p.seed].join('/'),last=clouds.get(p)
  if(last?.key===key)return last.dots
  const rng=draws(p.seed!)
  const dots=Array.from({length:640},()=>{
    const a=rng(),cos=p.state===2?Math.cbrt(2*rng()-1):2*rng()-1,φ=2*Math.PI*rng()
    let lo=0,hi=64
    for(let i=0;i<35;i++){
      const v=(lo+hi)/2
      if(orbitalShape(p.state!,v).inside<a)lo=v
      else hi=v
    }
    const r=(lo+hi)/2,s=r*Math.sqrt(1-cos*cos)
    return {x:s*Math.cos(φ),y:s*Math.sin(φ),z:r*cos,r}
  })
  clouds.set(p,{key,dots});return dots
}
export const countCloud=(t:number)=>Math.round(t*80)
export const models:Collection={
  oscillator:lab({
    cue:/量子(?:简)?谐振子|谐振子.{0,5}(?:叠加态|定态|基态|波函数)|非定态叠加|quantum harmonic oscillator|harmonic oscillator superposition/i,
    title:['量子谐振子与叠加态','Quantum harmonic oscillator superposition'],
    why:['两个定态的概率密度各自都不动。把它们和在一起，右半边的概率还会不变吗？','Each stationary density stays still. Does their superposition keep the same probability on the right?'],
    controls:[ctl('excited','第一激发态权重','Excited weight',0,100,50,1,'%'),ctl('phase','初始相对相位','Initial relative phase',-180,180,0,1,'°'),
      pick('mixture','制备','Preparation',[['相干叠加','Coherent'],['统计混合','Mixture']])],
    inline:['right'],duration:8,compare:['mixture',1,0],
    fields:[['right','右半边概率','Right probability','%',5],['mean','位置均值','Mean position','ℓ',6],
      ['energy','平均能量','Mean energy','ℏω',5],['variance','位置方差','Position variance','ℓ²',6]],
    data:(p,t)=>{const a=stationaryMix(p,t);return [a.right*100,a.mean,a.second,a.second-a.mean**2]},
    marks:()=>[stop('start','初始','Initial',0),stop('quarter','四分之一周期','Quarter cycle',2),stop('half','半周期','Half cycle',4),stop('end','一周期','One period',8)],
    frame:(_p,t)=>digits(t/8,5)+' T',
    forecast:{at:'half',direct:true,label:'右半边概率',en:'Right probability',unit:'%',digits:5,
      scale:()=>({min:0,max:100,step:.1,start:50}),read:(p,t)=>100*stationaryMix(p,t).right,
      explain:(p,_t,zh)=>p.mixture?(zh?'统计混合的概率左右对称。':'The mixture is symmetric.'):
        (zh?'半周期后相对相位改变 π，概率密度中左右不对称的部分反号。':'Half a cycle adds π to the relative phase and reverses the asymmetric part of the density.')},
    given:(p,zh)=>(p.mixture?(zh?'统计混合':'Mixture'):(zh?'相干叠加':'Coherent'))+' · n = 1 '+p.excited+'% · '+(zh?'初始相对相位 ':'Initial phase ')+p.phase+'°',
    hint:['拖初始相位。保持两个能级的权重，切到统计混合，比较右半边面积。','Drag initial phase. Switch to a statistical mixture with the same weights. Compare area on the right.'],
    note:(p,_t,zh)=>p.mixture?(zh?'统计混合直接加权概率，没有随相对相位变的干涉项。':'A mixture adds probabilities with no relative-phase term.'):
      (zh?'先叠加振幅再平方。两态能量不同，相对相位在变，交叉项会让概率往返移动。':'Add amplitudes before squaring. The energy gap rotates the relative phase and changes the interference term.'),
    assume:['一维理想振子，只取 n = 0 和 1。长度 ℓ = √(ℏ/mω)，周期 T = 2π/ω。概率按整条实线归一。','Ideal 1D oscillator, n = 0 and 1. Length ℓ = √(ℏ/mω), period 2π/ω. Normalize on the whole line.'],
    caption:['显示 ±4ℓ。虚线是同权重混合态。','View ±4ℓ. Dashed curve is the same-weight mixture.'],
    math:[tex`\phi_1=\sqrt2 x\phi_0,\quad\phi_0=\pi^{-1/4}e^{-x^2/2}`,
      tex`\psi=\sqrt{1-q}\phi_0+\sqrt{q}\,e^{i(\alpha-\omega t)}\phi_1`,tex`P(x>0)=1/2+\langle x\rangle/\sqrt\pi`],
    source:'University of Toronto APM 346, Appendix K · Harmonic oscillator · Illinois Physics 486 Lecture 9',
  }),
  hydrogen:lab({
    cue:/氢(?:原子)?(?:的)?(?:电子云|原子轨道|轨道|波函数)|氢原子(?!光谱|跃迁|能级|核)|概率云|氢的径向分布|hydrogen (?:atom|orbitals?|wave ?functions?)|orbital probability density/i,
    title:['氢原子轨道与概率云','Hydrogen orbitals and probability clouds'],
    why:['1s 在原子核处的单位体积概率密度最大。最常量到的半径也在 0 吗？','The 1s density per volume peaks at the nucleus. Is zero also the most likely radius?'],
    controls:[pick('state','轨道','Orbital',[['1s','1s'],['2s','2s'],['2p z','2p z']]),
      domain(ctl('radius','球壳半径','Shell radius',0,15,1,.05,'a₀'),0,1e5),
      domain(ctl('seed','种子','Seed',1,999,28,1,'',true),0,4294967295)],
    duration:8,compare:['state',2,0],
    inline:['inside','count'],
    fields:[['shell','径向概率密度','Radial density','1/a₀',6],['point','正 z 轴点密度','Density on +z','1/a₀³',6],
      ['inside','球内概率','Inside sphere','%',6],['sample','样本球内比例','Observed inside','%',4],['count','独立测量次数','Independent runs','',0]],
    data:(p,t)=>{const a=orbitalShape(p.state!,p.radius!),n=countCloud(t)
      return [a.radial,a.density(1),100*a.inside,n?100*samples(p).slice(0,n).filter(d=>d.r<=p.radius!).length/n:'—',n]},
    marks:()=>[stop('start','还没测','Before sampling',0),stop('few','32 次','32 runs',.4),stop('many','320 次','320 runs',4),stop('end','640 次','640 runs',8)],
    frame:(_p,t,zh)=>countCloud(t)+(zh?' 次':' runs'),
    hint:['横拖右图的半径，左图亮出球内的样本。切换 2s 看径向节点，换 2p z 看节面。','Drag radius on the right. Highlight samples inside the sphere. Switch between the 2s radial node and 2p z nodal plane.'],
    note:(_p,_t,zh)=>zh?'每个点来自一次重新制备。统计半径要把一整个球壳上的概率加起来。投影会让球外点看起来也在圈内。':'Each dot comes from a fresh preparation. Radial probability sums over a spherical shell. Outside points can project into the circle.',
    assume:['非相对论定态，固定质子。长度用玻尔半径 a₀。按解析径向与角分布抽样。球内比例用三维坐标，含画面外的样本。','Nonrelativistic stationary states and fixed proton. Units of Bohr radius a₀. Analytic radial and angular sampling. Counts use 3D positions including offscreen points.'],
    caption:['左图是 xz 投影，圈表示球的轮廓，右图按半径统计。','Left is an xz projection, circle is sphere outline. Right counts by radius.'],
    math:[tex`P_{1s}(r)=4r^2e^{-2r}`,tex`P_{2s}(r)=r^2(2-r)^2e^{-r}/8`,tex`P_{2p}(r)=r^4 e^{-r}/24,\quad p(u)=3u^2/2,\ u=\cos\theta`],
    source:'Purdue MAE 715, Angular Momentum and the Hydrogen Atom · Texas A&M lecture 11',
  }),
  ...approximation,...information,...lines,
}
