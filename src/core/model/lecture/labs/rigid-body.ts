import {domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
export const real=(n:number)=>Number(n.toPrecision(6)).toString()
export const positive=(key:string,cn:string,en:string,v:number,step:number,unit:string,hi=1e7)=>
  domain(ctl(key,cn,en,step,Math.max(2*v,step*15),v,step,unit),1e-6,hi,'positive '+en+' in '+unit)
const bodies=[['实心球','Sphere'],['实心圆柱','Cylinder'],['薄圆环','Hoop']]
export const bodyName=(i:number,zh:boolean)=>bodies[i]![zh?0:1]!
export function rolling(p:Params,t:number){
  const G=p.gravity!,sin=Math.sin(p.angle!*Math.PI/180),r=p.radius!,length=p.length!
  return [.4,.5,1].map((ratio,i)=>{
    const mass=[p.ball!,p.disc!,p.ring!][i]!,a=G*sin/(1+ratio),end=Math.sqrt(2*length/a)
    const tau=Math.min(t,end),s=t>=end?length:a*tau*tau/2,v=a*tau,k=mass*v*v/2
    return {i,ratio,mass,end,s,v,a,k,spin:k*ratio,loss:mass*G*s*sin,omega:v/r,angle:s/r,arrived:t>=end}
  })
}
const mass=(key:string,cn:string,en:string,v:number)=>positive(key,cn,en,v,.1,'kg')
export function radiusTurn(p:Params,t:number){
  const m=p.mass!,r0=p.start!,r1=p.finish!,w0=p.omega!,base=p.base!,u=t/p.span!
  const I0=base+2*m*r0*r0,I1=base+2*m*r1*r1,L=I0*w0
  // 让角速度在两端平滑接上，角度取其精确积分。即使 L 为零也能沿原路径移动砝码。
  const f=u*u*(3-2*u),D=I1*(1-f)+I0*f
  const r=Math.sqrt((I1*r0*r0*(1-f)+I0*r1*r1*f)/D),I=I0*I1/D
  const w=w0*D/I1,angle=w0*t*(1+(I0/I1-1)*u*u*(1-u/2)),K=.5*L*w,change=.5*L*(w-w0)
  return {r,I,L,w,angle,K,change,start:I0*w0*w0/2}
}
const turnNote=(p:Params,t:number,zh:boolean)=>{
  const a=radiusTurn(p,t)
  if(a.w===0||p.finish===p.start)return zh?'初始角速度为 0 或半径不变，转动动能没有变化。':'Starting at rest or keeping the same radius leaves rotational energy unchanged.'
  return p.finish!<p.start!?(zh?'向内拉要做功，转动动能增加。没有外力矩，角动量仍然不变。':'Pulling inward requires work. Rotational energy rises while angular momentum stays constant without external torque.'):
    zh?'向外放，转动变慢，转动动能减少。角动量仍不变。':'Moving outward slows rotation and lowers rotational energy while angular momentum stays fixed.'
}
export const rigid:Collection={
  rollrace:lab({
    inline:['winner','ball','cylinder','hoop','progress'],
    title:['纯滚动比赛','Rolling race without slipping'],
    cue:/纯滚动|无滑动滚动|无滑滚动|滚动比赛|球.{0,5}圆柱.{0,5}圆环|rolling (?:race|motion|without slipping)|rolling objects/i,
    why:['薄圆环比实心球重 10 倍，从同一斜面一起松手，谁先到底？','A thin hoop weighs ten times as much as a solid sphere. Released on the same ramp, which gets down first?'],
    controls:[domain(ctl('angle','倾角','Inclination',5,65,30,1,'°'),.00001,89.99999,'a descending ramp below vertical, with sufficient static friction'),
      positive('length','坡长','Length',7,.1,'m'),positive('radius','共同半径','Radius',.25,.01,'m'),
      mass('ball','球质量','Sphere mass',1),mass('disc','圆柱质量','Cylinder mass',2),mass('ring','圆环质量','Hoop mass',10),gravity],
    duration:p=>rolling(p,0)[2]!.end,primary:'ring',compare:['ring',1,10],
    fields:[['winner','最先到达的赛道编号','First lane to finish','',0],['ball','球用时','Sphere time','s'],['cylinder','圆柱用时','Cylinder time','s'],['hoop','圆环用时','Hoop time','s'],
      ['progress','沿坡距离','Slope distances','m'],['energy','圆环平动动能','Hoop translation','J'],['rotation','圆环转动动能','Hoop rotation','J']],
    data:(p,t)=>{const a=rolling(p,t),winner=a.reduce((u,v)=>u.end<v.end?u:v);return [winner.arrived?winner.i+1:'—',...a.map(v=>v.arrived?real(v.end):'—'),a.map(v=>real(v.s)).join(' / '),real(a[2]!.k),real(a[2]!.spin)]},
    marks:p=>[stop('release','松手','Release',0),...rolling(p,0).map((v,i)=>stop('finish'+i,bodyName(i,true)+'到达',bodyName(i,false)+' arrives',v.end))],
    forecast:{direct:true,at:'finish2',label:'最先到达的赛道编号',en:'First lane to finish',unit:'',
      scale:()=>({min:1,max:3,start:2,step:1}),read:p=>rolling(p,0).reduce((a,b)=>a.end<b.end?a:b).i+1,
      explain:(_,__,zh)=>zh?'球分给自转的能量比例最小。同样下降一段，它的平动速度最大。':'The sphere spends the smallest share on rotation. At the same drop it moves fastest.'},
    given:(p,zh)=>[p.ball,p.disc,p.ring].map((m,i)=>(i+1)+' '+bodyName(i,zh)+' '+m+' kg').join(' · '),
    frame:(_,t)=>real(t)+' s',
    hint:['拖物体倒回比赛。改圆环的质量，比较路程和到达时刻。','Drag a body back along the course. Change the hoop mass and compare distances and times.'],
    note:['质量同时出现在重力和惯性里，约掉了。圆环的质量集中在外沿，同样高度下更多能量分给自转。','Mass cancels between weight and inertia. The hoop has more mass near the rim, so a larger energy share goes into rotation.'],
    assume:['实心匀质球、实心匀质圆柱、薄圆环。同时静止释放，静摩擦足以维持纯滚动，无阻力和滚动损耗。','Uniform solid sphere and cylinder, thin hoop. Released from rest with sufficient static friction for rolling without slipping. No drag or losses.'],
    caption:['斜面沿坡长展开。物体大小示意，辐条按 s/r 转动。到达终点后保留撞线瞬间。','Slope shown unfolded. Body icons enlarged. Spokes turn by s/r. Each row freezes at its crossing.'],
    math:[tex`I=\eta mr^2,\quad\eta=\tfrac25,\tfrac12,1`,tex`a=\frac{g\sin\alpha}{1+\eta},\quad s=\tfrac12 at^2`],
    source:'OpenStax University Physics 1, 11.1 · Rolling motion',
  }),
  spinwork:lab({
    inline:['energy','L','inertia','omega','delta'],
    title:['角动量守恒与收臂','Angular momentum conservation'],
    cue:/收臂.{0,8}角动量|角动量守恒|转动惯量|收臂旋转|花滑转速|angular momentum conservation|conservation of angular momentum|moment of inertia/i,
    why:['转动时把两块砝码一起收近。角动量不变，转动动能也不变吗？','Pull two spinning masses inward. Angular momentum stays constant. Does rotational energy stay constant too?'],
    controls:[mass('mass','每块质量','Each mass',1),domain(ctl('base','底座转动惯量','Hub inertia',0,5,0,.05,'kg·m²'),0,1e10,'nonnegative axial inertia'),
      positive('start','初始半径','Initial radius',1,.05,'m'),positive('finish','终点半径','Final radius',.5,.05,'m'),
      domain(ctl('omega','初始角速度','Initial angular speed',-5,5,2,.1,'rad/s'),-1e5,1e5,'signed angular speed'),positive('span','移动时间','Move time',2,.1,'s')],
    duration:p=>p.span!,primary:'finish',compare:p=>({...p,finish:p.finish===p.start?p.start!*.5>=1e-6?p.start!*.5:p.start!*2:p.start!}),
    fields:[['energy','转动动能','Rotational energy','J'],['L','角动量','Angular momentum','kg·m²/s'],['inertia','转动惯量','Inertia','kg·m²'],['omega','角速度','Angular speed','rad/s'],['delta','转动动能变化','Rotational energy change','J']],
    data:(p,t)=>{const a=radiusTurn(p,t);return [a.K,a.L,a.I,a.w,a.change].map(real)},
    marks:(_,end)=>[stop('start','初始','Initial',0),stop('mid','移动中','Moving',end/2),stop('end','停住砝码','End of slide',end)],
    frame:(_,t)=>real(t)+' s',
    hint:['沿杆拖砝码改变最终半径。看转速、角动量和转动动能。','Drag a mass along the bar to set final radius. Compare spin rate, angular momentum and rotational energy.'],
    note:turnNote,feedback:turnNote,
    assume:['两质点始终对称，底座惯量恒定，外力矩为 0。指定逆惯量按平滑三次函数过渡。只画转动动能，移动中的径向动能另计。','Symmetric point masses, constant hub inertia, zero external torque. Prescribed smooth cubic in inverse inertia. Rotational energy excludes radial motion.'],
    math:[tex`I=I_b+2mr^2,\quad L=I\omega=I_0\omega_0`,tex`K_{\rm rot}=L^2/(2I)`],
    source:'OpenStax University Physics 1, 11.3 · Conservation of angular momentum',
  }),
}
