import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'

// P04. 两个电荷固定在 ±a。球心可移，探针独立，不把一点的场强乘上整个球面积。
const length=(key:string,zh:string,en:string,value:number,positive=false)=>domain(
  ctl(key,zh,en,positive?.1:-3,3,value,.1,'m'),positive?1e-6:-1e6,1e6,positive?'nonzero positive length in m':'coordinate in m')
const charge=(key:string,zh:string)=>domain(ctl(key,zh,'Charge '+key,-5,5,1,.1,'nC'),-1e9,1e9,'finite ideal charge in nC')
const sig=(x:number)=>Number(x.toPrecision(5)).toString()
export function gauss(p:Params,t:number,x=p.x!,y=p.y!){
  const k=p.coulomb!,a=p.half!,c=p.center!,radius=p.radius!*(.2+.2*t)
  let Ex=0,Ey=0,V=0,probe=true,boundary=false,Q=0,count=0
  for(const s of [-1,1]){
    const q=s<0?p.q1!:p.q2!
    if(!q)continue
    const u=x-s*a,r=Math.hypot(u,y),d=Math.abs(s*a-c),v=k*q/r
    if(r<1e-14*Math.max(a,Math.abs(x),Math.abs(y)))probe=false
    else{Ex+=v*u/(r*r);Ey+=v*y/(r*r);V+=v}
    if(Math.abs(d-radius)<=1e-13*Math.max(d,radius))boundary=true
    else if(d<radius){Q+=q;count++}
  }
  return {radius,probe,boundary,Q,count,Ex,Ey,E:Math.hypot(Ex,Ey),V,flux:4*Math.PI*k*Q}
}
const gaussNote=(p:Params,t:number,zh:boolean)=>{
  const a=gauss(p,t)
  if(!a.probe)return zh?'探针压在点电荷上，理想点电荷在这里没有有限的场强或电势。':'The probe is on a point charge. Neither field nor potential is finite here.'
  if(a.boundary)return zh?'点电荷正好落在高斯面上，不能当作球内或球外。把半径稍微调开。':'A point charge lies on the surface. Choose a radius away from this singularity.'
  if(a.E===0&&a.V!==0)return zh?'两个场方向相反，大小相等。电势直接相加，留下非零的和。':'The two fields cancel as vectors. The potentials add to a nonzero value.'
  if(a.V===0&&a.E!==0)return zh?'电势正负抵消，两项场强合起来却还有方向。':'The potentials cancel. Their field vectors still have a nonzero sum.'
  return zh?'探针读一个点。穿出整个球面的净通量只看包住的净电荷。':'The probe samples one point. Net outward flux depends only on the net charge inside.'
}
export const electrostatic:Collection={
  gaussball:lab({
    inline:['field','potential','inside','flux'],
    title:['电场叠加、电势与高斯面','Electric potential and Gaussian surfaces'],
    cue:/电场(?:的)?叠加|电势(?!能|差|计)|高斯面|高斯定律|[两二多2]个?(?:相同|异号|同号)?点电荷|电通量|electric potential(?! energy| difference)|gauss(?:'s|’s|’|')? law|gaussian surface|electric flux|two point charges/i,
    why:['把探针放在两个相同正电荷正中。电场抵消了，电势也会是 0 吗？','At the midpoint of equal positive charges the fields cancel. Does the potential vanish too?'],
    controls:[charge('q1','左电荷'),charge('q2','右电荷'),length('half','半间距','Half separation',1,true),
      length('x','探针 x','Probe x',0),length('y','探针 y','Probe y',0),length('center','球心 x','Sphere center x',0),length('radius','最终半径','Final radius',2,true),
      domain(ctl('coulomb','库仑常量','Coulomb constant',8,10,9,.01,'GN·m²/C²'),1e-6,100,'positive interaction constant')],
    duration:4,primary:'q2',compare:p=>({...p,q2:p.q2?-p.q2:1}),
    fields:[['field','探针场强','Probe field','N/C'],['potential','电势','Potential','V'],['radius','半径','Radius','m'],
      ['inside','球内净电荷','Enclosed charge','nC'],['flux','向外电通量','Outward flux','N·m²/C'],['ex','水平场强','Horizontal E','N/C'],['ey','竖直场强','Vertical E','N/C']],
    data:(p,t,zh)=>{const a=gauss(p,t),bad=zh?'未定义':'Undefined'
      return [a.probe?sig(a.E):bad,a.probe?sig(a.V):bad,sig(a.radius),a.boundary?bad:sig(a.Q),a.boundary?bad:sig(a.flux),a.probe?sig(a.Ex):bad,a.probe?sig(a.Ey):bad]},
    marks:p=>{
      const r=p.radius!
      const hit=[...new Set([-1,1].filter(s=>s<0?p.q1:p.q2).map(s=>Math.abs(s*p.half!-p.center!)).filter(d=>d>r*.2&&d<r))].sort((a,b)=>a-b)
      return [stop('start','小球面','Small sphere',0),...hit.map((d,i)=>stop('edge'+i,'穿过电荷 '+(i+1),'Crossing '+(i+1),Math.min(4,Math.max(0,5*d/r-1)))),stop('end','大球面','Large sphere',4)]
    },
    frame:(p,t)=>'R = '+sig(gauss(p,t).radius)+' m',
    hint:['拖空心探针，点右电荷换符号。拖时间看球面越过电荷。','Drag the hollow probe. Tap the right charge to flip its sign. Scrub the sphere past the charges.'],
    note:gaussNote,feedback:gaussNote,
    assume:['真空中的静止点电荷，默认 k 近似取 9 GN·m²/C²，电势零点在无穷远。球心在 x 轴上，探针不带电。','Static point charges in vacuum. Default k ≈ 9 GN·m²/C². Potential zero at infinity. Center on the x-axis. Passive probe.'],
    caption:['虚线是球面截线，半径由 1/5 增至全长。小箭头只标电场方向。','Dashed section of a sphere expanding from 1/5 to full radius. Arrows show field directions only.'],
    math:[tex`\vec E=\sum_i kq_i\vec r_i/r_i^3,\quad V=\sum_i kq_i/r_i`,tex`\Phi_E=\oint \vec E\cdot d\vec S=4\pi kQ_{\rm in}`],
    source:'OpenStax University Physics 2, 5.4, 6.2 and 7.3 · Fields, flux and potential',
  }),
}
