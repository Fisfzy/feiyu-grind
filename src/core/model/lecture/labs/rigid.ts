import {domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real,rigid} from './rigid-body.js'
import {frames} from './rigid-frame.js'

// 无损下坡、粗糙平地、理想弹簧。过接点按能量和速度连续分段到首次停止。
export function cartEnergy(p:Params,t:number){
  const g=p.gravity!,h=p.height!,mu=p.mu!,length=p.length!,m=p.mass!,k=p.stiffness!,alpha=p.angle!*Math.PI/180
  const hill=h/Math.sin(alpha),v0=Math.sqrt(2*g*h),t1=2*hill/v0
  // 在接触点耗尽动能时，μL 的舍入尾数不能触发一次额外的四分之一周期。
  const spent=mu*length,touch=Math.abs(h-spent)<=8*Number.EPSILON*h
  const stopHere=touch||spent>h,rough=stopHere&&!touch?h/mu:length
  const u=stopHere?0:Math.sqrt(2*g*(h-spent)),t2=t1+2*rough/(v0+u)
  const w=Math.sqrt(k/m),max=u/w,end=t2+(stopHere?0:Math.PI/(2*w))
  const phase=t<t1?0:t<t2?1:2,dt=Math.min(t,t2)-t1,beta=Math.min(Math.PI/2,Math.max(0,(t-t2)*w))
  const s=phase===0?hill*(t/t1)**2:hill,flat=phase===0?0:phase===1?(v0-.5*mu*g*dt)*dt:rough
  const x=t>=end?max:max*Math.sin(beta),v=phase===0?v0*t/t1:phase===1?v0-mu*g*dt:t>=end?0:u*Math.cos(beta)
  const energy=m*g*h,H=energy*(1-s/hill),K=.5*m*v*v,heat=stopHere&&t>=end?energy:mu*g*m*flat,U=.5*k*x*x
  return {h,hill,length,m,alpha,t1,t2,end,x,max,v,energy,H,K,U,heat,s,flat,phase,stopHere}
}
const onTrack=(p:Params,t:number,zh:boolean)=>{
  const a=cartEnergy(p,t)
  if(a.stopHere)return zh?'粗糙段足够长，车到达弹簧前或刚好碰到它时就停下，压缩量为 0。':'The rough strip stops the cart before or just as it reaches the spring. Compression is zero.'
  if(!p.mu||!p.length)return zh?'没有摩擦耗散，最深处重力势能全转成弹簧势能。':'No frictional loss. All initial gravitational energy goes into spring energy.'
  return zh?'车和路面都可能升温。把摩擦转成的内能也算上，4 段能量合起来一直是原来的总数。':'Friction warms the surfaces. Including thermal energy keeps the four contributions equal to the initial total.'
}
export const drivePeak=(p:Params)=>Math.sqrt(Math.max(0,p.stiffness!/p.mass!-.5*(p.drag!/p.mass!)**2))
export function driven(p:Params,t:number,f=p.omega!){
  const m=p.mass!,k=p.stiffness!,b=p.drag!,F=p.drive!,w0=Math.sqrt(k/m)
  const d=f===w0?0:k-m*f*f,phase=Math.atan2(b*f,d),A=F/Math.hypot(d,b*f),peak=drivePeak(p)
  const theta=f?Math.PI*t:0,x=A*Math.cos(theta-phase),v=-A*f*Math.sin(theta-phase),a=-f*f*x
  return {m,k,b,F,w0,A,phase,peak,f,theta,x,v,a,force:F*Math.cos(theta),power:.5*b*A*A*f*f}
}
export const rigidMass=positive('mass','质量','Mass',2,.1,'kg')
const stiffness=(v:number)=>positive('stiffness','劲度系数','Spring constant',v,1,'N/m',1e10)
export const models:Collection={
  ...rigid,
  energytrack:lab({
    inline:['K','H','U','heat','x','total'],
    title:['过山车与能量守恒','Coaster and conservation of energy'],
    cue:/过山车|能量条|机械能守恒|动能和势能|弹簧.{0,5}摩擦|coaster and conservation of energy|roller coaster|mechanical energy conservation|conservation of mechanical energy/i,
    why:['下坡小车经过粗糙路面再压弹簧。压到最紧时，消失的机械能去了哪里？','A cart crosses a rough strip before compressing a spring. Where did the missing mechanical energy go?'],
    controls:[rigidMass,positive('height','落差','Drop height',2,.1,'m'),
      domain(ctl('angle','坡角','Slope',5,75,30,1,'°'),.001,90,'downhill slope between 0° and 90°'),
      domain(ctl('mu','动摩擦因数','Sliding friction',0,1,.25,.05),0,100,'nonnegative friction coefficient'),
      domain(ctl('length','粗糙段长','Rough length',0,6,2,.1,'m'),0,1e6,'nonnegative rough strip length'),
      stiffness(60),gravity],
    art:['physics/cart','physics/wheel'],duration:p=>cartEnergy(p,0).end,compare:['mu',0,.25],
    fields:[['K','动能','Kinetic','J'],['H','重力势能','Gravitational','J'],['U','弹性势能','Spring','J'],['heat','摩擦生热','Thermal','J'],['x','压缩量','Compression','m'],['total','总能量','Total','J']],
    data:(p,t)=>{const a=cartEnergy(p,t);return [a.K,a.H,a.U,a.heat,a.x,a.energy].map(real)},
    marks:p=>{const a=cartEnergy(p,0);return [stop('top','发车','Release',0),stop('bottom','坡底','Bottom',a.t1),
      ...(!a.stopHere&&a.length?[stop('touch','碰弹簧','First contact',a.t2)]:[]),stop('end',a.stopHere?'停下':'压到最紧',a.stopHere?'Stopped':'Most compressed',a.end)]},
    frame:(_,t)=>real(t)+' s',
    hint:['点能量条下方切换路面。拖车回看势能、动能和内能的去向。','Switch the surface. Drag the cart to trace potential, kinetic and thermal energy.'],
    note:onTrack,feedback:onTrack,
    assume:['从静止无损下坡，平地粗糙段用恒定滑动制动力 μmg。其余无摩擦，接缝不耗能，车轮质量忽略。到首次停下为止。','Lossless descent from rest. Constant sliding brake μmg on a level strip only. Massless wheels, ideal spring and no loss at track joints. Ends at first stop.'],
    caption:['车、弹簧及弯角示意。柱段长度按能量占比，热量属于车和路面的合计。','Cart, spring and corner schematic. Bar segments show energy shares. Heat belongs to both surfaces.'],
    math:[tex`mgh_0=mgh+\tfrac12mv^2+\tfrac12kx^2+\mu mgs_{\rm rough}`],
    source:'OpenStax University Physics 1, 8.3 · Conservation of energy',
  }),
  forceddrive:lab({
    inline:['amplitude','phase','x','force','peak'],
    title:['受迫振动与共振','Forced oscillations and resonance'],
    cue:/受迫共振|受迫振动|受迫振荡|机械共振|振幅共振|共振曲线|(?:^|讲讲)共振(?:$|怎么回事)|forced oscillations?|driven harmonic oscillator|mechanical resonance/i,
    why:['推力大小不变，只改推动的节奏，摆幅也能变大吗？','Can changing the rhythm alone produce a bigger response at the same force amplitude?'],
    controls:[{...rigidMass,initial:1},stiffness(25),positive('drag','阻尼系数','Damping',2,.1,'kg/s'),
      positive('drive','力的幅值','Drive amplitude',10,.5,'N'),
      domain(ctl('omega','驱动角频率','Drive angular frequency',0,12,5,.1,'rad/s'),0,1e9,'nonnegative angular frequency. Zero is a constant force.')],
    duration:4,primary:'omega',compare:p=>({...p,omega:p.omega===drivePeak(p)?Math.sqrt(p.stiffness!/p.mass!)*1.5:drivePeak(p)}),
    fields:[['amplitude','位移振幅','Displacement amplitude','m'],['phase','位移滞后','Displacement lag','°'],['x','位移','Displacement','m'],['force','外力','Drive','N'],['peak','位移峰的角频率','Amplitude peak at','rad/s'],['power','平均输入功率','Mean input power','W']],
    data:(p,t)=>{const a=driven(p,t);return [a.A,a.phase*180/Math.PI,a.x,a.force,a.peak,a.power].map(v=>Math.abs(v)<1e-14?'0':real(v))},
    marks:p=>p.omega?[stop('push','推力最大','Force peak',0),stop('far','最右','Rightmost',driven(p,0).phase/Math.PI),stop('cycle','1 周期','One cycle',2),stop('end','2 周期','Two cycles',4)]:[stop('push','恒力','Constant force',0)],
    frame:(p,t,zh)=>p.omega?real(t*Math.PI/p.omega)+' s':zh?'静力平衡':'Static balance',
    hint:['拖频响曲线上的点。对比位移峰和固有频率，留意力和位移谁先到峰。','Drag the response marker. Compare peak displacement with natural frequency and watch the lag.'],
    note:(p,_t,zh)=>!drivePeak(p)?zh?'这组阻尼下，位移幅值从 0 频率起一直下降，没有正频率的位移峰。':'With this damping, the largest displacement is static. There is no positive-frequency displacement peak.':
      zh?'共振要比较同样大小的力在不同频率下的响应。位移峰略低于固有频率，固有频率处位移落后力 90°。':'Compare the same drive at different frequencies. Peak displacement is below the undamped natural frequency. The lag at that natural frequency is 90°.',
    assume:['线性阻尼、简谐外力，只看稳态。阻尼与力幅值为正。0 频率取恒力平衡。','Linear positive damping, positive sinusoidal drive amplitude, steady state only. Zero frequency gives static balance.'],
    caption:['每组按 2 个驱动周期播放。上方位移按本组振幅放大，曲线纵轴标实际振幅。','Two drive cycles per run. Motion above is scaled to that run’s amplitude. The graph uses physical amplitudes.'],
    math:[tex`m\ddot x+b\dot x+kx=F_0\cos(\omega t)`,tex`A=\frac{F_0}{\sqrt{(k-m\omega^2)^2+b^2\omega^2}}`],
    source:'OpenStax University Physics 1, 15.6 · Forced oscillations',
  }),
  ...frames,
}
