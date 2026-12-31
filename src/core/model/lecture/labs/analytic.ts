import { cosRad,sinRad } from '../physics/angles.js'
import {domain} from '../physics/controls.js'
import {surfaces} from './analytic-surfaces.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

export function deformation(p:Params,t:number){
  const x=p.x!,y=p.y!,linear=!!p.stretch,h=10**-t
  const map=(u:number,v:number)=>linear?[u,2*v] as const:[u*u-v*v,2*u*v] as const
  const horizontal=linear?[1,0] as const:[2*x+h,2*y] as const
  const vertical=linear?[2,0] as const:[2*x,2*y+h] as const
  const [a,b]=map(x,y)
  return {x,y,h,a,b,map,horizontal,vertical,difference:linear?1:Math.SQRT2*h,regular:!linear&&!!(x||y)}
}

// 以圆心到极点的实轴有向距离 d 作分解。圆内提出旋转项，避免主辐角在负轴跳变。
export function contour(p:Params,t:number){
  const r=p.radius!,c=p.center!,sign=p.cw?-1:1,w=sign*2*Math.PI*t/6
  const u=t===6?1:cosRad(w),v=t===6?0:sinRad(w)
  const terms=[-1,1].map((x,i)=>{
    const d=c-x,weight=i?p.charge!:1,gap=Math.abs(d)-r
    const hits=weight!==0&&Math.abs(gap)<=4*Number.EPSILON*Math.max(1,r,Math.abs(d))
    const inside=gap<0&&!hits
    const turn=hits||!weight?0:inside?w+Math.atan2(-d*v,r+d*u):Math.atan2(Math.sign(d)*r*v,Math.abs(d)+Math.sign(d)*r*u)
    return {x,hits,inside,weight,turn:turn/(2*Math.PI)}
  })
  const invalid=terms.some(k=>k.hits),turns=terms.reduce((s,k)=>s+k.turn*k.weight,0)
  return {u:c+r*u,v:r*v,terms,invalid,turns}
}
export function harmonicPair(p:Params,t:number){
  const n=1+Math.floor((p.last!-1)*t/6+1e-10),m=p.fixed!,a=p.a!,b=p.b!
  const coefficient=n===1?a:n===2?b:0
  const basis=(k:number,x:number)=>Math.SQRT2*sinRad(k*Math.PI*x)
  const f=(x:number)=>a*basis(1,x)+b*basis(2,x)
  const proj=(x:number)=>coefficient*basis(n,x)
  return {n,m,coefficient,basis,f,proj,inner:m===n?1:0,distance:m===n?0:Math.SQRT2,residual:Math.hypot(n===1?0:a,n===2?0:b)}
}
const part=(v:readonly number[])=>'('+v.map(x=>fmt(x,6)).join(', ')+')'
export const models:Collection={
  conformal:lab({
    cue:/全纯函数|复可导|复微分|解析函数|共形映射|保角映射|柯西.{0,2}黎曼方程|conformal map|complex differenti|holomorphic|analytic function|cauchy.riemann/i,
    title:['复可导与共形映射','Complex differentiability and conformal maps'],
    why:['从右边靠近和从上面靠近，算出的复差商会相同吗？','Approach from the right and from above. Do the complex difference quotients agree in the limit?'],
    controls:[pick('stretch','变换','Map',[['平方','Square'],['纵向两倍','Double y']]),
      ...['x','y'].map((key,i)=>domain(ctl(key,'探针坐标 '+key,'Probe '+key,-2,2,i?.5:1,.05),-100,100))],
    duration:5,compare:['stretch',1,0],
    fields:[['gap','差商的距离','Quotient gap','',7],['right','沿实轴','Along real'],['above','沿虚轴','Along imaginary'],['size','步长','Increment','',6]],
    data:(p,t)=>{const a=deformation(p,t);return[a.difference,part(a.horizontal),part(a.vertical),a.h]},
    marks:()=>[stop('start','步长 1','Step 1',0),stop('small','步长 0.01','Step 0.01',2),stop('end','步长 0.00001','Step 0.00001',5)],
    frame:(_p,t)=>'h = '+fmt(10**-t,7),
    hint:['拖左图的点，比较两个方向。再试 z = 0，留意小网格在右图怎样变化。','Drag the left point. Compare directions and try z = 0. Inspect the local grid on the right.'],
    note:(p,t,zh)=>p.stretch?(zh?'纵向拉伸两倍。沿实轴的差商是 1，沿虚轴是 2，极限不同。':'Vertical stretch gives quotients 1 horizontally and 2 vertically. They disagree.'):
      deformation(p,t).regular?(zh?'平方的差商等于 2z 加上复增量，任何方向都趋于 2z，非零处保角。':'The square gives 2z plus the complex increment in every direction. It preserves angles off zero.'):
        (zh?'原点处导数存在但为 0。平方把从这里出发的射线夹角加倍。':'The derivative exists at zero but vanishes. Squaring doubles angles of rays from zero.'),
    assume:['左图与右图各自等比例，窗口随探针变化。两条路径可以推翻可导，确认可导还要用任意复增量。','Equal axes within each local view. Two directions can disprove differentiability. A proof needs arbitrary complex increments.'],
    math:[tex`Q(h)=\frac{f(z+h)-f(z)}h`,tex`f(z)=z^2:\ Q(h)=2z+h`,tex`f(x+iy)=x+2iy`],
    source:'ComplexAnalysis.org, Cauchy–Riemann Equations and Basic Properties of Conformal Mappings',inline:['right','above','size','gap'],
  }),
  contour:lab({
    cue:/围道积分|复变积分|复线积分|留数(?:定理|法|计算|怎么|$)|contour integral|complex line integral|residue theorem|residue calculus/i,
    title:['围道积分与留数定理','Contour integral and residue theorem'],
    why:['拖动积分路径，什么时候积分才会变？圆里包进两个极点就一定更大吗？','Move the contour. When does the integral change? Do two poles inside imply a larger answer?'],
    controls:[domain(ctl('center','圆心实部','Center on real axis',-2,2,-1,.05),-1000,1000),
      domain(ctl('radius','半径','Radius',.1,3,.75,.05),1e-5,1000,'positive radius'),
      domain(ctl('charge','右端留数 b','Right residue b',-3,3,-1,.25),-100,100),
      pick('cw','行进方向','Direction',[['逆时针','CCW'],['顺时针','CW']])],
    duration:6,compare:['cw',1,0],
    fields:[['sum','积分除以 2πi','Integral over 2πi','',6],['left','左极点转数','Left turns','',5],['right','右极点转数','Right turns','',5]],
    data:(p,t,zh)=>{const a=contour(p,t);return[a.invalid?(zh?'路径过极点':'Pole on path'):t===6?a.turns:'—',...a.terms.map(k=>k.hits||!k.weight?'—':k.turn)]},
    marks:()=>[stop('start','出发','Start',0),stop('half','半圈','Half turn',3),stop('end','闭合','Close loop',6)],
    frame:(_p,t)=>fmt(t*60)+'°',
    hint:['左右拖圆心，或拖顶部的空心点改半径。每个极点各自数一圈里的转数。','Drag the center sideways or the upper handle vertically. Count turns around each pole separately.'],
    note:(p,t,zh)=>contour(p,t).invalid?(zh?'路径穿过极点，普通围道积分没有定义。把路径挪开再算。':'A pole lies on the path. Move it off before evaluating the ordinary integral.'):
      zh?'看每根连线转了几圈，分别乘留数再相加。闭合前只记转数。':'Count the turns of each spoke and weight them by their residues. Only report the integral on closure.',
    assume:['单圆周，圆心在实轴。b=0 时去掉右项。舍入范围内与极点相切按穿过处理，不算主值。','One circular contour centered on the real line. Omit the right term at b=0. Contact within floating-point tolerance counts as a crossing. No principal value.'],
    math:[tex`f(z)=\frac{1}{z+1}+\frac b{z-1}`,tex`\frac1{2\pi i}\oint_C f(z)\,dz=w_C(-1)+b\,w_C(1)`],
    source:'Ohio State Ximera · Residue Theorem · UCLA Math 132, Residue Theorem',inline:['sum','left','right'],
  }),
  hilbert:lab({
    cue:/函数(?:当|作|看成|作为)向量|正交序列与投影|希尔伯特空间|希尔伯特基|函数空间的?正交|正交归一(?:列|系)|标准正交序列|Hilbert space|orthonormal sequence/i,
    title:['希尔伯特空间与正交投影','Hilbert space and orthogonal projection'],
    why:['每条正弦都在单位球上。往后挑一串，能让它们彼此越来越近吗？','Every sine lies on the unit sphere. Can we pick a subsequence that gets closer and closer?'],
    controls:[...['fixed','last'].map((key,i)=>domain(ctl(key,i?'末项序号':'固定序号',i?'Final index':'Fixed index',1,16,i?6:1,1,'',true),1,128,'positive integer modes, at most 128 drawn')),
      ...['a','b'].map((key,i)=>domain(ctl(key,'系数 '+key,'Coefficient '+key,-5,5,3+i,.25),-1e6,1e6))],
    duration:6,compare:['fixed',2,1],
    fields:[['distance','两基函数距离','Basis distance','',6],['inner','两基函数内积','Inner product'],['coeff','投影系数','Coefficient'],['error','余项范数','Residual norm'],['n','序号','Mode']],
    data:(p,t)=>{const a=harmonicPair(p,t);return [a.distance,a.inner,a.coefficient,a.residual,a.n]},
    marks:p=>[stop('start','第一项','First mode',0),...(p.last!>2?[stop('two','第二项','Second mode',6/(p.last!-1))]:[]),stop('end','最后一项','Last mode',6)],
    frame:(p,t)=>'n = '+harmonicPair(p,t).n,
    hint:['点下方数字，换上方固定的虚线。下图把同一个函数投到当前这条正弦上。','Pick a fixed dashed mode below. The lower plot projects the same function onto the current sine.'],
    note:['不同序号的内积为 0，距离总是 √2。任何无限子列都无法成为柯西列。','Distinct modes have inner product zero and distance √2. No infinite subsequence can be Cauchy.'],
    assume:['实 L²[0,1]，按积分定义内积，用正交恒等式精确求系数。图只取有限项，结论用任意两个不同序号。','Real L²[0,1] with the integral inner product. Exact coefficients by orthogonality. Finite plots illustrate the argument for any two distinct modes.'],
    math:[tex`e_n=\sqrt2\sin(n\pi x),\quad f=ae_1+be_2`,tex`P_nf=\langle f,e_n\rangle e_n`,tex`\|e_n-e_m\|^2=2-2\delta_{nm}`],
    source:'MIT OCW · 18.102, Hilbert spaces and orthonormal bases',inline:['distance','coeff','n'],
  }),
  ...surfaces,
}
