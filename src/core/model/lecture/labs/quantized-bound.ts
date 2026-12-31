import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 微扰选可解的劲度变化。变分值和真值之差直接写成平方，避免在极小点相消。
export function variational(p:Params,t:number){
  const e=p.shift!,a=Math.sqrt(1+e),b=.5+(p.precision!-.5)*t/6
  const curve=(u:number)=>(u+(1+e)/u)/4,exact=a/2,first=.5+e/4,second=first-e*e/16
  return {a,b,e,curve,exact,first,second,trial:curve(b),gap:(b-a)**2/(4*b)}
}
export function hardSphere(p:Params,t:number){
  const R=p.radius!,k=p.offset!/R,f=t/6
  if(Math.abs(k)>1)return {hit:false,X:(6*f-3)*R,Y:p.offset!,dx:1,dy:0,contact:0,theta:0}
  const c=Math.sqrt((1-k)*(1+k)),dx=2*k*k-1,dy=2*k*c,contact=-R*c
  const s=R*(6*f-3)+R*c
  return {hit:true,contact,X:contact+(s<0?s:dx*s),Y:p.offset!+dy*Math.max(0,s),dx,dy,theta:2*Math.acos(Math.abs(k))}
}
const number=(key:string,z:string,en:string,min:number,max:number,v:number,low:number,high:number,unit='')=>
  domain(ctl(key,z,en,min,max,v,.02,unit),low,high)
export const approximation:Collection={
  variation:lab({
    cue:/量子(?:力学)?.{0,5}变分法|变分(?:法|原理).{0,5}(?:基态|能量|量子)|基态能量|定态微扰|微扰(?:理论|法)|散射截面|硬球散射|variational (?:energy|ground state|quantum)|ground.state energy|perturbation theory|hard.sphere scattering|scattering cross.section/i,
    title:['基态能量的变分法、微扰与散射截面','Variational ground-state energy, perturbation theory and scattering cross section'],
    why:['试出来的能量越小越好。它能低过真实基态吗？换成截断的微扰结果呢？','Smaller trial energy is better. Can it drop below the exact ground state? What about a truncated series?'],
    controls:[pick('kind','题型','Case',[['基态上界','Energy bound'],['经典硬球','Hard sphere']]),
      number('shift','相对劲度改变量','Stiffness change',-.96,3,.44,-.99999999,1e6),
      number('precision','最终高斯参数','Final Gaussian β',.1,4,2,.0001,1e6),
      number('radius','硬球半径','Sphere radius',.1,4,1,1e-6,1e6,'m'),number('offset','有符号碰撞参数','Signed impact parameter',-2,2,.5,-1e7,1e7,'m')],
    compare:p=>p.kind?{...p,offset:p.offset===0?p.radius!/2:0}:{...p,precision:p.precision===1?2:1},primary:'precision',duration:6,
    inline:['trial','exact','first','second','angle'],
    fields:[['trial','试探态能量','Trial energy','ℏω₀',6],['exact','真实基态','Exact ground','ℏω₀',6],['first','一阶结果','First order','ℏω₀',6],
      ['second','二阶结果','Second order','ℏω₀',6],['angle','散射角','Deflection','°',6],['total','总截面','Cross section','m²',5],
      ['diff','微分截面','Differential cross section','m²/sr',5]],
    data:(p,t,zh)=>{const a=variational(p,t),q=hardSphere(p,t)
      return p.kind?['—','—','—','—',q.hit?q.theta*180/Math.PI:(zh?'未碰到':'Miss'),Math.PI*p.radius!**2,p.radius!**2/4]:
        [a.trial,a.exact,a.first,a.second,'—','—','—']},
    marks:p=>{const a=variational(p,0),q=hardSphere(p,0),f=(a.a-.5)/(p.precision!-.5)
      return [stop('start','起点','Start',0),...(p.kind?q.hit?[stop('hit','接触','Contact',3+q.contact/p.radius!)]:[]:
        f>0&&f<1?[stop('min','试探最小','Minimum',6*f)]:[]),stop('end','终点','End',6)]},
    frame:(p,t)=>p.kind?digits(t/6*100,4)+'%':'β = '+digits(variational(p,t).b,5),
    hint:['拖 β 看试探曲线最低处。换到硬球后拖入射线，比较正撞与擦边。','Drag β to locate the minimum. In hard-sphere mode drag the incoming ray from head-on to grazing.'],
    note:(p,_t,zh)=>p.kind?(zh?'总截面把所有能打中的入射位置算在一起。移动单条入射线只改变这一条的去向。':'The cross section counts all impact positions that hit. Moving a single incoming ray only changes its path.'):
      Math.abs(p.shift!)>1?(zh?'改变量绝对值大于 1，超出这里的微扰级数收敛半径。截断值只供检查。':'Outside the series radius of convergence. Truncations shown for diagnosis only.'):
        (zh?'任意归一化试探态给出基态上界。泰勒展开截到二阶没有上界保证。':'A normalized trial state bounds the ground energy from above. A second-order series has no such guarantee.'),
    assume:['取 ℏ、质量、原角频率为 1。势能 (1+ε)x²/2，试探态正比于 exp(−βx²/2)。散射另取固定刚性光滑球的三维经典弹性反射。','Set ℏ, mass and original frequency to 1. Quadratic stiffness 1+ε. Gaussian trial exp(−βx²/2). Separate 3D elastic classical scattering from a fixed smooth sphere.'],
    caption:['纵轴为能量。硬球图是入射平面，时钟按直线路程。','Vertical energy. Sphere shows incidence plane, timed by path length.'],
    math:[tex`E_\beta=\tfrac14[\beta+(1+\epsilon)/\beta]\ge\tfrac12\sqrt{1+\epsilon}`,
      tex`E^{(2)}=1/2+\epsilon/4-\epsilon^2/16`,tex`|b|=R\cos(\theta/2),\quad d\sigma/d\Omega=R^2/4`],
    source:'MIT 8.06 quantum physics, variational principle · D. Belitz, University of Oregon, Theoretical Mechanics 6.5, hard sphere scattering',
  }),
}
