import {digits,domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// 以两支等幅深水波的中心波长为长度单位，4 个载波周期对应演示时钟的 8 格。
export function packetPair(p:Params,t:number){
  const λ=p.wavelength!,k=2*Math.PI/λ,d=p.band!/100,lo=Math.sqrt(p.gravity!*k*(1-d)),hi=Math.sqrt(p.gravity!*k*(1+d))
  const w=(lo+hi)/2,v=w/k,u=p.gravity!/(lo+hi),group=.5*Math.sqrt(p.gravity!/k)
  const time=t*Math.PI/w,phase=t/2,envelope=u/v*phase
  const outline=(x:number)=>Math.cos(2*Math.PI*d*(x-envelope))
  const height=(x:number)=>outline(x)*Math.cos(2*Math.PI*(x-phase))
  return {λ,k,d,lo,hi,v,u,group,time,phase,envelope,height,outline}
}
const c=299792458
export function emPair(p:Params,t:number,x=p.probe!){
  const phi=2*Math.PI*(x-t/4),a=p.amplitude!,q=p.ellipticity!
  const real=Math.cos(phi),imag=q*Math.sin(phi)
  const y=Math.abs(real)<1e-14?0:real,z=Math.abs(Math.sin(phi))<1e-14?0:imag
  const E=Math.hypot(y,z)*a,B=E/c,time=t*p.wavelength!/(4*c)
  return {E,B,y,z,ey:y*a,ez:z*a,by:-z*a/c,bz:y*a/c,flux:8.8541878188e-12*c*E**2,time}
}
export const waves:Collection={
  groupwave:lab({
    inline:['phase','peak','u'],
    cue:/相速度|群速度|相速[与和]群速|群速[与和]相速|重力波色散|深水波|波的色散|色散关系|group velocity|phase velocity|deep.water waves|wave dispersion/i,
    title:['深水波的相速度与群速度','Phase velocity and group velocity in deep water'],
    why:['盯着一座波峰，它走了 4 个波长。那团鼓起来的轮廓也走了这么远吗？','A carrier crest travels 4 wavelengths. Does the envelope go as far?'],
    controls:[domain(ctl('wavelength','中心波长','Central wavelength',.3,20,2*Math.PI,.1,'m'),.001,1e6),
      domain(ctl('band','波数半宽','Relative half-spacing',1,45,20,1,'%'),.00001,99.99),gravity],
    duration:8,compare:['band',45,5],
    fields:[['peak','包络中心位置','Envelope center','λ',5],['phase','载波峰位置','Carrier crest','λ',5],
      ['v','载波相速','Carrier speed','m/s',6],['u','包络速度','Envelope speed','m/s',6],['limit','群速极限','Group velocity limit','m/s',6]],
    data:(p,t)=>{const a=packetPair(p,t);return[a.envelope,a.phase,a.v,a.u,a.group]},
    marks:()=>[stop('start','对齐','Aligned',0),stop('one','走 1 波长','One wavelength',2),stop('half','走 2 波长','Two wavelengths',4),stop('end','走 4 波长','Four wavelengths',8)],
    frame:(p,t)=>digits(packetPair(p,t).time,5)+' s',
    given:(p,zh)=>{
      const a=packetPair(p,0),lambda=a.λ===2*Math.PI?'2π':digits(a.λ,7)
      return (zh?'两支等幅深水波，波数 ':'Two equal-amplitude deep-water waves, wave numbers ')+
        digits(a.k*(1-a.d),7)+' / '+digits(a.k*(1+a.d),7)+' rad/m · λ = '+lambda+' m · g = '+p.gravity+' m/s²'
    },
    forecast:{at:'end',direct:true,label:'包络中心位置',en:'Envelope center',unit:'λ',digits:5,
      scale:()=>({min:0,max:5,step:.01,start:1}),read:(p,t)=>packetPair(p,t).envelope,
      explain:(_p,_t,zh)=>zh?'小波峰跟载波的相位走，外轮廓跟两支波的相位差走。':'Follow carrier phase for the crest, phase difference for the envelope.'},
    hint:['拖下方的波数间距。盯住虚线上的菱形，看载波相位标记从哪里穿过。','Drag the spacing below. Compare the envelope diamond with the moving carrier phase mark.'],
    note:(_p,_t,zh)=>zh?'两支波给出的是割线斜率。把间距变小，包络速度才趋向中心的群速度。这里没有突然开启的信号前沿。':'Two tones give a secant slope. Reduce spacing to approach the group velocity at the center. There is no sharp signal front here.',
    assume:['深水小振幅重力波，忽略表面张力。两支波的振幅各归一到 0.5，标记跟着同一个包络峰。','Small deep-water gravity waves without capillarity. Amplitude 0.5 each. Track one envelope maximum.'],
    caption:['横轴按中心波长计，时钟换算成秒。蓝圈跟载波相位。','Distance in central wavelengths. Time converted to seconds. Ring follows carrier phase.'],
    math:[tex`\omega_\pm=\sqrt{g(k\pm\delta)},\quad v_p=\bar\omega/k`,tex`u=\frac{\omega_+-\omega_-}{2\delta},\quad v_g=\frac12\sqrt{g/k}`,
      tex`h=\cos(kx-\bar\omega t)\cos[\delta(x-ut)]`],
    source:'Feynman Lectures I.51 · Waves, group velocity · Stewart, Oceanography 16.1',
  }),
  radiation:lab({
    inline:['e','b','flux'],
    cue:/(?:电场|E)\s*(?:、|和|与|,)\s*(?:磁场|B).{0,8}(?:传播|偏振|同步)|电磁波(?!谱)|电场和磁场的?相位|平面电磁波|椭圆偏振|圆偏振|电磁场传播|electromagnetic (?:plane )?waves?|circular polarization|elliptical polarization|Poynting vector|坡印廷矢量/i,
    title:['平面电磁波与圆偏振','Electromagnetic plane waves and circular polarization'],
    why:['把探针留在同一处。电场到峰值后，还要等一会儿磁场才最大吗？','When the electric field peaks at a probe, is there a delay before the magnetic field peaks?'],
    controls:[ctl('ellipticity','第二分量系数','Second component',-1,1,0,.05),ctl('probe','探针位置','Probe position',0,2,.5,.01,'λ'),
      domain(ctl('wavelength','波长','Wavelength',.1,5,1,.1,'m'),1e-16,1e12),
      domain(ctl('amplitude','电场幅值','Electric amplitude',0,10,3,.1,'V/m'),0,1e15)],
    duration:8,compare:['ellipticity',1,0],
    fields:[['e','电场大小','Electric magnitude','V/m',6],['b','磁场大小','Magnetic magnitude','nT',6],['flux','瞬时能流密度','Instantaneous flux','W/m²',7],
      ['ey','电场 y 分量','E along y','V/m',6],['bz','磁场 z 分量','B along z','nT',6]],
    data:(p,t)=>{const a=emPair(p,t);return[a.E,a.B*1e9,a.flux,a.ey,a.bz*1e9]},
    marks:p=>{const max=4*(p.probe!%.5)
      return [stop('start','出发','Start',0),stop('side','四分之一周期','Quarter period',1),stop('half','半周期','Half period',2),
        stop('turn','一周期','One cycle',4),stop('end','两周期','Two cycles',8),
        ...(max>1e-6&&max<2-1e-6&&Math.abs(max-1)>1e-6?[stop('peak','探针处相位对齐','Probe in phase',max)]:[])].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>digits(emPair(p,t).time,6)+' s',
    hint:['横拖探针，看同一处的两支箭头。把第二分量调到 1，观察箭头转动时能流怎么变。','Drag the probe to compare both fields at one point. Set the second component to 1 and watch the flux as the arrows turn.'],
    note:(_p,_t,zh)=>zh?'图中把磁场乘光速 c，再和电场比。同一点的两支箭头始终等长，有场时互相垂直，能量沿 +x 走。':'Scale B by light speed c. Arrows have equal length and, when nonzero, are perpendicular. Energy travels along +x.',
    assume:['真空单色平面波。传播方向 +x。沿 −x 看向波源，y 向右，z 向上。只改偏振椭圆的有符号短轴。','Vacuum monochromatic wave traveling along +x. Looking back along −x, y points right and z up. Vary the signed minor axis.'],
    caption:['磁场按 c 放大，长度按峰值归一。每 4 格走 1 周期。','B scaled by c. Lengths normalized to peak. One period per 4 clock units.'],
    math:[tex`\phi=2\pi(x/\lambda-ct/\lambda)`,tex`(E_y,E_z)=E_0(\cos\phi,q\sin\phi)`,tex`c(B_y,B_z)=(-E_z,E_y),\quad S_x=\epsilon_0cE^2`],
    source:'University of Texas at Austin · Electromagnetic waves in vacuum · OpenStax University Physics II 16',
  }),
}
