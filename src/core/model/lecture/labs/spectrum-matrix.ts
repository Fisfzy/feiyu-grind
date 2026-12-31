import { cosRad,sinRad } from '../physics/angles.js'
import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {clamp,ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

const component=(key:string,label:string,start:number)=>domain(ctl(key,label,label,-4,4,start,.1),-10000,10000)
const point=[component('x','x',3),component('y','y',2)]
const mix=(a:number,b:number,t:number)=>t===1?b:a+(b-a)*t
const scale=(t:number)=>clamp(t/4)
// 计算二维叉积。相差在乘法舍入噪声以内时用输入的十进制数确认符号。
export function minor(a:number,b:number,c:number,d:number){
  const value=a*d-b*c
  if(Math.abs(value)>Number.EPSILON*(Math.abs(a*d)+Math.abs(b*c))||(!a&&!b)||(!c&&!d))return value
  const parts=(x:number)=>{
    const [u,v]=x.toExponential().split('e')
    return {n:BigInt(u!.replace('.','')),k:Number(v)-(u!.split('.')[1]?.length??0)}
  }
  const x=parts(a),y=parts(b),z=parts(c),w=parts(d)
  const h=x.k+w.k,l=y.k+z.k,k=Math.min(h,l)
  return Number(String(x.n*w.n*10n**BigInt(h-k)-y.n*z.n*10n**BigInt(l-k))+'e'+k)
}
export function folds(p:Params){
  const a=p.a!-1,d=p.d!-1,B=a+d,A=minor(a,p.b!,p.c!,d)
  const D=B*B-4*A
  if(D<0)return []
  const q=-(B+(B<0?-1:1)*Math.sqrt(D))/2
  return (A===0?[-1/B]:D===0?[-B/(2*A)]:[q/A,1/q]).filter(x=>x>0&&x<1-1e-14).sort((x,y)=>x-y)
}
export function orient(p:Params,t:number){
  const u=scale(t),a=mix(1,p.a!,u),b=p.b!*u,c=p.c!*u,d=mix(1,p.d!,u)
  const det=u!==1&&folds(p).includes(u)?0:minor(a,b,c,d)
  return {a,b,c,d,det,area:Math.abs(det)}
}
export const direction=(v:number,zh:boolean)=>v===0?(zh?'压成线或点':'Collapsed'):v<0?(zh?'顺时针':'Clockwise'):(zh?'逆时针':'Counterclockwise')
export function changeBase(p:Params,t:number){
  const f=scale(t),s=p.shear!*f,h=p.height!<0&&t===4/(1-p.height!)?0:mix(1,p.height!,f),x=p.x!,y=p.y!
  const beta=h!==0?y/h:null,alpha=beta===null?null:x-s*beta
  return {x,y,s,h,alpha,beta,solutions:h?1:y?0:Infinity}
}
const baseNote=(p:Params,t:number,zh:boolean)=>{
  const a=changeBase(p,t)
  if(a.h)return zh?'橙色表示同一个终点。两条基向量的倍数变了。':'The orange endpoint stays fixed. Its two coefficients depend on the basis.'
  return a.y?(zh?'两列都沿 x 轴，加不出这个点。':'Both columns lie on the x-axis and cannot reach the point.'):
    (zh?'两列相关。这个点能表示，但系数有无穷多组。':'Dependent columns. Infinitely many pairs reach this point.')
}
export function projection(p:Params,t:number){
  const u=p.u!,v=p.v!,x=p.x!,y=p.y!,len2=u*u+v*v
  const best=len2?(u*x+v*y)/len2:null
  const k=mix(p.trial!,best??0,scale(t)),a=k*u,b=k*v,rx=x-a,ry=y-b
  return {u,v,x,y,k,a,b,rx,ry,best,error:rx*rx+ry*ry,normal:k===best?0:rx*u+ry*v}
}
// 2×3 情况。用 AAᵀ 求左主轴，用 2 阶子式的平方和求小奇异值，避开两大数相减。
// 两个奇异值相等时固定选择 x 轴，不把任意一条主轴称为唯一方向。
export function svd(p:Params,t:number){
  const {a=0,b=0,c=0,d=0,e=0,f=0}=p
  const u=a*a+b*b+c*c,v=d*d+e*e+f*f,w=a*d+b*e+c*f
  const delta=Math.hypot(u-v,2*w)
  const angle=delta?Math.atan2(2*w,u-v)/2:0
  const i=cosRad(angle),j=sinRad(angle),s=Math.sqrt((u+v+delta)/2)
  const r=s?Math.min(s,Math.hypot(minor(a,b,d,e),minor(a,c,d,f),minor(b,c,e,f))/s):0
  const phi=t*Math.PI/3,X=s*cosRad(phi),Y=r*sinRad(phi)
  const x=X*i-Y*j,y=X*j+Y*i
  return {s,r,i,j,x,y,X,Y,cx:X*i,cy:X*j,rank:r?2:s?1:0,
    err:p.truncate?r:0,dist:p.truncate?Math.abs(Y):0,repeated:!delta}
}
const startEnd=()=>[stop('start','起始','Start',0),stop('half','中间','Half',2),stop('end','终点','End',4)]
export const matrix:Collection={
  oriented:lab({
    inline:['area','det','turn'],
    title:['线性变换与行列式','Linear transformations and determinants'],
    cue:/行列式|线性变换|变换的面积|面积缩放|linear transformations?|\bdeterminants?\b/i,
    why:['单位正方形被翻过去，行列式变成负数。面积也会变成负数吗？','A unit square flips and its determinant becomes negative. Can its area be negative?'],
    controls:['a','b','c','d'].map((k,i)=>component(k,['A₁₁','A₁₂','A₂₁','A₂₂'][i]!,[2,1,0,-1][i]!)),
    compare:['d',1,-1],
    fields:[['area','面积','Area','',5],['det','带符号面积','Signed area','',5],['turn','两列的顺序','Orientation']],
    data:(p,t,zh)=>{const a=orient(p,t);return [a.area,a.det,direction(a.det,zh)]},
    marks:p=>[stop('start','单位正方形','Unit square',0),...folds(p).map((v,i)=>stop('zero'+i,'压扁 '+(i+1),'Collapse '+(i+1),v*4)),stop('end','变换后','Image',4)],
    hint:['拖动两列的端点。从蓝边转向橙边，看转向怎样变化。','Drag either column tip. Follow blue then orange and watch the turn.'],
    note:['行列式的符号记录转向，绝对值给出面积的放大倍数。','The sign records orientation. The magnitude gives the area factor.'],
    assume:['二维实矩阵。两列从单位向量直线移到目标列，图上显示当前矩阵。只用这个路径说明连续变形。','Real 2×2 matrix. Columns interpolate from the identity to the target. This path is one possible deformation.'],
    frame:(_,t)=>fmt(25*t)+'%',
    math:[tex`A_s=(1-s)I+sA`,tex`\det A=ad-bc,\quad S=|\det A|`],
    source:'Georgia Tech · Interactive Linear Algebra, Determinants and Volumes',
  }),
  coordinates:lab({
    inline:['first','second','count'],
    title:['线性相关、基与坐标变换','Linear dependence and change of basis'],
    cue:/线性(?:相[关依]|无关)|换基|基变换|坐标变换|基向量|change of basis|basis vectors?|linear (?:in)?dependen/i,
    why:['同一个箭头换了基，终点也会跟着跑吗？','When you change the basis, does the vector endpoint move?'],
    controls:[...point,component('shear','b₂x',1),component('height','b₂y',2)],
    compare:['height',0,2],
    fields:[['first','第 1 个系数','Coefficient 1'],['second','第 2 个系数','Coefficient 2'],['det','当前行列式','Current determinant'],['count','系数组数','Solutions']],
    data:(p,t,zh)=>{const a=changeBase(p,t);return [a.alpha??'—',a.beta??'—',a.h,a.solutions===Infinity?(zh?'无穷多':'Infinitely many'):a.solutions]},
    marks:p=>[...startEnd(),...(p.height!<0?[stop('line','压到一条线','Dependent',4/(1-p.height!))]:[])].sort((a,b)=>a.t-b.t),
    hint:['拖橙色终点，或把第 2 个基向量拉到 x 轴上。','Drag the orange endpoint, or bring the second basis vector onto the x-axis.'],
    note:baseNote,feedback:baseNote,
    assume:['第一列固定为 (1,0)。第二列从 (0,1) 直线移到指定位置。相关时不能当作基。','First column fixed at (1,0). The other moves linearly from (0,1). Dependent columns do not form a basis.'],
    caption:['保持坐标平面固定，过长的分解线在边缘截断。','View fixed for each target. Long component lines are clipped at the edges.'],
    math:[tex`(x,y)=\alpha(1,0)+\beta(s,h)`,tex`\beta=y/h,\quad\alpha=x-s\beta\quad(h\ne0)`],
    source:'MIT 18.06SC · Independence, Basis and Dimension · Change of Basis',
  }),
  residual:lab({
    inline:['k','error','dot'],
    title:['正交投影与最小二乘','Orthogonal projection and least squares'],
    cue:/最小二乘|正交投影|向量投影|投影矩阵|orthogonal projection|projection matrix|least.squares/i,
    why:['目标点不在蓝线上，找不到完全相等的解。还能选出误差最小的位置吗？','The target lies off the blue line. Can we still find the closest fit?'],
    controls:[...point,component('u','A₁₁',1),component('v','A₂₁',1),component('trial','k',0)],
    compare:['v',0,1],
    fields:[['error','残差平方和','Squared error','',5],['k','当前系数','Coefficient'],['dot','列与残差点积','Column dot residual'],['opt','最优系数','Best coefficient']],
    data:(p,t,zh)=>{const a=projection(p,t);return [a.error,a.k,a.normal,a.best??(zh?'任意实数':'Any real number')]},
    marks:startEnd,
    hint:['拖目标点换右端项，或拖蓝点选一个系数，再走向垂足。','Drag the target to change b. Drag blue to try a coefficient, then approach the foot.'],
    note:(p,_,zh)=>!p.u&&!p.v?(zh?'列向量为 0，所有系数都给出原点，最优系数不唯一。':'A zero column maps every coefficient to zero. Every coefficient minimizes the error.'):
      zh?'蓝线上距目标最近的点，残差和列向量垂直。':'At the nearest point, the residual is perpendicular to the column.',
    assume:['两个方程、一个实未知量，欧氏距离。沿直线从试选系数移动到最小二乘解。','Two equations, one real unknown. Euclidean distance. Interpolate from a trial coefficient to the least-squares solution.'],
    math:[tex`e=b-Ak,\quad A^\mathsf T e=0`,tex`\hat k=\frac{A^\mathsf T b}{A^\mathsf T A}\quad(A\ne0)`],
    source:'MIT 18.06SC · Projection Matrices and Least Squares',
  }),
  singular:lab({
    inline:['long','short','gap','err'],
    title:['奇异值分解与低秩近似','Singular value decomposition and rank-one approximation'],
    cue:/奇异值分解|低秩近似|奇异值谱|\bSVD\b|singular value decomposition|low.rank approximation/i,
    why:['2 行 3 列的矩阵能做 SVD 吗？只留最大奇异值，会在哪个方向丢掉细节？','Can a 2×3 matrix have an SVD? Which direction disappears in a rank-one approximation?'],
    controls:[...['a','b','c','d','e','f'].map((k,i)=>component(k,['A₁₁','A₁₂','A₁₃','A₂₁','A₂₂','A₂₃'][i]!,[3,0,0,0,0,2][i]!)),
      pick('truncate','保留项','Keep',[['全部','All'],['只留第 1 项','Top only']])],
    duration:6,compare:['truncate',1,0],
    fields:[['long','第 1 奇异值','First singular value','',5],['short','第 2 奇异值','Second singular value','',5],
      ['gap','当前点相差','Point error','',5],['err','矩阵误差 F 范数','Frobenius error','',5],['rank','原矩阵秩','Original rank']],
    data:(p,t)=>{const a=svd(p,t);return[a.s,a.r,a.dist,a.err,a.rank]},
    marks:()=>[stop('long','长轴','Major',0),stop('short','短轴','Minor',1.5),stop('opposite','反向','Opposite',3),stop('end','转完','Full turn',6)],
    hint:['沿左边的圆拖。右边切换只留第 1 项，比较丢掉的长度。','Drag around the left circle. Keep the top term and compare the lost length.'],
    note:(p,t,zh)=>{const a=svd(p,t)
      if(!a.s)return zh?'零矩阵把所有点送到原点。':'The zero matrix sends every point to the origin.'
      if(a.repeated)return zh?'两个奇异值相同，可以选不同的首方向。':'Equal singular values allow different choices of the first direction.'
      return zh?'短半轴长度由第 2 奇异值给出。舍去这一项时，矩阵误差不随圆上的点变。':'The second singular value gives the short semiaxis. Dropping it gives a fixed matrix error.'},
    assume:['2×3 实矩阵。左圆取前两个右奇异向量张成平面的单位圆，核中的其余方向映到 0。左右同为等比例坐标，分别缩放。','Real 2×3 matrix. Unit circle in the first two right singular directions. Remaining null space maps to zero. Each plot has its own uniform scale.'],
    math:[tex`A=U\Sigma V^\mathsf T`,tex`\sigma_i^2=\lambda_i(AA^\mathsf T)`,tex`\|A-A_1\|_F=\sigma_2`],
    source:'MIT 18.06SC · Singular Value Decomposition · MSU Eckart–Young',
  }),
}
