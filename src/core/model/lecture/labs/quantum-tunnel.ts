import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {electronA} from './quantum-constants.js'

// 从右边只有出射波的边界条件 ψ=1, ψ′=ik 反向匹配。
// 每层以中点的 V 为常数，沿负 x 方向传递 (ψ,ψ′)，指数较大的公共因子单独记对数。
interface State {r:number;i:number;dr:number;di:number;log:number}
function backward(q:State,b:number,h:number){
  const k=Math.sqrt(Math.abs(b)),z=k*h,scale=b>0?z:0
  const C=b>0?(1+Math.exp(-2*z))/2:Math.cos(z)
  const S=!k?h:b>0?-Math.expm1(-2*z)/(2*k):Math.sin(z)/k
  const r=C*q.r-S*q.dr,i=C*q.i-S*q.di,dr=C*q.dr-b*S*q.r,di=C*q.di-b*S*q.i
  const d=Math.max(Math.abs(r),Math.abs(i),Math.abs(dr),Math.abs(di))
  return {r:r/d,i:i/d,dr:dr/d,di:di/d,log:q.log+scale+Math.log(d)}
}
const height=(p:Params,f:number)=>p.shape===1?p.top!*(1-f):p.top!
export function transmission(p:Params,t:number,slices=256){
  const E=p.energy!,V=p.top!,w=p.width!,k=Math.sqrt(E/electronA),h=w/slices
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- kept verbatim reference numerical code
  const states:State[]=Array(slices+1)
  let q:State={r:1,i:0,dr:0,di:k,log:0}
  states[slices]=q
  for(let j=slices-1;j>=0;j--){
    q=backward(q,(height(p,(j+.5)/slices)-E)/electronA,h)
    states[j]=q
  }
  const inR=(q.r+q.di/k)/2,inI=(q.i-q.dr/k)/2
  const outR=(q.r-q.di/k)/2,outI=(q.i+q.dr/k)/2
  const m=inR*inR+inI*inI,logA=q.log+.5*Math.log(m)
  // R 由入射侧匹配得到，不能用 1−T 反推后再声称检验了守恒。
  const R=(outR*outR+outI*outI)/m,logT=Math.min(0,-2*logA),T=Math.exp(logT)
  const density=(s:State)=>2*(s.log-logA+Math.log(Math.hypot(s.r,s.i)))
  const values=states.map(density),j=Math.round(t*slices/4),x=j*h
  const delta=(V-E)/electronA
  return {E,V,w,k,T,R,logT,values,j,x,here:values[j]!,potential:height(p,j/slices),slices,
    unresolved:w*k>Math.PI*slices/5,ramp:!!p.shape,action:Math.sqrt(Math.max(0,delta))*w}
}
export function expText(log:number){
  if(log< -12){
    const n=Math.floor(log/Math.LN10)
    return Number(Math.exp(log-n*Math.LN10).toPrecision(4))+'e'+n
  }
  return String(Number(Math.exp(log).toPrecision(6)))
}
const tunnelNote=(p:Params,t:number,zh:boolean)=>{
  const a=transmission(p,t)
  if(!a.V||!a.w)return zh?'没有势垒或宽度为 0，左右两边是同一个自由传播问题。':'With zero height or width the solution is free propagation.'
  if(a.ramp&&a.unresolved)return zh?'层内变化很快。斜坡先近似成 256 阶，换更细的分层才能判断收敛程度。':'The ramp is represented by 256 steps. Short waves require a finer staircase to assess convergence.'
  if(a.E>=a.V)return zh?'能量够越过顶部，边界处仍可能反射。不能用低能隧穿的衰减式来算。':'At or above the top, interfaces can still reflect. The low-energy exponential estimate no longer applies.'
  return zh?'势垒内有衰减解，有限宽的另一边仍有透射。右边能量和原来相同，减少的是通过的概率。':'The solution decays inside a finite barrier but has a transmitted component. Energy stays the same. Transmission probability is reduced.'
}
export const barriers:Collection={
  tunneling:lab({
    title:['薛定谔方程与势垒隧穿','Schrödinger equation and quantum tunneling'],
    cue:/势垒隧穿|量子隧穿|隧穿效应|薛定谔方程|一维势垒|矩形势垒|schr[oö]dinger equation|quantum tun+el+ing|potential barrier/i,
    why:['电子能量 1 eV，前面有 2 eV 的有限势垒。右边的探测器就一定没有计数吗？','An electron has 1 eV and faces a finite 2 eV barrier. Must the right detector receive nothing?'],
    controls:[domain(ctl('energy','入射能量','Incident energy',.1,5,1,.1,'eV'),1e-6,1e4,'positive incident kinetic energy in eV for a scattering state'),
      domain(ctl('top','势垒高度','Barrier height',0,10,2,.1,'eV'),0,1e4,'nonnegative barrier height in eV'),
      domain(ctl('width','势垒宽度','Barrier width',0,1,.2,.01,'nm'),0,1e3,'nonnegative width in nm'),
      pick('shape','势垒形状','Barrier',[['平顶','Flat'],['下坡 256 阶','256 steps']])],
    duration:4,primary:'width',compare:p=>({...p,width:!p.width?.2:p.width>500?p.width/2:p.width*2}),
    inline:['transmit','reflect','density','x'],
    fields:[['transmit','透射概率','Transmission'],['reflect','反射概率','Reflection'],['density','此处相对概率密度','Relative density'],['x','探针位置','Probe x','nm'],['flux','流量比之和','R + T']],
    data:(p,t)=>{const a=transmission(p,t)
      return [expText(a.logT),a.R<1e-24?'≈0':Number(a.R.toPrecision(6)),expText(a.here),Number(a.x.toPrecision(6)),Number((a.R+a.T).toPrecision(10))]},
    marks:()=>[stop('in','左边界','Left edge',0),stop('middle','中面','Midpoint',2),stop('out','右边界','Right edge',4)],
    frame:(p,t)=>'x = '+Number((p.width!*Math.round(t*64)/256).toPrecision(4))+' nm',
    hint:['拖势垒的右上角改宽度和高度，沿下方曲线移动探针。','Drag the upper right handle to change height and width. Move the probe along the lower graph.'],
    note:tunnelNote,feedback:tunnelNote,
    assume:['一维非相对论电子定态散射，左右势能为 0。由右侧纯出射波反向传递波函数及导数，逐层匹配。下坡取中点高度，按 256 层台阶计算。','Stationary 1D nonrelativistic electron scattering. Both leads at zero potential. Match wavefunction and derivative backward from the outgoing wave. Ramp represented by 256 midpoint steps.'],
    caption:['探针扫过势垒，进度不是电子飞行时间。下图取 256 层边界，相对密度按对数画。','A spatial scan, not a flight time. Log density relative to incoming amplitude squared at 256 layer boundaries.'],
    math:[tex`\psi''=\frac{2m(V-E)}{\hbar^2}\psi`,tex`\psi_L=Ae^{ikx}+Be^{-ikx},\quad\psi_R=e^{ik(x-w)}`,tex`R=|B/A|^2,\quad T=1/|A|^2`],
    source:'OpenStax University Physics 3, 7.6. University of Richmond, The Transfer Matrix Method. NIST CODATA 2022.',
  }),
}
