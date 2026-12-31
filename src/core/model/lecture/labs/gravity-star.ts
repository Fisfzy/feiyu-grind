import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export const solarKm=695700,chandra=1.44
export function whiteRadius(m:number){
  if(!(m>0&&m<chandra))return null
  const ln=2*Math.log(chandra/m)/3
  return .0112*solarKm*Math.sqrt(2*Math.sinh(ln))
}

// 单位 G=c=M☉=1。P=100ρ²，ε=ρ+P。用焓 h=ln(1+200ρ) 在 P=0 处寻找表面。
export function tov(density:number,step=.004){
  const rho=density*.001,P=100*rho*rho,r0=.00001
  let r=r0,m=4*Math.PI*r0**3*(rho+P)/3,h=Math.log1p(200*rho)-2*Math.PI*r0*r0*((rho+P)/3+P)
  const slope=(R:number,M:number,H:number)=>{
    const d=Math.max(0,Math.expm1(H)/200),p=100*d*d
    return [4*Math.PI*R*R*(d+p),-(M+4*Math.PI*R**3*p)/(R*(R-2*M))] as const
  }
  while(r<30){
    const [a,b]=slope(r,m,h),half=step/2
    const [c,d]=slope(r+half,m+half*a,h+half*b)
    const [e,f]=slope(r+half,m+half*c,h+half*d)
    const [u,v]=slope(r+step,m+step*e,h+step*f)
    const dm=step*(a+2*c+2*e+u)/6,dh=step*(b+2*d+2*f+v)/6
    if(h+dh<=0){
      const s=-h/dh
      return {density,mass:m+s*dm,radius:(r+s*step)*1.47662504}
    }
    m+=dm;h+=dh;r+=step
  }
  throw new RangeError('TOV surface outside the supported density interval')
}
function solveCurve(){
  const curve=Array.from({length:120},(_,i)=>tov((i+1)/10))
  let l=2.5,r=4
  for(let i=0;i<28;i++){
    const a=(l*2+r)/3,b=(l+r*2)/3
    if(tov(a,.004).mass<tov(b,.004).mass)l=a;else r=b
  }
  return {curve,peak:tov((l+r)/2,.004)}
}
const table=new Map<number,ReturnType<typeof solveCurve>>()
export function sequence(){
  if(!table.has(0))table.set(0,solveCurve())
  return table.get(0)!
}
export function compactObject(p:Params,t:number){
  const neutron=!!p.star,f=t/6
  if(neutron){
    const density=t>=6?p.density!:.1+(p.density!-.1)*f
    const a=tov(density),limit=sequence().peak
    return {...a,neutron,limit:limit.mass,beyond:density>limit.density}
  }
  const mass=t>=6?p.mass!:.1+(p.mass!-.1)*f
  return {density:0,mass,radius:whiteRadius(mass),neutron,limit:chandra,beyond:mass>=chandra}
}
export const stars:Collection={
  compactstar:lab({
    cue:/致密星.{0,5}质量上限|白矮星|中子星(?:的?质量|半径|上限)?|钱德拉塞卡|奥本海默极限|托尔曼.{0,8}沃尔科夫|\btov (?:equation|limit)|white dwarf|neutron star|chandrasekhar limit/i,
    title:['白矮星与中子星的质量上限','White dwarf and neutron star mass limits'],
    why:['冷白矮星加质量会变大吗？如果把一颗中子星的中心压得更密，质量会一直增加吗？','Will a cold white dwarf grow as it gains mass? Does higher central density always imply a heavier neutron star?'],
    controls:[pick('star','平衡序列','Sequence',[['白矮星','White dwarf'],['中子星','Neutron star']]),
      domain(ctl('mass','白矮星质量','White dwarf mass',.1,1.5,.6,.05,'M☉'),.1,3,'illustrate support or its absence over 0.1–3 solar masses'),
      domain(ctl('density','中心静质量密度','Central rest density',.1,7,1.5,.1,'10⁻³ M☉⁻²'),.1,12,'central rest density 0.1–12 in 10⁻³ geometric units')],
    duration:6,compare:p=>p.star?{...p,density:p.density===3.2?1.5:3.2}:{...p,mass:p.mass===1.2?.6:1.2},
    fields:[['radius','平衡半径','Equilibrium radius','km',4],['mass','质量','Mass','M☉',6],['limit','模型质量上限','Model limit','M☉',6],
      ['density','当前中心密度','Central density','10⁻³ M☉⁻²',6],['branch','分支','Branch']],
    data:(p,t,zh)=>{const a=compactObject(p,t)
      return [a.radius??'—',a.mass,a.limit,a.neutron?a.density:'—',a.beyond?a.neutron?zh?'越过首峰':'Past first peak':zh?'无平衡解':'No equilibrium':zh?'首段':'First branch']},
    inline:['mass','radius','limit','density'],
    marks:p=>{
      const stopAt=p.star?sequence().peak.density:chandra,goal=p.star?p.density!:p.mass!
      return [stop('start','低端起点','Low end',0),...(goal>stopAt?[stop('limit','到达上限','Limit',6*(stopAt-.1)/(goal-.1))]:[]),stop('end','选定条件','Selected',6)]
    },
    hint:['沿横轴拖动。白矮星看质量和半径，中子星改看中心密度对应的总质量。比较峰值两侧。','Drag horizontally. Inspect radius versus mass for white dwarfs, then mass versus central density on both sides of the neutron-star peak.'],
    note:(p,t,zh)=>{
      const a=compactObject(p,t)
      if(!a.neutron)return a.beyond?(zh?'这套冷白矮星关系已没有正半径解。不能把外推到的 0 当成真实星体。':'No positive radius remains on this cold branch. Extrapolated zero is not a physical star.'):
        (zh?'电子简并支撑与引力平衡。沿这条冷星序列，质量越大，半径越小。':'Electron degeneracy balances gravity. Along this cold sequence, greater mass means a smaller radius.')
      return (zh?'这一条状态方程的首峰约 ':'The first peak for this equation of state is about ')+digits(a.limit,5)+(zh?' 个太阳质量。越过峰后质量反而回落，不能把这条示例曲线当作所有中子星的上限。':' solar masses. Mass falls beyond the peak. The limit depends on the equation of state.')
    },
    assume:['冷、球对称、无自转。白矮星用 Nauenberg 近似，取极限 1.44 M☉。中子星解 TOV，P=100ρ²，ε=ρ+P，G=c=M☉=1。只作示例。','Cold, spherical and nonrotating. Nauenberg approximation with 1.44 M☉ asymptote. Illustrative TOV sequence with P=100ρ², ε=ρ+P, G=c=M☉=1.'],
    caption:['各点是不同的平衡解。虚线段越过中子星首个质量峰。','Separate equilibria, not evolution. Dashed branch beyond the neutron-star mass peak.'],
    math:[tex`R=0.0112R_\odot\sqrt{x^{-2/3}-x^{2/3}},\ x=M/(1.44M_\odot)`,
      tex`m'=4\pi r^2\epsilon,\quad P'=-\frac{(\epsilon+P)(m+4\pi r^3P)}{r(r-2m)}`],
    source:'Nauenberg white dwarf radius · Font et al. gr-qc/0108006, Γ=2 polytrope, Fig. 1',
  }),
}
