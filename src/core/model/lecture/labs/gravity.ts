import {cosRad,sinRad} from '../physics/angles.js'
import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {orbits} from './gravity-points.js'
import {stars} from './gravity-star.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

const hubbleYears=3.085677581491367e19/(365.25*86400*1e9)
export function expansion(p:Params,t:number){
  const L=p.lambda!,M=1-L,H=hubbleYears/p.hubble!
  const time=(a:number)=>L?2*H*Math.asinh(Math.sqrt(L/M)*a**1.5)/(3*Math.sqrt(L)):2*H*a**1.5/3
  const scale=(s:number)=>L?(Math.sqrt(M/L)*Math.sinh(1.5*Math.sqrt(L)*s/H))**(2/3):(1.5*s/H)**(2/3)
  const start=time(.1),end=time(1),transition=L?Math.cbrt(M/(2*L)):null
  const change=transition&&transition>.1&&transition<1?6*(time(transition)-start)/(end-start):null
  const age=start+(end-start)*t/6,a=t===change?transition!:t===0?.1:t===6?1:scale(age)
  const acceleration=t===change?0:L-M/(2*a**3)
  const T=2.725,f=t/6
  return {time,scale,start,end,age,a,acceleration,transition,change,temperature:T,source:T*(1+p.redshift!),observer:p.observer!,f}
}
// 波长至少为臂长的 100 倍，使用一阶长波近似。
export const longWaveLimit=299792.458/100
export const longWave=(p:Params)=>p.arm!*p.frequency!<=longWaveLimit
export function interferometer(p:Params,t:number){
  const angle=p.angle!*Math.PI/180,phase=t*Math.PI/3
  const cos=cosRad(2*angle),sin=sinRad(2*angle)
  const signal=cosRad(phase)*p.amplitude!,arm=signal*p.arm!*cos/2
  // h 单位 10⁻²¹，臂长 km，所以长度变化单位为 10⁻¹⁸ m。
  const diff=2*arm,optical=4*Math.PI*diff/p.wave! // 10⁻⁹ rad
  const transform=(x:number,y:number)=>{
    const s=p.amplitude!?.2*signal/p.amplitude:0
    return {x:x+s*(cos*x+sin*y),y:y+s*(sin*x-cos*y)}
  }
  return {signal,arm,diff,optical,cos,sin,transform,ms:1000*t/(6*p.frequency!),period:1000/p.frequency!}
}

export const models:Collection={
  ...stars,...orbits,
  lastscatter:lab({
    cue:/宇宙微波背景|微波背景辐射|最后散射面|暗能量|宇宙(?:的)?(?:加速膨胀|膨胀史)|宇宙学常数|cosmic microwave background|last scattering|dark energy|accelerating universe|\bCMB\b/i,
    title:['宇宙微波背景、暗能量与膨胀史','Cosmic microwave background and dark energy'],
    why:['微波背景来自天空中的某一个方向吗？换个观察位置，谁在最后散射面的中心？','Does the microwave background come from a single direction? Who is at the center of the last-scattering sphere for a different observer?'],
    controls:[pick('view','看哪一段','View',[['最后散射','Last scattering'],['晚期膨胀','Late expansion']]),
      ctl('observer','观察者横坐标','Observer x',-.6,.6,-.35,.05),
      domain(ctl('redshift','光子红移 z','Photon redshift',500,1600,1090,10),0,1e5,'nonnegative redshift of a free-streaming thermal spectrum'),
      ctl('lambda','暗能量占比 ΩΛ','Dark energy ΩΛ',0,.95,.7,.01),
      domain(ctl('hubble','今天 H₀','Present H₀',50,100,70,1,'km/s/Mpc'),1,1000,'positive Hubble constant')],
    duration:6,compare:p=>p.view?{...p,lambda:p.lambda===0?.7:0}:{...p,observer:p.observer!<=0?.4:-.4},
    fields:[['scale','尺度因子 a','Scale factor','',6],['hot','发射温度','Emission T','K',4],['now','今天温度','Today','K',4],['age','模型宇宙年龄','Model age','Gyr',5],
      ['accel','加速度除以 aH₀²','Acceleration / aH₀²','',6],['start','转为加速时 a','Transition a','',6]],
    data:(p,t)=>{const a=expansion(p,t)
      return p.view?[a.a,'—','—',a.age,a.acceleration,a.transition??'—']:['—',a.source,a.temperature,'—','—','—']},
    inline:['scale','hot','now','age','accel'],
    marks:p=>{
      const {change}=expansion(p,6)
      const m=p.view&&change!==null?[stop('change','转为加速','Acceleration begins',change)]:[]
      return [stop('start',p.view?'a = 0.1':'最后散射',p.view?'a = 0.1':'Emission',0),...m,...(p.view?[]:[stop('middle','光在途中','In transit',3)]),stop('end','今天','Today',6)]
    },
    hint:['拖观察者，跟随从四面八方到来的光。再看晚期宇宙，改变暗能量占比，找加速度换号的时刻。','Drag the observer and trace incoming light from all sides. In the late universe vary dark energy and locate the change in acceleration.'],
    note:(p,_t,zh)=>p.view?(zh?'物质项随 a 的 3 次方反比变小，宇宙学常数项不变。曲线的斜率先减后增，需要转折点落在图中。':'The matter term dilutes as a⁻³, while Λ stays fixed. A change in curvature appears only if the transition falls in view.'):
      (zh?'圆是这位观察者今天收到的光最后散射处的截面。换个观察者也会在自己所见球面的中心。':'The circle cuts through the last-scattering sphere of light arriving today. Another observer is centered on a different sphere.'),
    assume:['第一图用均匀共动截面、归一共形时间，忽略各向异性，默认 z≈1090。第二图为平坦尘埃加 Λ 的独立晚期近似，a 从 0.1 到 1，年龄按同一简化模型外推。','Isotropic comoving slice with normalized conformal time and illustrative z≈1090. Separate flat matter-plus-Λ model from a=0.1 to 1, age extrapolated within that model.'],
    caption:['最后散射面只画截面，大小未按真实距离缩放。膨胀史忽略辐射。','Slice only, no absolute distance scale. Late expansion neglects radiation.'],
    math:[tex`T_{\rm em}=2.725(1+z)\ \mathrm{K}`,tex`H^2/H_0^2=(1-\Omega_\Lambda)a^{-3}+\Omega_\Lambda`,tex`\ddot a/(aH_0^2)=\Omega_\Lambda-(1-\Omega_\Lambda)/(2a^3)`],
    source:'NASA COBE FIRAS and CMB · Cambridge cosmology, Friedmann equations',
  }),
  strain:lab({
    cue:/引力波|重力波干涉仪|激光干涉引力波|gravitational waves?|gravitational.wave strain|\bLIGO\b/i,
    title:['引力波与干涉仪','Gravitational waves and interferometers'],
    why:['引力波到来时，两臂一起伸长，还是一条变长、另一条变短？转过 45° 会怎样？','Do both arms lengthen together? What happens if the polarization turns through 45°?'],
    controls:[domain(ctl('arm','两臂原长 L','Arm length',.5,10,4,.5,'km'),.001,100,'positive common arm length'),
      domain(ctl('amplitude','应变振幅','Strain amplitude',0,5,1,.1,'10⁻²¹'),0,1e8,'weak strain'),
      domain(ctl('frequency','引力波频率','GW frequency',10,300,100,5,'Hz'),.001,1e5,'positive wave frequency'),
      domain(ctl('wave','激光真空波长','Laser wavelength',500,1600,1064,1,'nm'),1,1e7,'positive vacuum wavelength'),
      ctl('angle','偏振轴角度','Polarization angle',0,90,0,1,'°')],
    constraints:(p,zh)=>!longWave(p)?[zh?'波长还不到臂长的 100 倍，不能用这里的长波近似。调低频率或缩短臂长。':'long-wavelength limit requires arm length × frequency ≤ 2997.92458 km/s (wavelength ≥ 100 arms)']:[],
    duration:6,primary:'angle',compare:p=>!longWave(p)?{...p,frequency:2997/p.arm!}:{...p,angle:p.angle===45?0:45},
    fields:[['diff','两臂长度差','Arm difference','am',6],['x','横臂改变量','X arm change','am',6],['y','纵臂改变量','Y arm change','am',6],
      ['phase','往返相位差','Round-trip phase shift','nrad',8],['time','经过时间','Elapsed','ms',6]],
    data:(p,t)=>{const a=interferometer(p,t);return [a.diff,a.arm,-a.arm,a.optical,a.ms]},
    inline:['diff','x','y','time'],
    marks:()=>[stop('start','第一峰','First crest',0),stop('zero','过零','Zero',1.5),stop('reverse','互换','Reversed',3),stop('end','一周期','One cycle',6)],
    frame:(p,t)=>digits(interferometer(p,t).ms,5)+' ms',
    forecast:{at:'end',label:'横臂减纵臂',en:'X minus Y',unit:'am',direct:true,
      scale:p=>{const range=p.arm!*(p.amplitude!||1)*1.5;return {min:-range,max:range,start:0,step:range/150}},
      read:(p,t)=>interferometer(p,t).diff,
      explain:(_p,_t,zh)=>zh?'两臂的一阶改变量大小相等、符号相反。相减后变成横臂改变量的 2 倍。':'The first-order arm changes are opposite. Their difference is twice the X change.'},
    given:(p,zh)=>'L = '+p.arm+' km, h₀ = '+p.amplitude+' × 10⁻²¹, ψ = '+p.angle+'°. '+(zh?'正峰，求横臂减纵臂。':'Positive crest. Find X minus Y.'),
    hint:['拖时钟，让横臂和纵臂交替变化。拖圆环上的空心点把偏振转到 45°，比较粒子环形变和干涉仪的差分读数。','Scrub one cycle. Drag the hollow dot to 45° and compare the distorted test ring to the arm-length difference.'],
    note:(_p,_t,zh)=>zh?'引力波改变两臂的相对长度，本地激光读出往返相位差。偏振轴转 45° 后，这对臂的一阶长度差为 0，粒子环仍会变形。':'A local laser reads differential round-trip phase. At 45° this arm pair has zero first-order difference, even as the test ring deforms.',
    assume:['正入射、弱场一阶、长波近似，等长 Michelson 单次往返，无光腔增益。图上形变按峰值归一到 20%，长度读数保留真实量级，1 am=10⁻¹⁸ m。','Normal incidence, weak strain at first order, long-wavelength limit. Equal arms, one round trip, no cavity gain. Peak deformation scaled to 20%. 1 am = 10⁻¹⁸ m.'],
    caption:['形变夸张到峰值 20%，慢放 1 周期。1 am = 10⁻¹⁸ m。','Exaggerated peak deformation of 20%. One slow cycle. 1 am = 10⁻¹⁸ m.'],
    math:[tex`\Delta L_x=-\Delta L_y=\tfrac12 Lh\cos(2\psi)`,tex`\Delta\phi=4\pi(\Delta L_x-\Delta L_y)/\lambda`],
    source:'LIGO P1600139 calibration · Oregon gravitational-wave polarization lecture',
  }),
}
