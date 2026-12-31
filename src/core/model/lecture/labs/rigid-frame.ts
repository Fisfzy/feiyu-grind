import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real} from './rigid-body.js'

export const tau=2*Math.PI
export function orbital(p:Params){
  const e=p.eccentricity!,rp=p.radius!,mu=p.mu!,a=rp/(1-e),b=a*Math.sqrt((1-e)*(1+e)),ra=a*(1+e)
  const vc=Math.sqrt(mu/rp),vp=vc*Math.sqrt(1+e),period=tau*a*Math.sqrt(a/mu),original=tau*rp/vc
  return {e,rp,mu,a,b,ra,vc,vp,period,original}
}
// 椭圆开普勒方程单调。保留真近点角的圈数，避免把多走整圈误读成角差消失。
export function kepler(p:Params,t:number){
  const orbit=orbital(p),{a,b,e,mu,period,rp,vc}=orbit
  // 解当前一圈的偏近点角。扇形从本圈起点画，累计转角与面积仍从发射时起算。
  const raw=Math.max(0,t)/period,eighth=Math.round(raw*8)/8
  const turns=Math.abs(raw-eighth)<=4*Number.EPSILON*raw?eighth:raw,laps=Math.max(0,Math.ceil(turns)-1)
  const fraction=turns-laps,M=tau*fraction
  let l=0,r=tau
  for(let i=0;i<60;i++){const v=.5*(l+r);if(v-e*Math.sin(v)<M)l=v;else r=v}
  const local=fraction===0?0:fraction===1?tau:.5*(l+r),E=tau*laps+local
  const x=a*(Math.cos(local)-e),y=b*Math.sin(local),rr=a*(1-e*Math.cos(local)),rate=Math.sqrt(mu*a)/rr
  const vx=-rate*Math.sin(local),vy=rate*b/a*Math.cos(local),speed=Math.hypot(vx,vy)
  const old=vc*t/rp,area=Math.PI*a*b*turns
  const theta=e===0?old:tau*laps+(fraction===1?tau:Math.atan2(y,x)+(y<0?tau:0))
  return {...orbit,E,x,y,rr,vx,vy,speed,area,theta,old,laps,fraction,lead:e===0?0:(theta-old)*180/Math.PI}
}
export function platform(p:Params,t:number){
  const v=p.speed!,w=p.omega!,angle=w*t,c=Math.cos(angle),s=Math.sin(angle),R=v*t
  const x=R*c,y=-R*s,vx=v*c+w*y,vy=-v*s-w*x
  const ax=2*w*vy,ay=-2*w*vx,cx=w*w*x,cy=w*w*y
  return {R,v,w,angle,x,y,vx,vy,ax,ay,cx,cy,cor:Math.hypot(ax,ay),out:Math.abs(w*w*R)}
}
export const frames:Collection={
  equalarea:lab({
    title:['椭圆轨道与面积定律','Elliptical orbits and Kepler’s second law'],
    cue:/椭圆轨道|^轨道转移$|开普勒第?[二2]定律|面积定律|轨道变轨|卫星变轨|切向加速变轨|elliptic(?:al)? orbit|kepler.{0,3} second law|equal areas in equal times/i,
    why:['卫星在圆轨道上向前加速。相对留在原轨道的同伴，它会一直越跑越靠前吗？','A satellite gets a forward boost in circular orbit. Will it keep gaining on a companion left in that orbit?'],
    controls:[domain(ctl('eccentricity','变轨后偏心率','New eccentricity',0,.8,.5,.01),0,.999999,'a bound ellipse requires 0 ≤ e < 1'),
      domain(ctl('radius','初始轨道半径','Starting orbital radius',6500,30000,7000,100,'km'),1e-5,1e15,'positive radius from a point mass center'),
      domain(ctl('mu','中心天体 GM','Central GM',1e5,7e5,398600,1000,'km³/s²'),1e-10,1e24,'positive standard gravitational parameter')],
    duration:p=>orbital(p).period,sharedEnd:true,compare:['eccentricity',0,.5],art:['physics/satellite'],inline:['speed','lead'],
    fields:[['speed','轨道速率','Speed','km/s'],['radius','离中心','Radius','km'],['area','已扫面积','Swept area','km²'],['lead','累计领先角','Unwrapped lead angle','°'],['boost','加速量','Speed increment','km/s'],['period','新周期','New period','s']],
    data:(p,t)=>{const a=kepler(p,t);return [a.speed,a.rr,a.area,a.e===0?0:a.lead,a.vp-a.vc,a.period].map(real)},
    marks:(p,T)=>{
      const circle=p.eccentricity===0
      return [
        stop('launch',circle?'起点':'近心点',circle?'Start':'Periapsis',0),
        stop('early',circle?'1/48 圈':'刚加速',circle?'1/48 orbit':'After burn',T/48),
        stop('slice','第 1 份面积','First sector',T/8),
        stop('far',circle?'半圈':'远心点',circle?'Half orbit':'Apoapsis',T/2),
        stop('return',circle?'一圈':'再回近心点',circle?'One orbit':'Return',T),
      ]
    },
    frame:(_,t)=>real(t)+' s',
    hint:['拖动轨道左端调节偏心率。每份用时相同，面积一样吗？再看两颗卫星各转了多少度。','Drag the left handle to change eccentricity. Compare areas swept in equal times. How far has each satellite turned?'],
    note:(p,_t,zh)=>!p.eccentricity?zh?'两颗卫星都留在同一圆轨道上，半径与速率不变。':'Both remain on the same circular path at constant radius and speed.':
      zh?'近心点加速，远心点升高。到远处速度变小，同样一段时间转过的角度也小。新周期更长。':'A forward burn raises apoapsis. At larger radius the satellite moves more slowly through a smaller angle in the same time. Its period is longer.',
    assume:['点质量二体，固定中心，原轨道为圆。近心点一次切向加速，由新偏心率决定。领先角保留累计圈数。','Fixed point primary, Kepler motion. One prograde tangential impulse from a circle, specified by new eccentricity. Lead angle keeps completed revolutions.'],
    caption:['图标放大，时间加速。色块按新周期的 1/8 分。空心点仍走原圆。','Enlarged icons, accelerated time. Sectors each cover 1/8 of the new period. Hollow point remains on the circle.'],
    math:[tex`r_p=a(1-e),\quad v_p=\sqrt{GM(1+e)/r_p}`,tex`E-e\sin E=2\pi t/T,\quad T=2\pi\sqrt{a^3/(GM)}`,tex`S(t)=\pi ab\,t/T`],
    source:'OpenStax University Physics 1, 13.4–13.5. NASA Basics of Space Flight, chapter 4.',
  }),
  turntable:lab({
    inline:['x','y','radius','cor','cf'],
    title:['转动参考系与科里奥利力','Rotating frames and the Coriolis effect'],
    cue:/转动参考系|旋转参考系|科里奥利|科氏力|科里奥利加速度|coriolis|rotating (?:reference )?frames?/i,
    why:['小球从圆盘中心滑出，水平合力为 0。跟着盘子转的人会看到直线吗？','A puck leaves the disk center with no horizontal force. Does a rider on the disk see a straight line?'],
    controls:[domain(ctl('omega','圆盘角速度','Platform angular speed',-4,4,Math.PI/2,.1,'rad/s'),-1e6,1e6,'constant signed angular speed'),
      positive('speed','离心初速','Launch speed',1,.1,'m/s'),positive('span','观察时间','Observation time',2,.1,'s')],
    duration:p=>p.span!,sharedEnd:true,compare:p=>({...p,omega:p.omega?-p.omega:1}),
    fields:[['x','盘上 x','Rotating x','m'],['y','盘上 y','Rotating y','m'],['radius','离中心','Radius','m'],['cor','科氏加速度大小','Coriolis magnitude','m/s²'],['cf','离心加速度大小','Centrifugal magnitude','m/s²']],
    data:(p,t)=>{const a=platform(p,t);return [a.x,a.y,a.R,a.cor,a.out].map(v=>Math.abs(v)<1e-14?'0':real(v))},
    marks:(p,end)=>[stop('start','离手','Launch',0),...[1,2].flatMap(i=>{
      const t=i*Math.PI/(2*Math.abs(p.omega!))
      return t<end-1e-10?[stop('arc'+i,i===1?'盘转 1/4 圈':'盘转半圈',i===1?'Quarter revolution':'Half revolution',t)]:[]
    }),stop('end','最后位置','Final position',end)],
    frame:(_,t)=>real(t)+' s',
    hint:['拖左边的小球，或点下方换旋向。观察盘上的偏转方向。','Drag the puck at left or reverse rotation below. Check the bend in rotating coordinates.'],
    note:['地面看球沿直线匀速滑。旋转坐标在变，在这个系里写加速度要同时加上科氏项和离心项。','In the lab the puck coasts along a straight line. Changing axes introduce both Coriolis and centrifugal terms in the rotating frame.'],
    assume:['水平无摩擦，盘以恒定角速度绕中心转。初始沿共同的 +x 方向出发。逆时针为正。','Horizontal frictionless motion. Uniform rotation about the launch point. Initial velocity along shared +x. Counterclockwise positive.'],
    caption:['左右是同一个球。盘上虚线是离心项，实线是科氏项，同帧同尺，轨迹最多只留最近 3 圈。','One puck in both views. Dashed centrifugal and solid Coriolis arrows share a scale within a frame. Last three turns at most.'],
    math:[tex`(x',y')=vt(\cos\Omega t,-\sin\Omega t)`,tex`\mathbf a'=-2\mathbf\Omega\times\mathbf v'-\mathbf\Omega\times(\mathbf\Omega\times\mathbf r')`],
    source:'MIT OCW 16.07 Dynamics, lecture 8. OpenStax College Physics 2e, 6.4 · Rotating frames',
  }),
}
