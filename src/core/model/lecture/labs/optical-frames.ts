import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
const beta=domain(ctl('beta','相对速度 v/c','Relative speed v/c',-.95,.95,.6,.05),-.999999999999,.999999999999,'a massive inertial observer requires |v| < c')
const gamma=(v:number)=>1/Math.sqrt((1-v)*(1+v))
const show=(v:number)=>Number(v.toPrecision(6)).toString()
export function photon(p:Params,t:number){
  const c=299792458,v=p.beta!,g=gamma(v),h=p.height!,span=2*h
  const proper=span*t/4/c,time=proper*g,period=span*g/c
  return {g,h,v,proper,time,period,x:v*c*time,y:h*(1-Math.abs(1-t/2)),travel:c*time,dx:v*c*period}
}
const lightNote=(p:Params,_t:number,zh:boolean)=>p.beta===0?(zh?'两面镜子在实验室里静止，光只走竖直方向。':'Both mirrors are at rest in the lab. Light moves straight up and down.'):
  zh?'实验室看光走斜线。两边测到的光速相同，较长的路用时更久。和钟一起走的观察者仍看光竖直往返。':
    'In the lab the path is diagonal. Light speed is the same, so the longer path takes more lab time. The rider still sees a vertical round trip.'
export function boost(p:Params,t:number){
  const v=p.beta!*t/4,g=gamma(v),x=p.dx!,u=p.dt!
  const next=(u-v*x)*g,space=(x-v*u)*g
  return {x,u,v,g,next,space,interval:(u-x)*(u+x),bound:v*x}
}
const orderNote=(p:Params,t:number,zh:boolean)=>{
  const a=boost(p,t)
  if(a.x===0&&a.u===0)return zh?'A 和 B 在同一地点、同一时刻，所有惯性系都把它们当成同一事件。':'Both labels denote a single event in all frames.'
  if(a.interval>=0)return zh?'光或更慢的信号能把这两个事件从早连到晚。改变惯性系不会颠倒先后。':'A light-speed or slower signal could link these events. Switching inertial frames preserves their order.'
  if(a.next===0)return zh?'B 落在穿过 A 的同一条等时线上。这个参考系的同步钟给出相同读数。':'B lies on the line through A of equal time in this frame. Synchronized clocks assign identical times.'
  return zh?'比较 B 和穿过 A 的蓝色等时线。在线下，B 在这个参考系里更早发生。线上方则更晚。':'Compare B with the blue equal-time line through A. Below means B is earlier in this frame. Above means later.'
}
export const relative:Collection={
  lightclock:lab({
    inline:['lab','proper','travel','x'],
    title:['光钟与时间膨胀','Light clock and time dilation'],
    cue:/光钟|狭义相对论时间|时间膨胀|钟慢效应|时间延缓|light clock|time dilation/i,
    why:['同一束光从下镜出发再回来，车里和地面测到的路程与用时一样吗？','For one round trip between the mirrors, do the rider and the lab measure the same path length and time?'],
    controls:[beta,domain(ctl('height','镜间距','Mirror separation',.5,5,3,.1,'m'),1e-8,1e16,'positive transverse mirror separation')],
    duration:4,compare:['beta',0,.6],
    fields:[['lab','实验室时间','Lab time','ns'],['proper','固有时间','Proper time','ns'],['gamma','洛伦兹因子','Lorentz factor'],['travel','实验室光程','Lab path','m'],['x','钟的位移','Clock displacement','m']],
    data:(p,t)=>{const a=photon(p,t);return [a.time*1e9,a.proper*1e9,a.g,a.travel,a.x].map(show)},
    marks:()=>[stop('start','发光','Emit',0),stop('top','碰到上镜','Reflect',2),stop('tick','回到下镜','Return',4)],
    frame:(p,t,zh)=>(zh?'地面 ':'Lab ')+show(photon(p,t).time*1e9)+' ns',
    hint:['拖光点看它怎样追上移动的镜子。把速度改到 0，路程和时间一起变。','Drag the pulse to meet each moving mirror. Set speed to zero to compare both distance and time.'],
    note:lightNote,feedback:lightNote,
    assume:['真空，惯性运动，两镜垂直于运动方向排开。固有时间由随钟走的时钟读出。c 取 299792458 m/s。','Vacuum. Inertial motion, transverse mirror spacing. Proper time is read by a comoving clock. c = 299792458 m/s.'],
    caption:['按同一趟光程的进度慢放。左右两图各自等比例，数字分别是两系实测时间。','Slowed by fraction of one trip. Each panel uses equal spatial scales. Times belong to different frames.'],
    math:[tex`c^2(\Delta t/2)^2=h^2+v^2(\Delta t/2)^2`,tex`\Delta \tau=2h/c,\quad\Delta t=\gamma\Delta\tau,\quad\gamma=(1-v^2/c^2)^{-1/2}`],
    source:'OpenStax University Physics 3, 5.3 · Time dilation',
  }),
  simultaneity:lab({
    inline:['dt','speed'],
    title:['时空图与同时性的相对性','Spacetime diagram and relativity of simultaneity'],
    cue:/时空图|闵可夫斯基(?:时空)?图|Minkowski diagram|同时性|洛伦兹变换|相对论.{0,4}同时|relativity of simultaneity|spacetime diagram|lorentz transformation/i,
    why:['地面上两只校过的钟同时闪光。向右运动的观察者用自己那套钟，也会判它们同时吗？','Two synchronized ground clocks flash together. Will synchronized clocks in a moving frame also assign the same time?'],
    controls:[beta,domain(ctl('dx','B 的位置','Position of B',-8,8,4,.1,'光秒 / ls'),-1e10,1e10,'signed distance in light-seconds'),
      domain(ctl('dt','B 的时刻','Time of B',-8,8,0,.1,'s'),-1e10,1e10,'signed time relative to event A in seconds')],
    duration:4,compare:p=>({...p,beta:p.beta?-p.beta:.6}),primary:'beta',
    fields:[['dt','B 相对 A 的时刻','Time of B relative to A','s'],['dx','B 的新位置','Transformed position','ls'],['speed','当前 v/c','Current v/c'],['interval','时空间隔平方','Squared interval','ls²']],
    data:(p,t)=>{const a=boost(p,t);return [a.next,a.space,a.v,a.interval].map(show)},
    marks:p=>{
      const r=p.dx&&p.beta?p.dt!/(p.dx*p.beta):0
      return [stop('ground','地面系','Ground',0),...(r>0&&r<1?[stop('equal','同时','Simultaneous',4*r)]:[]),stop('moving','目标参考系','Target frame',4)]
    },
    frame:(p,t)=>'v/c = '+show(boost(p,t).v),
    hint:['拖 B。让它先留在横轴上，再拖到光锥里面，切换相对速度的方向。','Drag B along the horizontal axis and then into the light cone. Reverse the relative velocity.'],
    note:orderNote,feedback:orderNote,
    assume:['一维惯性系在 A 重合。用光秒量距离，秒量时间。比较各系同步钟的事件时刻，已扣除光传来的时间。','Inertial frames in one dimension coincide at A. Distances in light-seconds, times in seconds. Compare synchronized event times, not signal arrival.'],
    caption:['虚线是光线。进度切换参考系，事件位置留在地面坐标上。','Dashed light rays. Playback varies the reference frame. Event markers remain in ground coordinates.'],
    math:[tex`ct'=\gamma(ct-\beta x),\quad x'=\gamma(x-\beta ct)`,tex`c^2t'^2-x'^2=c^2t^2-x^2`],
    source:'OpenStax University Physics 3, 5.2 and 5.5 · Simultaneity and Lorentz transformation',
  }),
}
