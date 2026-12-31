import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 单球面，平行光由空气进入玻璃，h 是入射高度除以曲率半径。轴上用连续极限。
export function surfaceRay(R:number,n:number,h:number){
  const a=Math.sqrt(1-h*h),b=Math.sqrt(n*n-h*h)
  const hit=R*h*h/(1+a),focus=R*(1+(a+b)/(n*n-1))
  return {hit,focus,tip:R*h,paraxial:R*n/(n-1)}
}
export function objective(p:Params,t:number){
  const h=p.height!*t/600,R=p.radius!,red=surfaceRay(R,p.red!,h),blue=surfaceRay(R,p.blue!,h)
  // M = L2 T(d) L1。入射高度归一，第二片处高度 A，出射斜率 C。
  const f=p.first!,g=p.second!,d=p.spacing!*t/6,invalid=!f||!g,A=invalid?0:1-d/f,C=invalid?0:(d-f-g)/(f*g)
  const parallel=!invalid&&Math.abs(d-f-g)<=8*Number.EPSILON*(d+Math.abs(f)+Math.abs(g))
  return {h,R,red,blue,A,C,d,parallel,invalid,back:parallel||invalid?null:-A/C,effective:parallel||invalid?null:-1/C}
}
const focal=(k:string,z:string,en:string,v:number)=>domain(ctl(k,z,en,-30,30,v,1,'cm'),-1e6,1e6,'signed nonzero focal length in cm')
export const lenses:Collection={
  aberration:lab({
    inline:['redfocus','bluefocus','paraxial','focal','back'],
    cue:/^像差$|^(?:讲讲|什么是)?色差(?:怎么回事|是什么)?[?？]?$|球面像差|球差|色差.{0,4}(?:焦点|透镜|折射)|(?:镜头|光学|透镜|球差).{0,5}色差|透镜组|组合透镜|等效焦距|spherical aberration|chromatic aberration|two thin lenses|compound lens|lens combination/i,
    title:['球差、色差与透镜组','Spherical aberration, chromatic aberration and two thin lenses'],
    why:['平行光从空气射进弯曲的玻璃表面。挪到边缘，和靠近轴的光还在同一点交会吗？','Parallel rays enter curved glass. Will an edge ray and a near-axis ray meet the axis at the same point?'],
    controls:[pick('kind','模型','Model',[['单球面','One surface'],['两薄透镜','Thin pair']]),
      domain(ctl('radius','曲率半径','Radius',1,30,10,.5,'cm'),1e-6,1e6),
      ctl('height','最高入射高度','Maximum height',0,100,80,1,'% R'),
      domain(ctl('red','红光折射率','Red index',1.1,2.5,1.5,.01),1.000001,10),
      domain(ctl('blue','蓝光折射率','Blue index',1.1,2.5,1.52,.01),1.000001,10),
      focal('first','第一片焦距','First focal length',10),focal('second','第二片焦距','Second focal length',10),
      domain(ctl('spacing','最终间距','Final separation',0,35,20,.5,'cm'),0,1e6)],
    constraints:(p,zh)=>!p.kind?[]:['first','second'].flatMap((k,i)=>p[k]===0?[zh?'第 '+(i+1)+' 片的焦距不能为 0。':k+' focal length must be nonzero.']:[]),
    duration:6,primary:'height',compare:p=>p.kind?{...p,spacing:p.spacing===0?20:0}:{...p,height:p.height===20?80:20},
    fields:[['redfocus','红光交轴处','Red crossing','cm',5],['paraxial','红光近轴焦点','Paraxial red focus','cm',5],
      ['bluefocus','蓝光交轴处','Blue crossing','cm',5],['difference','红蓝焦点差','Red minus blue','cm',5],
      ['focal','组合有效焦距','Effective focal length','cm',5],['back','第二片后焦距','Back focal distance','cm',5]],
    data:(p,t,zh)=>{const a=objective(p,t),msg=a.invalid?(zh?'焦距不能为 0':'Zero focal length invalid'):zh?'出射平行':'Parallel output'
      return p.kind?['—','—','—','—',a.effective??msg,a.back??msg]:
        [a.red.focus,a.red.paraxial,a.blue.focus,a.red.focus-a.blue.focus,'—','—']},
    marks:p=>{const r=(p.first!+p.second!)/p.spacing!
      return [stop('start',p.kind?'接触':'近轴',p.kind?'Touching':'Near axis',0),stop('half','中途','Halfway',3),
        ...(p.kind&&r>0&&r<1&&Math.abs(r-.5)>1e-6?[stop('parallel','无焦','Afocal',6*r)]:[]),
        stop('end',p.kind?'最终间距':'边缘光线',p.kind?'Final spacing':'Edge ray',6)].sort((a,b)=>a.t-b.t)},
    frame:(p,t)=>p.kind?digits(objective(p,t).d,5)+' cm':digits(objective(p,t).h*100,4)+'% R',
    hint:['拖入射点，看交点怎样离开近轴焦点。切到两薄透镜，横拖第二片找出射平行的位置。','Drag ray height to move the crossing. In the thin pair, drag lens 2 to find parallel output.'],
    note:(p,t,zh)=>p.kind&&objective(p,t).invalid?(zh?'焦距不能为 0。':'Focal lengths cannot be zero.'):p.kind?(objective(p,t).parallel?(zh?'两片间距等于焦距之和，平行光出射仍平行。':'The gap equals the sum of focal lengths. Parallel rays leave parallel.'):
      (zh?'后焦距从第二片算，有效焦距从后主面算。负后焦距用反向虚线找。':'Back focus starts at lens 2. Effective focal length starts at the rear principal plane. Trace backward for a negative back focus.')):
      (zh?'单球面按折射定律逐条算。只改高度看球差，只改折射率看色差。':'For one surface, use Snell’s law on each ray. Vary height for spherical aberration and index for color.'),
    assume:['空气射入单个球面，h 是高度除以 R。另一种为近轴、空气中两片薄透镜，焦距有符号。','One air-to-glass surface. h is height divided by R. Separate paraxial model for two thin lenses in air with signed f.'],
    caption:['球面从顶点量距离。透镜图横纵比例不同，远焦点给数值。','Surface distances from vertex. Pair has separate axis scales. Distant foci given numerically.'],
    math:[tex`s/R=1+1/(\sqrt{n^2-h^2}-\sqrt{1-h^2})`,
      tex`1/f=1/f_1+1/f_2-d/(f_1 f_2)`,tex`b=(1-d/f_1)f`],
    source:'Tatum, Geometric Optics 4 · MIT 2.71, Assignment 1, two lenses',
  }),
}
