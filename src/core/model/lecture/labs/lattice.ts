import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {nuclei} from './lattice-nucleus.js'

// 同晶面间距，沿法线扫描 q。先约到最近的整数级次，再算有限几何级数。
export const intensity=(u:number,N:number)=>{
  const x=Math.PI*(u-Math.round(u))
  return Math.abs(x)<1e-13?1:Math.min(1,(Math.sin(N*x)/(N*Math.sin(x)))**2)
}
// 在 sin θ = 1 的端点，nλ 的乘法和随后的除法可能多出一个末位。
export function braggAngle(n:number,lambda:number,d:number){
  const sine=n*lambda/(2*d)
  if(Math.abs(sine-1)<=Number.EPSILON)return 90
  return sine>1?null:Math.asin(sine)*180/Math.PI
}
export function diffraction(p:Params,t:number){
  const a=p.spacing!,g=2*Math.PI/a,theta=p.angle!*t/6,n=p.order!
  const bragg=braggAngle(n,p.lambda!,a)
  const q=4*Math.PI*Math.sin(theta*Math.PI/180)/p.lambda!,u=q/g,I=intensity(u,p.layers!)
  return {a,g,n,bragg,theta,q,u,I}
}
export const atomicMass=1.66053906892e-27
const planckMeVps=4.135667696923859
// 12 格周期链，+6 和 −6 是同一模。以区边模的周期定播放速度。q=0 是平移自由度。
export function latticeMode(p:Params,t:number){
  const a=p.spacing!,m=p.mode!,M=p.mass!*atomicMass,K=p.stiffness!,q=m*Math.PI/6
  const top=Math.sqrt(K/M)/Math.PI*1e-12
  const ratio=Math.abs(Math.sin(q/2)),freq=top*ratio,secondsPS=t/4/top
  const phase=t*Math.PI*ratio/2,vel=a*Math.PI*top*1000
  const speed=Math.abs(m)===6?0:!m?null:vel*Math.sign(m)*Math.cos(q/2)
  const x=(j:number)=>Math.cos(q*j-phase),v=(j:number)=>Math.sin(q*j-phase)*ratio
  const elastic=(j:number)=>(x(j+1)-x(j))**2/4
  return {m,q,ratio,freq,top,phase,secondsPS,speed,vel,x,v,elastic,k:q/a,quantum:planckMeVps*freq}
}
const spacing=()=>domain(ctl('spacing','相邻间距','Spacing',.1,.8,.2,.01,'nm'),1e-5,1e4)
export const models:Collection={
  ...nuclei,
  bragg:lab({
    cue:/倒(?:易)?格(?:子|矢)?(?:空间)?|倒易点阵|倒易晶格|倒易空间|晶格衍射|晶体衍射|布拉格(?:定律|方程|条件|衍射|角|反射)|X.?射线衍射|Bragg (?:law|diffraction|reflection|angle)|Bragg.s law|reciprocal lattice|crystal diffraction|X.ray diffraction/i,
    title:['晶格、倒格子与布拉格衍射','Reciprocal lattice and Bragg diffraction'],
    why:['相邻晶面距离加倍，衍射峰的间距也会加倍吗？','Double the layer spacing. Will the diffraction peaks be twice as far apart?'],
    controls:[spacing(),domain(ctl('lambda','真空波长','Wavelength',.05,.5,.2,.01,'nm'),1e-5,1e4),
      ctl('angle','扫到的掠射角','Final grazing angle',0,90,60,1,'°'),
      domain(ctl('layers','晶面数','Layers',2,24,6,1,'',true),1,1e6),
      domain(ctl('order','标记级次','Target order',1,5,1,1,'',true),1,1000000)],
    duration:6,compare:p=>({...p,spacing:p.spacing!<=5000?p.spacing!*2:p.spacing!/2}),primary:'spacing',
    fields:[['interval','倒格间距','Peak spacing','nm⁻¹',6],['theta','掠射角','Grazing angle','°',6],
      ['q','散射矢量大小','Momentum transfer q','nm⁻¹',6],['I','相对强度','Relative intensity','%',5],
      ['target','目标布拉格角','Bragg angle','°',6]],
    inline:['interval','theta','q','I','target'],
    data:(p,t,zh)=>{const a=diffraction(p,t);return [a.g,a.theta,a.q,100*a.I,a.bragg??(zh?'无实角':'Inaccessible')]},
    marks:p=>{const a=diffraction(p,6)
      return [stop('start','平行','Grazing',0),...(a.bragg!==null&&a.bragg>0&&a.bragg<a.theta-1e-10?[stop('peak','指定级次','Selected order',6*a.bragg/a.theta)]:[]),stop('end','扫到终点','End',6)]},
    frame:(p,t)=>'θ = '+digits(diffraction(p,t).theta,5)+'°',
    hint:['拖晶面间距 d。下图横轴是散射矢量 q。拖动 q 或点峰顶，比较相邻峰距。','Drag spacing d. Below, drag the scattering coordinate q or select a peak. Compare adjacent peak spacings.'],
    note:(p,t,zh)=>p.layers===1?(zh?'单个面没有相邻面干涉，强度不随 q 变。标记只表示假想周期。':'A single plane gives no interference. The marked period is hypothetical.'):
      diffraction(p,t).bragg===null?(zh?'这一级需要 sin θ 大于 1，改扫角度也到不了。':'This order needs sin θ above 1. No scan angle reaches it.'):
      (zh?'两个相邻面贡献的相位差是 qd。凑满整数圈时，振幅同向，强度出现主峰。':'Adjacent planes differ in phase by qd. Whole turns align the amplitudes and give principal peaks.'),
    assume:['等距、等振幅晶面，沿法线的散射矢量，一次弹性散射。忽略吸收和原子形状因子。掠射角从晶面量。','Equally spaced planes and equal amplitudes. Normal momentum transfer, elastic single scattering, no absorption or form factor. Measure θ from the planes.'],
    caption:['示意前 6 个面。峰图按 q 排列，灰区超出入射波能到的范围。','Up to six planes shown. Peaks plotted against q. Shading is kinematically inaccessible.'],
    math:[tex`G=2\pi/d,\quad q=4\pi\sin\theta/\lambda`,tex`q=nG\iff 2d\sin\theta=n\lambda`,
      tex`I/I_{\max}=[\sin(Nqd/2)/(N\sin(qd/2))]^2`],
    source:'UC Davis Phys 140A Lecture 5 · finite sum of plane amplitudes',
  }),
  phonon:lab({
    cue:/声子|原子链振动|单原子链|格波|晶格(?:振动|动力学)|phonons?|monatomic chain|lattice (?:dynamics|vibrations)/i,
    title:['原子链振动与声子','Lattice vibrations and phonons'],
    why:['相邻原子反向振动时，振得最快。能量包也跑得最快吗？','Neighbors moving in opposition give the highest frequency. Is the group speed also highest?'],
    controls:[ctl('mode','行波模编号','Mode index',-5,6,2,1,'',true),spacing(),
      domain(ctl('mass','每个原子质量','Atomic mass',1,150,40,1,'u'),1e-4,1e8),
      domain(ctl('stiffness','键的劲度','Spring constant',1,100,40,1,'N/m'),1e-8,1e9)],
    duration:8,compare:['mode',6,1],primary:'mode',
    fields:[['frequency','频率','Frequency','THz',6],['vg','对应无限链群速度','Group velocity','m/s',6],['k','波数','Wave number','nm⁻¹',6],
      ['packet','单个声子能量','Quantum','meV',6],['elapsed','经历时间','Elapsed','ps',6]],
    inline:['frequency','vg'],
    data:(p,t,zh)=>{const a=latticeMode(p,t)
      return [a.freq,a.speed??(zh?'左右极限反号':'Opposite one-sided speeds'),a.k,a.m?a.quantum:'—',a.secondsPS]},
    marks:p=>{
      const f=latticeMode(p,0).ratio
      return [stop('start','初态','Start',0),...(f?[stop('quarter','第 1 格过中心','Site 1 crosses',1/f)]:[]),
        ...(f>.25?[stop('reverse','半周期','Half cycle',2/f)]:[]),...(f>.5+1e-12?[stop('period','一周期','One cycle',4/f)]:[]),stop('end','终点','End',8)]
    },
    frame:(p,t)=>digits(latticeMode(p,t).secondsPS,5)+' ps',
    hint:['在曲线上点选整条链的模。看相邻格点间的压缩与舒张，再换到频率最高的点。','Pick a mode on the curve. Watch neighboring bonds compress and stretch. Try the highest frequency.'],
    note:(p,_,zh)=>!p.mode?(zh?'所有原子同移，键长不变。这是零频平移，不计作振动量子。':'All atoms shift equally, changing no bond length. The translation is a zero mode.'):
      p.mode===6?(zh?'相邻原子正好反向。频率达到最高，色散曲线在这里是平的，对应群速度为 0。':'Adjacent sites oppose each other. Frequency peaks where the slope and group velocity vanish.'):
      (zh?'各点的相位差由同一个模固定。量子化后，这整个模每多一份能量 hf，就多一个声子。':'One mode fixes all phase differences. Each extra quantum hf in that mode is one phonon.'),
    assume:['12 个同质量点，首尾相连，最近邻线性弹簧。连续曲线和群速度取无限长链。零波数处群速度分左右极限。','Twelve identical sites, periodic nearest-neighbor springs. Dispersion curve and group velocity are for an infinite chain. Use one-sided limits at zero.'],
    caption:['位移放大的经典纵波。虚线是平衡位置，播放 2 个区边周期。','Magnified classical longitudinal mode. Dashes mark equilibrium. Two zone-edge periods.'],
    math:[tex`f(k)=\frac1\pi\sqrt{K/M}\,|\sin(ka/2)|,\quad ka=2\pi m/12`,tex`x_j\propto\cos(kaj-2\pi ft)`,tex`v_g=2\pi\,df/dk,\quad\Delta E=hf`],
    source:'Illinois ECE 535, Phonons in 1D Crystals · NIST CODATA 2022 atomic mass constant',
  }),
}
