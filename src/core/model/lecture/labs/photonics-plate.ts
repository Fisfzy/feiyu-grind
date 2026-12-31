import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 128 个采样点记录 1 条参考波与 3 条物光的干涉强度，振幅为 1,1/3,1/3,1/3。
// 对保留下来的原始强度取离散傅里叶和，零级、共轭级与交叉项都在。用有限几何和避免逐像素做 DFT。
const tones=[0,24,32,40]
export function exposure(j:number){
  let x=1,y=0
  for(const k of tones.slice(1)){
    const a=Math.PI*j*k/64
    x+=Math.cos(a)/3;y+=Math.sin(a)/3
  }
  return x*x+y*y
}
export function aperture(n:number,q:number){
  let x=0,y=0
  for(const a of tones)for(const b of tones){
    const v=(a-b-q)*Math.PI/128,weight=(a?1/3:1)*(b?1/3:1)
    const r=weight*(Math.abs(v)<1e-14?n:Math.sin(n*v)/Math.sin(v))/128
    x+=r*Math.cos(v*(n-1));y+=r*Math.sin(v*(n-1))
  }
  return 9*(x*x+y*y)
}
export function plate(p:Params,t:number){
  const count=Math.round(128+(p.samples!-128)*t/6)
  const n=p.core!,m=p.clad!,NA=n>m?Math.sqrt((n-m)*(n+m)):0
  const theta=p.launch!*Math.PI/180,inc=Math.sin(theta),beta=Math.asin(inc/n),grazing=n>m&&Math.abs(inc-NA)<2e-13
  const guided=n>m&&inc<NA&&!grazing,angle=Math.asin(Math.min(NA,1))*180/Math.PI
  const out=Math.acos(Math.min(1,n*Math.cos(beta)/m))
  return {count,NA,theta,beta,out,guided,grazing,angle,limit:128/count,peak:aperture(count,32)}
}
export const recording:Collection={
  hologram:lab({
    inline:['width','accept'],
    cue:/全息图|全息照相|全息术|全息摄影|全息成像|光纤(?:传输|导光|全反射|通信|数值孔径)?|数值孔径|hologram|holography|optical fib(?:re|er)|fiber optics|numerical aperture/i,
    title:['全息图与光纤导光','Hologram reconstruction and optical fibers'],
    why:['把记录了 3 个方向的全息片遮掉一半，会只剩半边物体吗？','A hologram records 3 directions. Cover half the plate. Is half the object missing?'],
    controls:[pick('kind','模型','Model',[['全息片','Hologram'],['阶跃光纤','Step-index fiber']]),
      ctl('samples','保留格数','Samples kept',1,128,64,1,'',true),
      domain(ctl('core','芯折射率','Core index',1.1,2,1.5,.005),1,10),
      domain(ctl('clad','包层折射率','Cladding index',1,2,1.48,.005),1,10),
      ctl('launch','空气中入射角','Launch angle in air',0,89.99,10,.5,'°')],
    duration:6,primary:'samples',compare:p=>p.kind?{...p,launch:p.launch===25?10:25}:{...p,samples:p.samples===128?64:128},
    fields:[['peak','中间方向相对强度','Center intensity','',6],['width','单项首零偏移','Single-tone first null','',5],
      ['accept','接收半角上限','Acceptance half-angle','°',5],['refract','芯内轴向夹角','Core ray angle','°',5],['na','数值孔径','Numerical aperture','',6]],
    data:(p,t,zh)=>{const a=plate(p,t)
      return p.kind?['—','—',p.core!>p.clad!?a.angle:(zh?'无导光条件':'No index guiding'),a.beta*180/Math.PI,a.NA]:
        [a.peak,a.count<2?'—':a.limit,'—','—','—']},
    marks:p=>[stop('start',p.kind?'入射':'全片',p.kind?'Entry':'Full plate',0),stop('half',p.kind?'半程':'遮去一部分',p.kind?'Halfway':'Part masked',3),
      stop('end',p.kind?'射线末端':'遮到设定处',p.kind?'Ray end':'Set aperture',6)],
    frame:(p,t,zh)=>p.kind?digits(t/6*100,4)+'%':plate(p,t).count+(zh?' 格':' samples'),
    hint:['横拖遮片，比较三个峰的宽度和亮度。切到光纤后，拖入射线，看第一处碰壁。','Drag the mask and compare peak width and brightness. In fiber mode drag the incident ray to test the first wall.'],
    note:(p,t,zh)=>{const a=plate(p,t)
      if(!p.kind)return zh?'各处都记录了三个方向的干涉。遮片后峰会变宽、变暗，遮得太多会分不开。':'All positions record all directions. Masking broadens and dims the peaks. A narrow patch may not resolve them.'
      if(p.core!<=p.clad!)return zh?'芯折射率不大于包层，不能靠全反射导光。':'Core index must exceed cladding index for index guiding.'
      return a.grazing?(zh?'正好在临界角，折射方向沿界面。':'At the critical angle the transmitted direction grazes the interface.'):
        a.guided?(zh?'碰壁的角度从法线量。入射越贴近轴，碰壁越斜，越容易全反射。':'Wall incidence is measured from the normal. Near-axis rays strike more obliquely.'):
          (zh?'超过接收半角，在第一次碰壁处就有光折进包层。':'Outside the acceptance cone, some light enters the cladding on the first bounce.')},
    assume:['一维离轴全息，128 点，显示正一级所在频带，整片的中峰强度为 1。光纤取空气入射、子午射线，漏光只追透射支。','1D off-axis hologram, 128 samples, positive-order band. Full center peak is 1. Separate meridional fiber ray from air. Only transmitted branch after leakage.'],
    caption:['横轴为每片周期数，保留零级与共轭级的旁瓣。光纤沿轴压缩，进度按轴向距离。','Cycles per plate. Zero and twin-order tails retained. Fiber compressed axially. Progress is axial distance.'],
    math:[tex`H_j=|1+\tfrac13\sum_{k=24,32,40} e^{2\pi i kj/128}|^2`,
      tex`I(q)=9|\tfrac1{128}\sum_{j=0}^{m-1}H_j e^{-2\pi i qj/128}|^2`,
      tex`\sin\theta_a=\min(1,\sqrt{n_1^2-n_2^2}),\quad n_1>n_2`],
    source:'Georgia State HyperPhysics · Holography · BIET, Optical fibers and dielectrics',
  }),
}
