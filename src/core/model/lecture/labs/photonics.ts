import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {coherence} from './photonics-laser.js'
import {lenses} from './photonics-lens.js'
import {recording} from './photonics-plate.js'

const eps=8.8541878188e-12,mu=1.25663706127e-6
export function gap(p:Params,t:number){
  const dt=t/8/p.frequency!,angle=t*Math.PI/4,cos=Math.cos(angle)
  const I=p.current!*(Math.abs(cos)<1e-14?0:cos),R=p.radius!/100,r=p.distance!/100
  const included=I*Math.min(1,(r/R)**2),B=r?mu*included/(2*Math.PI*r):0
  const Q=t%4===0?0:p.current!*Math.sin(angle)/(2*Math.PI*p.frequency!)
  const theta=(p.theta!+t*45)*Math.PI/180
  const power=Math.abs(Math.sin(theta))<1e-14?0:Math.sin(theta)**2
  return {dt,I,included,B,Q,theta,power,R,r}
}
export function insertSlab(p:Params,t:number){
  const x=p.cover!*t/600,A=p.area!*1e-4,d=p.gap!/1000,C0=eps*A/d,f=1+x*(p.kappa!-1),C=C0*f
  const V=p.fixed?p.voltage!/f:p.voltage!,Q=C*V,W=.5*Q*V
  const vacuum=(1-x)*C0*V,loaded=x*p.kappa!*C0*V,work=p.fixed?0:p.voltage!*(Q-C0*p.voltage!)
  return {x,A,d,C0,f,C,V,Q,W,vacuum,loaded,work,field:V/d,initial:.5*C0*p.voltage!**2}
}
export const models:Collection={
  maxwellgap:lab({
    inline:['b','through','wire','power'],
    cue:/位移电流|^偶极辐射$|安培.{0,3}麦克斯韦|电容器?(?:内|中|的|板间|两板间){1,3}(?:磁场|电流)|偶极(?:子)?天线|电偶极(?:子)?辐射|displacement current|Amp[eè]re.{0,4}Maxwell|dipole (?:radiation|antenna)/i,
    title:['位移电流与偶极天线','Displacement current and dipole radiation'],
    why:['两块板之间没有电荷穿过。绕着缝隙画一圈，沿圈的磁场会是 0 吗？','No charge crosses the gap. Must the magnetic field vanish around a loop in that gap?'],
    controls:[pick('kind','观察对象','View',[['平行圆板','Disk capacitor'],['短偶极子','Short dipole']]),
      domain(ctl('current','导线电流峰值','Peak current',0,5,1,.05,'A'),0,1e8),
      domain(ctl('radius','极板半径','Plate radius',1,20,5,.5,'cm'),1e-6,1e5),
      domain(ctl('distance','回路半径','Loop radius',0,25,2.5,.5,'cm'),0,1e5),
      domain(ctl('frequency','电流频率','Drive frequency',1,5000,1000,1,'Hz'),1e-6,1e15),
      ctl('theta','探针起角','Start angle',0,360,0,1,'°')],
    duration:8,primary:'distance',compare:p=>p.kind?{...p,theta:(p.theta!+90)%360}:{...p,distance:p.distance===p.radius?p.radius!/2:p.radius!},
    fields:[['b','环上切向磁场','Tangential field','µT',7],['through','圈内位移电流','Enclosed displacement current','A',6],
      ['wire','导线电流','Wire current','A',6],['charge','上板电荷','Upper plate charge','µC',6],
      ['power','相对平均辐射强度','Relative mean intensity','%',4]],
    data:(p,t,zh)=>{const a=gap(p,t)
      return p.kind?['—','—','—','—',100*a.power]:[gapValid(p)?1e6*a.B:gapWarning(zh),gapValid(p)?a.included:'—',a.I,1e6*a.Q,'—']},
    marks:p=>[stop('start',p.kind?'起始方位':'起点',p.kind?'Start angle':'Start',0),stop('quarter',p.kind?'转 90°':'电流为零',p.kind?'Turn 90°':'Current zero',2),
      stop('half',p.kind?'转 180°':'电流反向',p.kind?'Turn 180°':'Reversed',4),stop('end','一周','Full cycle',8)],
    frame:(p,t)=>p.kind?digits((p.theta!+45*t)%360)+'°':digits(gap(p,t).dt,5)+' s',
    hint:['拖圆环改半径。比较导线电流、整块板和圈内的位移电流。换偶极子后，绕天线拖探针。','Drag the loop. Compare wire, full plate and enclosed displacement currents. Switch to the dipole and drag the probe.'],
    note:(p,_t,zh)=>p.kind?(zh?'轴上没有远区辐射，侧向最强。极图半径按周期平均强度画。':'No axial radiation in the far zone. The polar radius shows cycle-averaged intensity, largest broadside.'):
      !gapValid(p)?gapWarning(zh):(zh?'电荷堆到板上，板间电场随之变。位移电流取决于电场变得多快。半径减半，圈内只算到四分之一。':'Charge on the plates changes the field. Its rate sets displacement current. At half the plate radius a loop encloses one quarter.'),
    assume:['真空、均匀板间场，忽略边缘。尺度超过波长 1% 停止准静态估算。天线另用短电偶极子远区方向图。','Uniform vacuum gap without fringing. Stop the quasistatic estimate above 1% of wavelength. Separate far-zone Hertzian dipole.'],
    caption:['左边是剖面，右边从上板看。偶极子图按角度扫探针。','Section and top view. Dipole probe scans angle.'],
    math:[tex`I_d=\epsilon_0\,d\Phi_E/dt=I\min(1,r^2/R^2)`,tex`2\pi rB=\mu_0I_d,\quad Q=I_0\sin(\omega t)/\omega`,tex`\langle S\rangle/S_{\max}=\sin^2\theta`],
    source:'LibreTexts, Displacement Current 27.1 · UT Austin, Electric dipole radiation',
  }),
  dielectric:lab({
    inline:['charge','volts'],
    cue:/^(?:电容器|平板电容器|parallel.plate capacitance)$|电介质|介电常数|平行板电容|插入介质|电容器?中.{0,3}介质|dielectric constant|dielectric slab|dielectric.{0,12}capacitor|capacitor.{0,14}dielectric|parallel.plate capacitor/i,
    title:['电介质与平行板电容','Dielectric slab in a parallel-plate capacitor'],
    why:['一块绝缘材料插到底。还连着电源和已经断开，电压会一样吗？','Insert an insulating slab. Will the voltage be the same with the battery connected and disconnected?'],
    controls:[pick('fixed','条件','Connection',[['接电源','Connected'],['已断开','Isolated']],1),
      domain(ctl('voltage','起始电压','Initial voltage',0,24,10,.5,'V'),-1e8,1e8),
      domain(ctl('kappa','相对介电常数','Relative permittivity',1,10,4,.1),1,1e6),
      ctl('cover','最终覆盖面积比例','Final coverage',0,100,100,1,'%'),
      domain(ctl('area','极板面积','Plate area',1,400,100,1,'cm²'),1e-6,1e9),
      domain(ctl('gap','板间距','Gap',.1,10,1,.1,'mm'),1e-7,1e6)],
    duration:6,compare:['fixed',0,1],
    fields:[['volts','板间电压','Plate voltage','V',6],['charge','自由电荷','Free charge','pC',5],['cap','电容','Capacitance','pF',5],
      ['energy','场能','Field energy','nJ',6],['battery','电源做功','Battery work','nJ',6],['work','电场对介质做功','Mechanical work by field','nJ',6]],
    data:(p,t)=>{const a=insertSlab(p,t);return [a.V,a.Q*1e12,a.C*1e12,a.W*1e9,a.work*1e9,(a.work+a.initial-a.W)*1e9]},
    marks:()=>[stop('start','未插入','Empty',0),stop('half','行程一半','Halfway',3),stop('end','推到设定位置','Set coverage',6)],
    frame:(p,t)=>digits(insertSlab(p,t).x*100,5)+'%',
    given:(p,zh)=>(p.fixed?(zh?'已断开电源':'Battery disconnected'):(zh?'仍接电源':'Battery connected'))+
      ` · ${p.voltage} V · κ = ${p.kappa} · ${p.area} cm² · ${p.gap} mm · ${zh?'最终覆盖':'Final'} ${p.cover}%`,
    forecast:{at:'end',direct:true,label:'板间电压',en:'Plate voltage',unit:'V',digits:6,
      scale:p=>{const r=Math.abs(p.voltage!)||1;return {min:-r,max:2*r,step:r/200,start:0}},
      read:(p,t)=>insertSlab(p,t).V,explain:(p,_t,zh)=>p.fixed?(zh?'断开后总自由电荷固定，电压大小与电容成反比。':'Isolated plates hold the same free charge. Increasing capacitance reduces voltage magnitude.'):
        (zh?'仍接理想电源，电压由电源固定，多出的电荷通过导线流入。':'The source holds voltage fixed and supplies the extra charge.')},
    hint:['拖材料右边缘改覆盖面积，点开关换接法。看两块区域怎样分走自由电荷。','Drag the leading edge and tap the switch. Compare how the regions share free charge.'],
    note:(p,_t,zh)=>p.fixed?(zh?'两侧等电压，总电荷固定。没有电源做功，场能减少的部分转成机械功。':'Equal voltages and fixed total charge. The loss in field energy becomes mechanical work.'):
      (zh?'电压不变，电源补充电荷。电源做的功一半增加场能，一半用于把介质拉进来。':'The source supplies charge at fixed voltage. Half its work raises field energy, half pulls the slab in.'),
    assume:['缓慢插入，线性均匀介质填满间隙。忽略漏电和边缘修正。左右两区视为并联。','Quasistatic, uniform linear slab filling the gap. Neglect leakage and edge corrections. Regions act in parallel.'],
    caption:['板间距放大。下方两段按电荷量占比画。','Gap enlarged. Two segments show charge fractions.'],
    math:[tex`C=C_0[1+(\kappa-1)x],\quad C_0=\epsilon_0 A/d`,tex`Q=CV,\quad U=CV^2/2,\quad W_s=V_s\Delta Q`],
    source:'OpenStax University Physics II 8.4 · Capacitor with a Dielectric',
  }),
  ...lenses,...coherence,...recording,
}
export const gapValid=(p:Params)=>Math.max(p.radius!,p.distance!)*p.frequency!<=299792458
export const gapWarning=(zh:boolean)=>zh?'尺度超过波长的 1%，准静态估算停用。':'Scale exceeds 1% of a wavelength. Quasistatic estimate off.'
