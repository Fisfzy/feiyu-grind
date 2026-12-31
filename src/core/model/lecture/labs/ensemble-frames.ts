import {digits,domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export function voyageTime(p:Params,t:number){
  const v=p.beta!,factor=Math.sqrt((1-v)*(1+v)),L=p.distance!,half=L/v,earth=t*half/4
  const x=L*(t<=4?t:8-t)/4,local=earth*factor,properDistance=L*factor
  const out=half*factor**2,back=half*(1+v*v),assigned=t<=4?earth*factor**2:earth+v*x
  return {v,L,half,earth,x,local,properDistance,out,back,assigned}
}
export const Gsolar=1476.62503805 // GM_sun/c² in m, IAU 2015 nominal solar mass parameter
export function laboratory(p:Params,t:number){
  const g=p.gravity!,f=t/6,T=Math.sqrt(2*p.height!/g),dt=f*T
  const acc=p.kind===1?0:g,room=p.kind===0?g:0,rocket=p.kind===1?g:0
  const separation=p.height!*(1-(acc-room+rocket)/g*f*f),reading=p.mass!*(acc-room+rocket)
  const k=p.masssolar!*Gsolar/(p.impact!*1000),alpha=4*k,weak=k<=.001
  const light=(x:number)=>-2*k*(Math.hypot(1,x)+x)
  // 潮汐张量取小区域内常数。横向和径向分别解 ξ''=-aξ, ξ''=2aξ。
  const u=.5*f
  return {dt,T,separation:Math.max(0,separation),reading,alpha,weak,light,k,arcsec:alpha*180/Math.PI*3600,
    lateral:Math.cos(u),radial:Math.cosh(Math.SQRT2*u),u}
}
export function horizon(p:Params,t:number){
  const x=p.radius!,factor=x>2?Math.sqrt((x-2)/x):null,kind=x<=2?'horizon':x<3?'none':x===3?'light':x<6?'unstable':x===6?'edge':'stable'
  const orbit=x>=3,period=orbit?2*Math.PI*x**1.5:null,angle=period?t/period*2*Math.PI:0
  const energy=x>3?(1-2/x)/Math.sqrt((x-3)/x):null,beta=orbit?1/Math.sqrt(x-2):null
  const z=factor===null?null:2/(x*factor*(1+factor)),radius=p.masssolar!*Gsolar*x/1000
  const seconds=period===null?null:period*Gsolar*p.masssolar!/299792458
  return {x,kind,factor,period,angle,z,energy,beta,radius,seconds}
}
export function orbitMessage(kind:string,zh:boolean){
  if(kind==='horizon')return zh?'视界处或以内没有静止发光者。':'No static emitter at or inside the horizon.'
  if(kind==='none')return zh?'这里没有自由圆轨道。':'No free circular orbit here.'
  if(kind==='light')return zh?'光子圆轨道，径向不稳定。':'Photon orbit, radially unstable.'
  if(kind==='unstable')return zh?'有质量物体能绕圆，径向扰动会放大。':'Circular orbit possible but unstable.'
  if(kind==='edge')return zh?'最内稳定圆轨道的临界位置。':'Marginally stable circular orbit.'
  return zh?'圆轨道稳定，小径向扰动有回复作用。':'Stable circular orbit with radial restoring force.'
}
const solar=domain(ctl('masssolar','中心质量','Central mass',.5,20,1,.5,'M☉'),1e-12,1e15)
const stages=()=>[stop('start','起点','Start',0),stop('half','中途','Halfway',3),stop('end','末帧','End',6)]
export const frames:Collection={
  twins:lab({
    inline:['proper','earth','contracted'],
    cue:/双生子|双胞胎佯谬|孪生子|长度收缩|尺缩效应|钟慢尺缩|洛伦兹收缩|twin(?:s|.s)? paradox|length contraction|Lorentz contraction/i,
    title:['双生子与长度收缩','Twin paradox and length contraction'],
    why:['飞船掉头回来，两人都说对方的钟走得慢。见面时的年龄差会抵消吗？','Each sees a slow moving clock. Will the age differences cancel on reunion?'],
    controls:[domain(ctl('beta','速率除以 c','Speed / c',.05,.99,.8,.01),1e-8,.999999999999999,'outbound speed strictly between zero and c'),
      domain(ctl('distance','地球系单程距离','Earth-frame distance',.5,20,4,.5,'ly'),1e-8,1e12)],
    duration:8,compare:['beta',.6,.8],
    fields:[['proper','飞船经过','Traveler elapsed','yr',6],['earth','地球经过','Earth elapsed','yr',6],['contracted','飞船系星距','Distance in ship frame','ly',6],
      ['assigned','飞船判定的地球时刻','Earth time assigned by ship','yr',6],['jump','转向前后判同时差','Reassignment at turn','yr',6]],
    data:(p,t)=>{const a=voyageTime(p,t);return [a.local,a.earth,a.properDistance,a.assigned,2*a.v*a.L]},
    marks:()=>[stop('start','出发','Depart',0),stop('turn','转向前后','Turn',4),stop('return','返程中点','Return halfway',6),stop('end','重逢','Reunion',8)],
    frame:(p,t,zh)=>(zh?'地球 ':'Earth ')+digits(voyageTime(p,t).earth,5)+' yr',
    hint:['横拖速率标记。停在转向处，沿两条虚线读同一只地球钟。','Drag the speed marker. At the turn, follow both dashed lines to the same Earth clock.'],
    note:(_p,_t,zh)=>zh?'飞船更换惯性系，给远方地球分配的同时刻随之改变。转向帧读数取转向前。地球钟本身没有跳动。':'The traveler switches frames and reassigns simultaneity on Earth. The turn readout uses the outgoing frame. The Earth clock never jumps.',
    assume:['地球和目标星相对静止。忽略引力，瞬时转向。图上连线表示判同时，未计光行时。','Earth and star at rest. No gravity, instantaneous turn. Lines indicate simultaneity, not signal arrival.'],
    caption:['横轴光年，纵轴地球年。两轴各自缩放。','Horizontal light-years, vertical Earth years. Independent scales.'],
    math:[tex`\gamma=(1-\beta^2)^{-1/2},\quad \tau=T/\gamma,\quad L'=L/\gamma`,tex`t_{\rm Earth}=t-vx/c^2,\quad \Delta t=2vL/c^2`],
    source:'Oregon State University · Geometry of Special Relativity, Twin Paradox',
  }),
  freefall:lab({
    inline:['weight','height','stretch','squeeze'],
    art:['physics/mass'],
    cue:/等效原理|自由落体失重|自由落体.{0,4}电梯|潮汐力|时空弯曲|引力偏折|光线偏折|引力透镜|equivalence principle|tidal forces|spacetime curvature|deflection of light|gravitational lensing/i,
    title:['等效原理、潮汐力与光线偏折','Equivalence principle, tidal forces and deflection of light'],
    why:['电梯、秤和人一起自由落下。秤测到的力是多少？两颗分开的球又能看出什么？','If a lift, scale and rider all fall freely, what will the scale read? What can separated balls reveal?'],
    controls:[pick('kind','环境','Setting',[['自由落下','Falling'],['火箭加速','Rocket'],['地面静止','Ground'],['潮汐力','Tides'],['光线偏折','Bending']]),
      gravity,domain(ctl('mass','秤上质量','Mass on scale',1,100,60,1,'kg'),1e-9,1e8),
      domain(ctl('height','放球高度','Release height',.1,4,1,.1,'m'),1e-6,1e4),
      solar,domain(ctl('impact','光线瞄准距离','Impact parameter',1e5,3e6,695700,1000,'km'),1e-5,1e20)],
    compare:p=>p.kind===4?{...p,impact:p.impact!>5e19?p.impact!/2:p.impact!*2}:p.kind===3?{...p,kind:0}:{...p,kind:p.kind===2?0:2},
    duration:6,primary:'kind',
    fields:[['weight','秤的支持力','Scale normal force','N',5],['height','球离地板','Height above floor','m',6],
      ['stretch','径向长度比','Radial ratio','',6],['squeeze','横向长度比','Transverse ratio','',6],['angle','一阶总偏折','First-order deflection','″',6]],
    data:(p,t,zh)=>{const a=laboratory(p,t)
      return p.kind===4?['—','—','—','—',a.weak?a.arcsec:(zh?'弱场近似停用':'Outside weak field')]:p.kind===3?['—','—',a.radial,a.lateral,'—']:[a.reading,a.separation,'—','—','—']},
    marks:stages,frame:(p,t)=>{const a=laboratory(p,t);return p.kind===4?digits(-8+16*t/6)+' b':p.kind===3?'u = '+digits(a.u):digits(a.dt,5)+' s'},
    hint:['点选电梯、火箭和地面。再放开一圈小球看潮汐。偏折图能拖动瞄准距离。','Compare lift, rocket and ground. Release a ring of balls to see tides, then drag the impact parameter.'],
    note:(p,_t,zh)=>p.kind===4?(zh?'远处入射与出射方向的夹角按弱场算，不能用匀加速电梯直接代替整段光路。':'Total asymptotic deflection uses a weak field. A uniformly accelerated lift cannot model the whole path.'):
      p.kind===3?(zh?'附近自由落体间的相对加速度仍在。沿径向拉开，两个横向都挤近。':'Neighboring freely falling bodies still accelerate relative to each other. Radial stretch and transverse squeeze remain.'):
        (zh?'秤读的是地板的支持力。自由落下时没有支持力，加速火箭里地板会顶住人。':'The scale measures support. In free fall it reads zero. An accelerating rocket floor pushes up.'),
    assume:['小舱内低速、匀场。另取常潮汐张量的局部解，u 为时间乘 √(GM/r³)。真空光线用球对称弱场，GM/(bc²) ≤ 0.001，忽略遮挡。','Low-speed uniform-field cabin. Separate constant tidal tensor with u=t√(GM/r³). Spherical weak-field ray for GM/(bc²) ≤ 0.001 in vacuum, ignoring occultation.'],
    caption:['舱内视角。潮汐图是径向截面，偏折图另标放大倍率。','Cabin coordinates. Tidal radial section. Ray magnification shown separately.'],
    math:[tex`N=m(g-a_{\downarrow}),\quad y=y_0-\tfrac12(g-a_{\downarrow})t^2`,
      tex`X/X_0=\cos u,\quad Y/Y_0=\cosh(\sqrt2 u)`,tex`\alpha\simeq 4GM/(bc^2)`],
    source:'Einstein Online, Equivalence Principle · UCSD Physics 161, deflection of light · IAU 2015 B3',
  }),
  blackhole:lab({
    inline:['red','status'],
    cue:/黑洞(?!照片|电影|游戏|洞洞|预算|资金|效应股)|[施史]瓦西|引力红移|光子球|事件视界|最内稳定圆轨道|black holes?|Schwarzschild|photon sphere|gravitational redshift|\bISCO\b/i,
    title:['黑洞圆轨道、视界与引力红移','Black hole orbits and gravitational redshift'],
    why:['离黑洞还有很远，一定会掉进去吗？把轨道往里移，哪一圈开始不稳定？','Must a distant body fall into a black hole? Move the orbit inward to find where stability ends.'],
    controls:[domain(ctl('radius','半径除以 GM/c²','Radius / (GM/c²)',1,18,9,.1),.0001,1e6),solar],
    duration:p=>horizon(p,0).period??1,sharedEnd:true,compare:['radius',5,9],
    fields:[['status','轨道类型','Orbit type'],['red','静止光源红移 z','Static redshift z','',7],
      ['beta','局部速率除以 c','Local speed / c','',6],['time','远处测得周期','Period at infinity','s',7],
      ['radius','面积半径','Areal radius','km',6],['energy','单位静能的轨道能量','Energy / rest energy','',6]],
    data:(p,t,zh)=>{const a=horizon(p,t)
      return [orbitMessage(a.kind,zh),a.z??'—',a.beta??'—',a.seconds??'—',a.radius,a.energy??'—']},
    marks:(p,end)=>!horizon(p,0).period?[stop('start','半径','Radius',0)]:
      [stop('start','出发','Start',0),stop('quarter','转 90°','Quarter',end/4),stop('half','半圈','Half orbit',end/2),stop('end','一圈','Orbit',end)],
    frame:(p,t)=>digits(t*Gsolar*p.masssolar!/299792458,6)+' s',
    hint:['拖半径，或点 2、3、6 这几圈。看静止光源的红移和自由圆轨道分别需要什么条件。','Drag radius or select 2, 3 or 6. Compare the conditions for static emission and free circular motion.'],
    note:(_p,_t,zh)=>zh?'红移单独取这个半径上被托住的光源。绕行者还有运动效应。视界、光子球和稳定圆轨道的边界各不相同。':'Redshift uses a separate supported emitter at that radius. An orbiting source has motion effects too. Horizon, photon sphere and stability boundary differ.',
    assume:['非旋转、无电荷的施瓦西时空，测试粒子，赤道面。r 用 GM/c² 计，周期用无穷远时钟。只解精确圆轨道，不追踪坠落。','Schwarzschild test orbit in the equatorial plane. Radius in GM/c². Period by a distant clock. Exact circles only, no plunge simulation.'],
    caption:['俯视图按面积半径画，同心圈不表示固有距离。','Top view uses areal radius, not proper distance.'],
    math:[tex`x=rc^2/(GM),\quad 1+z=(1-2/x)^{-1/2}`,
      tex`v/c=1/\sqrt{x-2},\quad T_\infty=2\pi x^{3/2}GM/c^3`,tex`E/(mc^2)=(1-2/x)/\sqrt{1-3/x}`],
    source:'NYU General Relativity lecture 22 · Rochester AST 142 gravitational time dilation · IAU B3',
  }),
}
