import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real} from './rigid-body.js'
import {fluids} from './waveflow-fluid.js'
const zero=(x:number)=>Math.abs(x)<1e-12?0:x
export function stringWave(p:Params,t:number,f=p.probe!/100){
  const L=p.length!,v=p.speed!,n=p.harmonic!,amp=p.amplitude!/1000,mu=p.line!/1000
  const k=n*Math.PI/L,w=k*v,u=n*Math.PI*f,phase=t*Math.PI*.5
  const right=amp*zero(Math.sin(u-phase)),left=amp*zero(Math.sin(u+phase))
  const y=2*amp*zero(Math.sin(u))*zero(Math.cos(phase)),velocity=-2*amp*w*zero(Math.sin(u))*zero(Math.sin(phase))
  const slope=2*amp*k*zero(Math.cos(u))*zero(Math.cos(phase)),tension=mu*v*v
  const kinetic=mu*velocity**2/2,elastic=tension*slope*slope/2,power=-tension*slope*velocity
  return {L,n,amp,k,w,f,right,left,y,velocity,slope,kinetic,elastic,power,nu:n*v/(2*L),total:L*mu*(amp*w)**2}
}
export function fronts(p:Params,t:number){
  const v=p.velocity!,c=p.sound!,f=p.frequency!,ratio=v/c,lambda=c/f
  // 用波长为长度单位。接收点在 3λ 处，源经过它时设为第 2 拍。入射声源从观测窗之前一直匀速运动。
  const cycles=v?1.5*t/ratio:2*t,x=ratio*cycles,observer=3
  const index=Math.floor(cycles),waves=Array.from({length:18},(_,i)=>({i,x:ratio*(index-i),r:i+cycles-index}))
  const angle=ratio>1?Math.asin(1/ratio):null
  const ahead=v<c?f*c/(c-v):null,behind=f*c/(c+v)
  const measured=v===0?f:t===2||v>=c?null:t<2?ahead:behind
  return {v,c,f,ratio,cycles,lambda,x,observer,waves,angle,ahead,behind,measured,time:cycles/f}
}
function dopplerNote(p:Params,t:number,zh:boolean){
  const a=fronts(p,t)
  if(!a.v)return zh?'声源不动，各波面同心，接收频率等于发射频率。':'A stationary source gives concentric fronts and the emitted frequency.'
  if(a.ratio>=1)return a.ratio===1?
    zh?'前方各波面堆在一起，不能把趋于无穷的频移公式当作声调。':'The leading fronts pile up. A divergent formula does not describe a pitch.':
    zh?'声源超过先前发出的波。波面的包络给出马赫角，前方没有稳态音调。':'The source outruns earlier waves. Their envelope sets the Mach angle. No steady tone reaches the region ahead.'
  if(t===2)return zh?'这里声源和接收点重合，理想点源没有可定义的单一瞬时频率。':'At coincidence the ideal point source has no single reception frequency.'
  return zh?'沿直线匀速接近时，前方波面间距固定，所以音调保持不变。经过以后听到较低的频率。':'A constant straight approach gives constant wavefront spacing and pitch. After passage the frequency is lower.'
}
export const models:Collection={
  standing:lab({
    title:['弦的驻波与谐波','Standing waves on a string'],
    cue:/驻波|固定弦.{0,6}谐波|弦的谐音|弦上波节|^波节$|standing waves?|harmonics (?:of|on) a string/i,
    why:['弦的波节从不离开中线。那里就一直没有能量，也没有行波经过吗？','A node never leaves the centerline. Does it contain no energy, with no traveling wave passing?'],
    controls:[positive('length','弦长','String length',1,.1,'m'),positive('speed','波速','Wave speed',20,1,'m/s'),
      positive('amplitude','每列波振幅','Single wave amplitude',1,.1,'mm'),positive('line','线密度','Line density',5,.1,'g/m'),
      domain(ctl('harmonic','谐波序号','Harmonic',1,8,2,1,'',true),1,10000,'positive integer number of half-wavelengths'),
      ctl('probe','探针沿弦位置','Position',0,100,50,.5,'%')],
    inline:['elastic','kinetic','f','right','left','y'],duration:4,compare:['harmonic',1,2],
    fields:[['y','探针位移','Displacement','mm'],['right','向右波','Right wave','mm'],['left','向左波','Left wave','mm'],
      ['elastic','弹性势能密度','Elastic density','µJ/m'],['kinetic','动能密度','Kinetic density','µJ/m'],
      ['f','频率','Frequency','Hz'],['total','全弦能量','Total energy','µJ']],
    data:(p,t)=>{const a=stringWave(p,t);return [a.y*1000,a.right*1000,a.left*1000,a.elastic*1e6,a.kinetic*1e6,a.nu,a.total*1e6].map(real)},
    marks:()=>[stop('bow','最大形变','Maximum shape',0),stop('line','回到直线','Straight',1),
      stop('flip','形变反向','Inverted',2),stop('end','1 周期','One cycle',4)],
    hint:['拖探针到波节。看两个分量怎样抵消，再看弦的斜率和弹性势能密度。','Drag the probe to a node. Compare the two traveling components, the slope and local elastic energy.'],
    frame:(p,t)=>real(t*.25/stringWave(p,t).nu)+' s',
    note:(p,t,zh)=>2*stringWave(p,t).amp*stringWave(p,t).k>.2?zh?'这组数让弦的斜率较大，小振幅近似会失准。这里只显示线性方程的解。':
      'Large slopes make the small-amplitude string approximation inaccurate. Only the linear solution is shown.':
      zh?'波节处两列行波始终抵消，弦的斜率却可以很大。当地有时存着弹性势能，穿过波节的净功率仍是 0。':
        'The two waves cancel at a node, yet the slope can be large. Elastic energy can be present even with zero net power through the node.',
    assume:['均匀理想弦、两端固定、单一谐波。小斜率线性近似，张力由线密度和波速确定。','Uniform string with fixed ends in one harmonic. Linear small-slope theory. Tension from line density and speed.'],
    caption:['竖向位移放大，播放 1 周期。高次谐波只看探针附近。','Vertical displacement enlarged. One period. High harmonics use a local view.'],
    math:[tex`y=2A\sin(n\pi x/L)\cos(2\pi ft),\quad f=nv/(2L)`,
      tex`u=\tfrac12\mu(\partial_t y)^2+\tfrac12\mu v^2(\partial_x y)^2`],
    source:'OpenStax University Physics 1, 16.4 and 16.6 · String energy and standing waves',
  }),
  doppler:lab({
    title:['多普勒效应与激波','Doppler effect and shock waves'],
    cue:/多普勒(?:效应|频移)?|马赫角|马赫锥|激波|音爆|doppler (?:shift|effect)|mach angle|shock waves?/i,
    why:['声源沿直线匀速朝你开来，越接近，听到的音调就一直越高吗？','A steady tone approaches directly at constant speed. Does its pitch keep climbing as it gets closer?'],
    controls:[positive('sound','声速','Speed of sound',340,5,'m/s',1e6),
      domain(ctl('velocity','声源速度','Source speed',0,700,85,5,'m/s'),0,1e6,'source moving along +x or stationary'),
      positive('frequency','发射频率','Emission frequency',300,10,'Hz',1e8)],
    inline:['pitch','mach','angle','spacing'],duration:4,primary:'velocity',compare:p=>({...p,velocity:p.velocity===p.sound!*.5?p.sound!*.25:p.sound!*.5}),
    fields:[['pitch','听到的频率','Received tone'],['mach','马赫数','Mach'],['spacing','前方相邻波距','Front spacing'],['angle','马赫角','Mach angle'],['time','经过时间','Elapsed','s']],
    data:(p,t,zh)=>{const a=fronts(p,t)
      return [a.measured===null?t===2?zh?'经过接收点':'At receiver':t<2?zh?'波还没到':'No arrival':zh?'不用单一频率':'No one-tone model':real(a.measured)+' Hz',
        real(a.ratio),a.v<a.c?real((a.c-a.v)/a.f)+' m':'—',a.angle?real(a.angle*180/Math.PI)+'°':'—',real(a.time)]},
    marks:p=>[stop('before','开始观察','Start',0),stop('near',p.velocity?'接近':'稍后',p.velocity?'Approach':'Later',1),
      stop('pass',p.velocity?'经过接收点':'中途',p.velocity?'Pass receiver':'Midpoint',2),stop('end',p.velocity?'远离':'结束',p.velocity?'Recede':'End',4)],
    frame:(p,t)=>real(fronts(p,t).time)+' s',
    hint:['拖声源经过接收点。试试速度恰好等于声速，再超过声速。','Drag the source through the receiver. Try sonic and supersonic speeds.'],
    note:dopplerNote,feedback:dopplerNote,
    assume:['静止均匀介质，接收点静止且在声源路径上。匀速发射，重合时点源公式失效。超声速只演波面包络。','Still uniform medium. Fixed on-axis receiver. Uniform motion and continuous emission. Point-source pitch undefined at passage. Supersonic case shows envelope geometry.'],
    caption:['每周期发出一圈，最多保留最近 18 圈。画面按波长缩放，声源大小示意。','One front per period. Up to 18 most recent fronts. Distances scaled by wavelength. Source enlarged.'],
    math:[tex`f_{\rm approach}=fc/(c-v),\quad f_{\rm recede}=fc/(c+v)\quad(v<c)`,tex`\sin\mu=c/v\quad(v>c)`],
    source:'OpenStax University Physics 1, 17.7–17.8 · Doppler effect and shock waves',
  }),
  ...fluids,
}
