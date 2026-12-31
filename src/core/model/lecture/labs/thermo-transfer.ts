import {domain,gravity} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
import {positive,real} from './rigid-body.js'

const stefan=5.670374419e-8
const temperature=(k:string,zh:string,en:string,v:number)=>domain(ctl(k,zh,en,0,80,v,1,'°C'),-273.15,1e5,'cannot go below absolute zero')
const eff=(key:string,zh:string,en:string,v:number)=>positive(key,zh,en,v,50,'J/(m²·K·√s)')
export function transferHeat(p:Params,t:number){
  const A=p.surface!,B=p.object!,delta=A-B,k=p.skin!,s=t*p.seconds!/4
  function touch(e:number){
    const contact=(k*A+e*B)/(k+e),Q=2*delta*k*e/(k+e)*Math.sqrt(s/Math.PI)
    return {contact,Q}
  }
  const conv=p.film!*delta*s,rad=p.emission!*stefan*((A+273.15)**4-(B+273.15)**4)*s
  return {A,B,s,metal:touch(p.metal!),wood:touch(p.wood!),conv,rad}
}
export const wien=2897771.955
export function spectral(T:number,wavelength:number){
  const h=6.62607015e-34,c=299792458,k=1.380649e-23,l=wavelength*1e-9,u=h*c/(l*k*T)
  const logB=Math.log(2*h*c*c*1e-6)-5*Math.log(l)-(u>700?u:Math.log(Math.expm1(u)))
  return {value:Math.exp(logB),logB}
}
export function spectrum(p:Params,t:number){
  const T=p.temp!,peak=wien/T,wavelength=peak*2**(t-2),B=spectral(T,wavelength).value
  return {T,peak,wavelength,B,top:spectral(T,peak).value,total:stefan*T**4}
}
export function meniscus(p:Params,t:number){
  const r=p.radius!*(2-t/4)*.001,T=p.tension!*.001,cos=p.angle===90?0:Math.cos(p.angle!*Math.PI/180)
  const dv=p.density!*p.gravity!,h=2*T*cos/(dv*r),force=2*Math.PI*r*T*cos,weight=dv*h*Math.PI*r*r
  return {r,h,force,weight,cos,T,capLength:Math.sqrt(T/dv)}
}
const riseNote=(p:Params,t:number,zh:boolean)=>{
  const a=meniscus(p,t)
  if(!a.force)return zh?'接触角 90°，表面张力没有竖直分量。管内平均液面与外面相平。':'At 90° the vertical component vanishes. Mean liquid levels agree.'
  if(a.force<0)return zh?'接触角大于 90°，沿管周的合力向下，管内平均液面反而更低。':'Beyond 90° the vertical resultant points down. The average level is depressed.'
  return zh?'管沿向上拉的力随半径变，液柱截面却随半径的平方变。半径越小，平衡高度越大。':'The upward force scales with radius. Column area scales with radius squared. Narrower tubes give a greater equilibrium rise.'
}
export const transfer:Collection={
  contactheat:lab({
    title:['导热、对流和热辐射','Conduction, convection and radiation'],
    cue:/摸.{0,6}(?:金属|木头)|导热|热传导|热对流|热辐射|传热方式|热感受率|thermal effusivity|heat conduction|conduction.{0,8}convection|thermal radiation/i,
    why:['金属和木头在同一间屋里放了一夜。金属摸着凉，就说明它起初的温度更低吗？','Metal and wood sat in the same room overnight. Does the colder feel mean the metal started colder?'],
    controls:[temperature('surface','表面或手的初温','Initial hand or surface',32),temperature('object','材料或环境温度','Object or surroundings',20),
      eff('skin','手的热感受率','Hand effusivity',1100),eff('metal','金属热感受率','Metal effusivity',11000),eff('wood','木头热感受率','Wood effusivity',500),
      domain(ctl('film','对流换热系数','Convection coefficient',0,60,10,1,'W/(m²·K)'),0,1e7,'nonnegative convection coefficient'),
      ctl('emission','发射率','Emissivity',0,1,.9,.01),positive('seconds','接触时长','Duration',2,.1,'s')],
    duration:4,primary:'object',compare:p=>({...p,object:p.object===p.surface?p.surface!>=0?p.surface!-10:p.surface!+10:p.surface!}),
    fields:[['metal','金属接触面','Metal interface','°C'],['wood','木头接触面','Wood interface','°C'],
      ['qm','触金属传热','Into metal','J/m²'],['qw','触木头传热','Into wood','J/m²'],['qc','对流传热','Convection','J/m²'],['qr','辐射净传热','Net radiation','J/m²']],
    data:(p,t)=>{const a=transferHeat(p,t);return [a.metal.contact,a.wood.contact,a.metal.Q,a.wood.Q,a.conv,a.rad].map(real)},
    inline:['metal','wood','qm','qw','qc','qr'],
    marks:()=>[stop('start','刚接触','First contact',0),stop('quarter','1/4 时长','Quarter time',1),stop('end','观察结束','End',4)],
    frame:(p,t)=>real(transferHeat(p,t).s)+' s',
    hint:['拖材料温度。试一试材料比手热时，两种材料谁传热更快。','Drag object temperature above or below the hand. Compare transfer directions and magnitudes.'],
    note:['先看两块材料的初温，再看接触面。热感受率大的材料能更快地交换热量。下面的对流和辐射是分别计算的两个环境例子。','Compare initial and interface temperatures. Larger effusivity transfers heat faster. Convection and radiation below are separate examples.'],
    assume:['导热用理想接触的两个半无限体，只适合短时，热感受率为课堂设定值。对流和辐射另取恒温表面与大环境，不与接触热量相加。辐射式的温度用 K。','Short ideal contact between two semi-infinite bodies. Effusivities are example parameters. Separate convection and net radiation cases use fixed surface and ambient temperatures. Use kelvin for radiation.'],
    caption:['各行从表面向外传热取正，都是每平方米的累计热量。','All rows show cumulative energy per m². Outward positive.'],
    math:[tex`e=\sqrt{k\rho c_p},\quad T_i=\frac{e_1T_1+e_2T_2}{e_1+e_2}`,
      tex`Q/A=2(T_1-T_i)e_1\sqrt{t/\pi}`,tex`q_c=h(T_1-T_2),\quad q_r=\epsilon\sigma(T_1^4-T_2^4)`],
    source:'Illinois ME 320 lecture 14, Two Semi-Infinite Bodies. OpenStax University Physics 2, 1.6.',
  }),
  planck:lab({
    title:['黑体辐射与普朗克曲线','Blackbody radiation and Planck spectrum'],
    cue:/黑体(?:辐射|光谱)|维恩位移|普朗克曲线|普朗克公式|普朗克辐射定律|black.?body (?:radiation|spectrum)|wien.{0,3} displacement|planck spectrum/i,
    why:['黑体温度翻倍，按波长画的谱线只会变高，最高点还在原波长吗？','Double the temperature. Does a spectrum per unit wavelength only get taller, with its peak at the same wavelength?'],
    controls:[domain(ctl('temp','热力学温度','Temperature',500,10000,3000,100,'K'),.001,1e12,'ideal blackbody above 0 K')],
    duration:4,primary:'temp',compare:p=>({...p,temp:p.temp!<=5e11?2*p.temp!:p.temp!/2}),
    fields:[['peak','峰值波长','Peak wavelength','nm'],['lambda','探针波长','Probe wavelength','nm'],['B','光谱辐亮度','Spectral radiance','W/(m²·sr·µm)'],['total','总辐射出射度','Total exitance','W/m²']],
    data:(p,t)=>{const a=spectrum(p,t);return [a.peak,a.wavelength,a.B,a.total].map(real)},
    inline:['peak','lambda','B','total'],
    marks:()=>[stop('start','短波侧','Short wavelengths',0),stop('peak','最高点','Peak',2),stop('long','长波侧','Long wavelengths',4)],
    frame:(p,t)=>real(spectrum(p,t).wavelength)+' nm',
    hint:['左右拖探针，或按温度翻倍。对比时两幅图共用横纵刻度。','Drag the probe or double temperature. The comparison shares both axes.'],
    note:['温度翻倍，按波长计的峰值移到原来一半的波长。把所有波长和出射方向都算上，单位面积的总功率变为 16 倍。','Twice the temperature halves peak wavelength. Power per area integrated over all wavelengths and outward directions increases sixteenfold.'],
    assume:['理想黑体，热平衡。按单位波长的辐亮度作图，频率谱的峰不能直接换算。计算时波长换成米，纵轴每微米。','Ideal blackbody at equilibrium. Spectrum per wavelength. A frequency peak cannot simply be converted. Wavelength in meters internally. Vertical scale per micrometer.'],
    caption:['进度扫描峰值波长的 1/4 至 4 倍，实线按实际辐亮度作图。','Scans one quarter to four times peak wavelength. Curve uses physical radiance.'],
    math:[tex`B_\lambda=\frac{2hc^2}{\lambda^5(e^{hc/(\lambda k_BT)}-1)}`,tex`\lambda_{\max}T\simeq2.898\times10^{-3}\ \mathrm{m\,K},\quad M=\sigma T^4`],
    source:'OpenStax University Physics 3, 6.1 · Blackbody radiation. NIST CODATA 2022.',
  }),
  capillary:lab({
    title:['表面张力与毛细现象','Surface tension and capillary rise'],
    cue:/表面张力|毛细现象|毛细作用|毛细上升|毛细管液面|capillary (?:action|rise|depression)|surface tension/i,
    why:['换成更细的管，沿管口一圈的拉力变小了，水反倒能升得更高吗？','In a thinner tube the total pull around the rim is smaller. Can the liquid still rise higher?'],
    controls:[positive('radius','目标管半径','Final radius',.5,.05,'mm'),positive('tension','表面张力系数','Surface tension',72,1,'mN/m'),
      ctl('angle','液体一侧的接触角','Contact angle in liquid',0,180,0,1,'°'),positive('density','密度差','Density difference',1000,50,'kg/m³'),gravity],
    duration:4,compare:['angle',120,0],inline:['rise','force','radius'],
    fields:[['rise','平均升高','Mean rise','mm'],['force','竖直合力','Vertical surface force','mN'],['radius','管半径','Tube radius','mm'],['weight','相对外液面的柱重','Signed excess weight','mN']],
    data:(p,t)=>{const a=meniscus(p,t);return [a.h,a.force,a.r,a.weight].map(v=>real(1000*v))},
    marks:()=>[stop('start','2 倍半径','Double radius',0),stop('mid','1.5 倍半径','1.5 times radius',2),stop('end','目标半径','Target radius',4)],
    frame:(p,t)=>'r = '+real(1000*meniscus(p,t).r)+' mm',
    hint:['拖管边改变半径，或点接触角。试试刚好 90° 和大于 90°。','Drag the wall to change radius. Try a contact angle of 90° or more.'],
    note:riseNote,feedback:riseNote,
    assume:['竖直圆管，大液池，两侧气压相同，平衡、无接触角滞后。高度按等体积平均液面，忽略容器高度限制。','Vertical round tube in a large bath. Equal gas pressure, static equilibrium, no hysteresis or finite-height cutoff. Height is the volume-equivalent mean.'],
    caption:['每一步换一支管看平衡。弯月面曲率示意，横纵比例不同，虚线是外液面。','Each step compares equilibrium in a different tube. Schematic meniscus. Separate scales. Dashed bath level.'],
    math:[tex`2\pi r\sigma\cos\theta=\rho g\pi r^2h,\quad h=2\sigma\cos\theta/(\rho gr)`],
    source:'OpenStax College Physics for AP Courses, 11.8 · Capillary action',
  }),
}
