import { cosRad,sinRad } from '../physics/angles.js'
import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

const tau=2*Math.PI
export function slopeMap(p:Params){
  const x=p.x!,y=p.y!,b=p.b!,angle=p.angle!*Math.PI/180
  const height=9-x*x-b*y*y,gx=-2*x,gy=-2*b*y,length=Math.hypot(gx,gy)
  const rate=gx*cosRad(angle)+gy*sinRad(angle)
  const toward=Math.hypot(x,y)?-(gx*x+gy*y)/Math.hypot(x,y):0
  return {x,y,b,height,gx,gy,length,rate,toward,angle}
}
export function tangency(p:Params,t:number) {
  const a=p.a!,b=p.b!,r=p.radius!,m=Math.hypot(a,b)
  const theta=t*tau/6,x=r*cosRad(theta),y=r*sinRad(theta)
  const peak=m?((Math.atan2(b,a)+tau)%tau)*6/tau:0
  const low=(peak+3)%6
  return {a,b,r,m,x,y,theta,level:a*x+b*y,derivative:t===peak||t===low?0:-a*y+b*x,peak,low,high:r*m}
}
const turnNote=(p:Params,t:number,zh:boolean)=>{
  const a=tangency(p,t)
  if(!a.m)return zh?'目标处处等于 0，这个圆上每一点同时是最大和最小点。':'A constant zero objective makes every feasible point a maximum and minimum.'
  if(Math.abs(a.derivative)<1e-10*a.high)return zh?'圆的切向导数为 0。目标梯度与约束梯度平行或反向。':'The tangent derivative vanishes. The two gradients are parallel or antiparallel.'
  return zh?'沿圆走，只能利用目标梯度在切线方向上的分量。':'Moving on the circle uses only the tangential component of the gradient.'
}

// M05. 归一化进度 u 对应当前切片的坐标比例，积分用原始单位。
export function sliceRegion(p:Params,t:number) {
  const a=p.a!,b=p.b!,q=p.power!,u=t/4,row=!!p.horizontal,weighted=!!p.weight
  const lower=row?a*u**(1/q):0,upper=row?a:b*u**q,coord=row?b*u:a*u
  const line=weighted?(upper-lower)*(coord+(lower+upper)/2):upper-lower
  const volume=(v:number)=>!weighted?
    a*b*(row?v-v**(1+1/q)/(1+1/q):v**(q+1)/(q+1)):
    row?a*a*b/2*(v-v**(1+2/q)/(1+2/q))+a*b*b*(v*v/2-v**(2+1/q)/(2+1/q)):
      a*a*b*v**(q+2)/(q+2)+a*b*b*v**(2*q+1)/(2*(2*q+1))
  return {a,b,q,u,row,weighted,coord,lower,upper,line,swept:volume(u),total:volume(1)}
}

// M06. F = a(x,y)+b(-y,x) 或 a(x,y)+b(-y,x)/r²。
// 逆时针绕 (d,0) 的圆。旋涡环量为极角的连续改变量，通量项为 -b·log(r/r0)。
export function flow(p:Params,x:number,y:number){
  const r2=x*x+y*y
  if(p.vortex&&p.b&&!r2)return null
  const k=p.vortex&&p.b?p.b/r2:p.b!
  return {u:p.a!*x-k*y,v:p.a!*y+k*x}
}
export function arc(p:Params,t:number){
  const d=p.center!,r=p.radius!,a=p.a!,b=p.b!,theta=t*tau/6
  const x=d+r*cosRad(theta),y=r*sinRad(theta),swirl=!!p.vortex&&b!==0
  const singular=swirl&&d===r,inside=swirl&&d<r
  const valid=!(singular&&t>=3)
  const angle=Math.atan2(y,x)+(inside&&theta>Math.PI?tau:0)
  const sector=r*r*theta+d*y,radial=d*r*(cosRad(theta)-1)
  const circulation=valid?a*radial+b*(swirl?angle:sector):null
  const flux=valid?a*sector-b*(swirl?(d?Math.log(Math.hypot(x,y)/(d+r)):0):radial):null
  return {x,y,d,r,a,b,theta,singular,inside,swirl,valid,circulation,flux,
    curl:swirl?0:2*b,div:2*a,green:!singular&&!inside}
}
const arcNote=(p:Params,t:number,zh:boolean)=>{
  const a=arc(p,t)
  if(a.singular)return zh?'圆周碰到原点，场在那里没有定义，常规线积分不能走完全圈。':'The path meets the singularity. An ordinary line integral cannot complete the circuit.'
  if(a.inside)return zh?'圈内有未定义的原点，不能直接把整块圆盘套进格林公式。':'The origin is undefined inside the loop. Green’s theorem does not apply to this whole disk.'
  return zh?'圆盘内场光滑。走完一圈的环量等于盘内旋度的面积积分。':'The field is smooth on the disk. Full circulation equals the area integral of curl.'
}
export const vectors:Collection={
  gradient:lab({
    inline:['rate','best','gx','gy'],
    cue:/偏导数?|方向导数|等高线(?:上|与|和|及)的?梯度|梯度(?:向量|方向|与等高线|是|怎么|$)|partial derivative|directional derivative|gradient vector|gradient and contour/i,
    title:['偏导数、梯度与等高线','Gradient and contours'],
    why:['在椭圆形等高线上，原地最陡的上坡方向一定对着最高点吗？','On elliptical contours, does steepest local ascent point straight to the peak?'],
    controls:[ctl('x','点的 x','Point x',-3,3,1,.05),ctl('y','点的 y','Point y',-3,3,1,.05),
      domain(ctl('b','纵向系数','Vertical weight',.25,6,4,.05),.05,20),
      ctl('angle','试走方向','Test direction',0,360,225,1,'°')],
    duration:3,compare:['b',1,4],
    fields:[['rate','方向导数','Directional derivative'],['gx','x 偏导','Partial x'],['gy','y 偏导','Partial y'],['best','最大方向导数','Max rate'],['aim','朝最高点的斜率','Rate toward peak']],
    data:(p,t)=>{const a=slopeMap(p);return [a.rate,t>=1?a.gx:'—',t>=1?a.gy:'—',t>=2?a.length:'—',t>=3&&a.length?a.toward:'—']},
    marks:()=>[stop('parts','两个偏导','Partials',1),stop('steep','梯度','Gradient',2),stop('peak','对照山顶','Peak',3)],
    hint:['拖点换出发位置，或转动短杆换试走方向。','Drag the point or rotate the short handle for a trial direction.'],
    note:(p,_,zh)=>slopeMap(p).length?(zh?'梯度垂直于脚下的等高线。它只说局部哪边升得快。':'The gradient is normal to the local contour. It describes local ascent.'):
      (zh?'顶点处各方向的一阶变化都为 0。':'At the peak all directional derivatives are zero.'),
    assume:['无量纲椭圆抛物面。水平平面两轴等比例，方向角从 x 正向逆时针量。梯度箭头只表示方向。','Dimensionless elliptic paraboloid. Equal horizontal scales. Angle measured counterclockwise from positive x. Gradient arrow shows direction only.'],
    math:[tex`f=9-x^2-by^2,\quad\nabla f=(-2x,-2by)`,tex`D_uf=\nabla f\cdot u,\quad \|u\|=1`],
    source:'OpenStax Calculus 3, 4.6 · Directional Derivatives and the Gradient',
  }),
  multiplier:lab({
    inline:['value','slope','size'],
    cue:/拉格朗日乘(?:子|数)|条件极值|等式约束极值|lagrange multiplier|constrained extrem/i,
    title:['拉格朗日乘数与条件极值','Lagrange multipliers'],
    why:['只能沿圆走时，取得最大值的地方，目标函数的梯度也得是 0 吗？','On a circle, must the objective gradient vanish at a constrained maximum?'],
    controls:[...['a','b'].map((key,i)=>domain(ctl(key,'系数 '+key,'Coefficient '+key,-8,8,i?4:3,.1),-1e4,1e4)),
      domain(ctl('radius','约束半径','Radius',.5,5,2,.1),.001,1e4,'positive radius keeps the circle regular')],
    duration:6,compare:['a',0,3],
    fields:[['value','目标值','Objective'],['slope','沿圆对弧度求导','Change per radian'],['size','目标梯度长度','Gradient length'],['limit','最大值','Maximum']],
    data:(p,t)=>{const a=tangency(p,t);return [a.level,a.derivative,a.m,a.high]},
    marks:p=>{const a=tangency(p,0);return [stop('start','右端','Right',0),stop('max','最大点','Maximum',a.peak),stop('min','最小点','Minimum',a.low),stop('end','绕一圈','One turn',6)].sort((a,b)=>a.t-b.t)},
    frame:(_,t)=>'θ = '+fmt(60*t,2)+'°',hint:['沿圆拖动蓝点。看等值线在哪儿只碰圆一次。','Drag the dot around the circle. Where does its level line touch only once?'],
    note:turnNote,feedback:turnNote,
    assume:['无量纲。线性目标，等式约束为原点中心的正半径圆。逆时针一圈。梯度箭头只表示方向。','Linear objective on a positive-radius circle centered at zero. One counterclockwise turn. Arrows show gradient directions only.'],
    math:[tex`f=ax+by,\quad g=x^2+y^2-r^2=0`,tex`\nabla f=\lambda\nabla g`],
    source:'OpenStax Calculus 3, 4.8 · Lagrange Multipliers',
  }),
  orderarea:lab({
    inline:['value','lo','hi','slice'],
    cue:/二重积分|积分换序|交换积分次序|double integral|order of integration/i,
    title:['二重积分与积分换序','Double integral and order of integration'],
    why:['从竖着切改成横着切，上下限可以照抄吗？','When you switch from vertical to horizontal slices, can you keep the bounds?'],
    controls:[...['a','b'].map((key,i)=>domain(ctl(key,i?'高度 b':'宽 a',i?'Height b':'Width a',.5,5,i?1:2,.1),.001,10000)),
      ctl('power','边界指数','Power',.25,4,2,.25),
      pick('horizontal','切法','Slice',[['竖切','Vertical'],['横切','Horizontal']]),pick('weight','被积函数','Integrand',[['1','1'],['x + y','x + y']])],
    duration:4,compare:['horizontal',1,0],
    fields:[['value','累计积分','Accumulated','',6],['lo','内层下限','Inner lower'],['hi','内层上限','Inner upper'],['slice','内层积分','Inner integral','',6]],
    data:(p,t)=>{const a=sliceRegion(p,t);return [a.swept,a.lower,a.upper,a.line]},
    marks:()=>[stop('quarter','四分之一','Quarter',1),stop('middle','中间','Half',2),stop('end','扫完','End',4)],
    hint:['拖切片，把竖切换成横切。每次从切片两端读上下限。','Drag a slice, switch orientation and read the endpoints.'],
    note:['两种切法在中途扫过的区域不同。扫完整块才应得到相同的结果。','At intermediate times the swept regions differ. Totals agree over the whole domain.'],
    assume:['无量纲。曲线下方的区域，a、b 和幂次 p 均为正。精确积分，横纵轴独立缩放。','Dimensionless subgraph with positive a, b and power p. Analytic integrals and independently scaled axes.'],
    caption:['两轴分别按宽和高缩放。','Axes scaled separately.'],
    math:[tex`0\le x\le a,\quad 0\le y\le b(x/a)^p`,tex`0\le y\le b,\quad a(y/b)^{1/p}\le x\le a`],
    source:'OpenStax Calculus 3, 5.2 · Double Integrals over General Regions',
  }),
  circulation:lab({
    inline:['curl','gamma'],
    cue:/格林(?:公式|定理)|线积分|散度|旋度|环量|Green['’]?s theorem|line integral|divergence and curl|curl of a vector field/i,
    title:['线积分、旋度与格林公式','Line integral and Green’s theorem'],
    why:['流线绕原点转，圈内每一点的旋度就一定不为 0 吗？','If the flow circles the origin, must its curl be nonzero everywhere inside?'],
    controls:[pick('vortex','流场','Field',[['刚体旋转','Rigid rotation'],['点涡','Point vortex']],1),
      ctl('center','圆心横坐标','Center x',0,4,0,.1),ctl('radius','圆半径','Radius',.1,3,1,.1),
      ctl('a','径向系数','Radial scale',-5,5,0,.1),ctl('b','环向系数','Turn scale',-5,5,1,.1)],
    duration:6,compare:['vortex',0,1],
    fields:[['gamma','走过的环量','Circulation'],['flux','向外通量','Outward flux'],['curl','常规点的旋度','Curl away from singularity'],['div','常规点的散度','Divergence'],['green','整盘可用格林公式','Green on disk']],
    data:(p,t,zh)=>{const a=arc(p,t);return [a.circulation??'—',a.flux??'—',a.curl,a.div,a.green?(zh?'能':'Yes'):(zh?'不能':'No')]},
    marks:()=>[stop('half','半圈','Half',3),stop('end','整圈','Full',6)],
    hint:['把圆心向右拖。试试原点在圈内、圈上和圈外。','Drag the center right. Put the origin inside, on and outside the loop.'],
    note:arcNote,feedback:arcNote,
    assume:['二维无量纲场，逆时针，通量取外法向。点涡的环向系数非零时原点无定义。曲线碰到奇点时不跨过它累积数值。','Two-dimensional dimensionless field. Counterclockwise, outward flux. A nonzero point vortex is singular at zero. Do not integrate through it.'],
    caption:['小箭头只画方向。叉号是场无定义的位置。','Small arrows show direction only. A cross marks a singularity.'],
    math:[tex`F=a(x,y)+b(-y,x)/D`,tex`D=1\;\text{or}\;x^2+y^2`,tex`\oint F\cdot dr=\iint(\partial_x F_y-\partial_y F_x)\,dA`],
    source:'OpenStax Calculus 3, 6.4–6.5 · Green, divergence and curl',
  }),
}
