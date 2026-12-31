import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 横向端载与轴向铰支是两次不同的实验。翻转截面时交换 b、h，面积不变。
export function bending(p:Params,t:number){
  const b=(p.flip?p.height:p.width)!/1000,h=(p.flip?p.width:p.height)!/1000,L=p.length!,E=p.young!*1e9
  const I=b*h**3/12,area=b*h,force=p.force!*Math.min(1,t/6),axial=!!p.axial
  const critical=Math.PI**2*E*I/L**2
  const slope=force*L*L/(2*E*I)
  const stress=axial?-force/area:force*L*h/(2*I)
  const strain=stress/E,shortening=force*L/(area*E)
  const deflect=(x:number)=>force*x*x*(3*L-x)/(6*E*I)
  // 高跨比、斜率和应变允许等于上限，屈曲临界力从等号起停用。
  const margin=8*Number.EPSILON
  const issue=h/L>.1*(1+margin)?'deep':axial&&force>=critical*(1-margin)?'critical':
    !axial&&slope>.1*(1+margin)?'slope':Math.abs(strain)>.01*(1+margin)?'strain':''
  return {b,h,L,E,I,area,force,axial,critical,slope,stress,strain,shortening,deflect,issue}
}
export function beamMessage(issue:string,zh:boolean){
  switch(issue){
    case 'deep':return zh?'高跨比超过 0.1，细长梁假设不合适。':'Depth/span exceeds 0.1. Slender beam assumption not used.'
    case 'critical':return zh?'达到屈曲临界力，直杆压缩公式不再预测形状。':'Critical load reached. Straight compression cannot predict shape.'
    case 'slope':return zh?'端部斜率超过 0.1，小挠度近似停用。':'Tip slope above 0.1. Small-deflection model stopped.'
    case 'strain':return zh?'应变超过 1%，停止线性近似。':'Strain over 1%. Linear approximation stopped.'
    default:return ''
  }
}
const mm=(key:string,label:string,en:string,v:number)=>domain(ctl(key,label,en,1,80,v,1,'mm'),.001,1e4)
export const deformation:Collection={
  beam:lab({
    inline:['shift','moment','load','stress','strain','limit'],
    cue:/应力应变|应力.{1,3}应变|杨氏模量|梁的?弯曲|弯曲刚度|^buckling$|悬臂梁|截面二次矩|欧拉屈曲|压杆稳定|屈曲|stress[-– ]strain|Young.?s modulus|bending stiffness|cantilever beam|beam bending|Euler buckling/i,
    title:['悬臂梁弯曲、应力应变与屈曲','Cantilever beam bending and Euler buckling'],
    why:['用同一根矩形条，竖起来面积没变。端部下垂会一样多吗？','Turn a rectangular strip on edge. The area stays the same. Will the tip sag as far?'],
    controls:[pick('flip','截面方向','Orientation',[['原放法','Original'],['转 90°','Turn 90°']]),
      pick('axial','加载方式','Loading',[['悬臂端载','Cantilever'],['两端铰支压杆','Pinned column']]),
      mm('width','原宽','Initial width',40),mm('height','原高','Initial depth',10),
      domain(ctl('length','长度','Length',.2,4,1,.05,'m'),.001,1e5),domain(ctl('young','杨氏模量','Young modulus',1,300,200,1,'GPa'),1e-5,1e4),
      domain(ctl('force','最终载荷','Final load',0,100,10,1,'N'),0,1e12)],
    compare:['flip',1,0],duration:6,
    fields:[['shift','挠度或缩短量','Deflection or shortening','mm',7],['moment','截面二次矩','Area moment','mm⁴',5],
      ['stress','表面正应力','Surface normal stress','MPa',7],['strain','应变','Strain','',9],
      ['limit','本方向临界力','Critical load in plane','N',5],['load','当前载荷','Current load','N',5]],
    data:(p,t,zh)=>{const a=bending(p,t),msg=beamMessage(a.issue,zh)
      return [msg||1000*(a.axial?a.shortening:a.deflect(a.L)),a.I*1e12,msg?'—':a.stress/1e6,msg?'—':a.strain,
        a.axial&&a.issue!=='deep'?a.critical:'—',a.force]},
    marks:p=>{const a=bending(p,6),r=a.critical/p.force!
      return [stop('start','无载荷','Unloaded',0),stop('half','加载一半','Half load',3),
        ...(a.axial&&a.issue!=='deep'&&r<.999999&&r>1e-7&&Math.abs(r-.5)>1e-7?[stop('critical','屈曲临界点','Buckling onset',6*r)]:[]),
        stop('end','给定载荷','Full load',6)].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>digits(bending(p,t).force,6)+' N',
    hint:['点截面转 90°。拖载荷箭头。换两端铰支后，竖向压缩和屈曲临界力另算。','Tap to rotate the section and drag the load arrow. Switch to pin supports to test axial compression and buckling.'],
    note:(p,t,zh)=>{const a=bending(p,t)
      return beamMessage(a.issue,zh)||(a.axial?(zh?'两端铰支，限定在图示平面内屈曲。截面面积决定轴向刚度，截面二次矩决定临界力。':'Pinned ends and in-plane buckling. Area controls axial stiffness. The area moment sets the critical load.'):
        (zh?'截面二次矩里高度取 3 次方。横放转为竖放，宽和高互换。':'The section depth enters cubed. Turning the beam interchanges width and depth.'))},
    assume:['均匀线弹性细长矩形梁。端载取固定端上表面拉应力。高跨比和斜率 0.1、应变 1% 是演示截断值。忽略屈服和侧向失稳。','Slender elastic rectangle. Fixed-end top tensile stress in bending. Display cutoffs are 0.1 depth/span and slope, 1% strain. Ignore yielding and lateral instability.'],
    caption:['挠曲、截面与载荷箭头分开缩放。屈曲只示意形状。','Deflection, section and load shown on separate scales. Buckling mode shape only.'],
    math:[tex`I=bh^3/12,\quad \sigma=E\varepsilon`,tex`w(x)=Fx^2(3L-x)/(6EI)`,tex`\sigma_b=FLh/(2I)`,
      tex`P_{\rm cr}=\pi^2 EI/L^2,\quad \Delta L=FL/(Ebh)`],
    source:'Purdue ME323 deflection tables · MIT 2.082 buckling · MIT 2.080 Lecture 4',
  }),
}
