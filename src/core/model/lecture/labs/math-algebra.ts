import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js'

const deg=Math.PI/180
export function warp(p:Params,t:number){
  const s=clamp(t/4),a=1+(p.stretch!-1)*s,b=p.shear!*s
  const x=Math.cos(deg*p.direction!),y=Math.sin(deg*p.direction!),u=a*x+b*y
  const lost=Math.hypot(u,y)<1e-12,parallel=Math.abs((x-u)*y)<1e-12
  const kind=lost?0:parallel?x*u+y*y>0?1:-1:2
  return {x,y,u,a,b,det:a,kind}
}
export const polar=(p:Params,t:number)=>{
  const f=clamp(t/5),angle=p.start!+f*p.turn!,r=p.radius!*(1+(p.factor!-1)*f)
  return {angle,r,x:r*Math.cos(angle*deg),y:r*Math.sin(angle*deg)}
}
export function elimination(p:Params,t:number){
  const step=Math.min(6,Math.floor(t+1e-9))
  // 只变动等号右边的 3 个数。按行初等变换得到新行，逐行回代。
  const r1=[2,1,1,p.rhsA!],r2=[4,-6,0,p.rhsB!],r3=[-2,7,2,p.rhsC!]
  const add=(a:number[],k:number,b:number[])=>a.map((v,i)=>v+k*b[i]!)
  const b=add(r2,-2,r1),c=add(r3,1,r1),d=add(c,1,b)
  const z=d[3]!,y=(b[3]!-b[2]!*z)/b[1]!,x=(p.rhsA!-y-z)/2
  return {step,rows:[r1,step>=1?b:r2,step>=3?d:step>=2?c:r3],before:[null,r2,r3,c][step]??null,x,y,z}
}
export const algebra:Collection={
  elimination:lab({
    cue:/高斯消(?:元|去)|行消元|增广矩阵.{0,6}消元|gaussian elimination|row elimination/i,
    title:['高斯消元法','Gaussian elimination'],
    why:['第二行的 4x 能消掉，等号右边的数可以不动吗？','When 4x is removed, can the right-hand side stay put?'],
    controls: [
      domain(ctl('rhsA','第 1 行右侧','Row 1 RHS',-20,20,5,.5),-10000,10000),
      domain(ctl('rhsB','第 2 行右侧','Row 2 RHS',-20,20,-2,.5),-10000,10000),
      domain(ctl('rhsC','第 3 行右侧','Row 3 RHS',-20,20,9,.5),-10000,10000),
    ],
    duration:6,compare:['rhsA',4,5],
    fields:[['row','这次改的行','Changed row'],['z','解 z','Solved z'],['y','解 y','Solved y'],['x','解 x','Solved x']],
    data:(p,t,zh)=>{const {step,x,y,z}=elimination(p,t);return [[zh?'原式':'Start','R2','R3','R3','R3','R2','R1'][step]!,step>=4?z:'—',step>=5?y:'—',step>=6?x:'—']},
    marks:()=>[stop('first','消第 2 行的 x','Remove x in R2',1),stop('second','消第 3 行的 x','Remove x in R3',2),stop('third','消 y','Remove y',3),stop('backZ','先解 z','Solve z',4),stop('backY','再解 y','Solve y',5),stop('end','代回第 1 行','Finish x',6)],
    frame:(p,t)=>elimination(p,t).step+' / 6',
    hint:['上下拖竖线右边第 1 行的数，再看下面 2 行怎么变。','Drag the first right-hand side vertically. Watch both lower rows change.'],
    feedback:(p,t,zh)=>{
      const {step,rows,before}=elimination(p,t),v=rows[step===1?1:2]![3]!
      return before?(zh?`改整行。右边也从 ${fmt(before[3]!)} 变成 ${fmt(v)}。`:`Update the whole row. The right-hand side changes from ${fmt(before[3]!)} to ${fmt(v)}.`)
        :zh?'竖线左边按 x、y、z 排列。竖线右边是等号另一边。':'Columns contain x, y and z coefficients. Constants go after the bar.'
    },
    note:['改动一整行。前面消掉的项在下一步仍然是 0。再从最后一行往回代。','Operate on complete rows. Keep the earlier zeros, then substitute upward.'],
    math:[tex`R_2\gets R_2-2R_1,\quad R_3\gets R_3+R_1`,tex`R_3\gets R_3+R_2`],
    assume:['只用于给定系数的三元一次方程组。每行按 x、y、z、常数排列，右边可以单独调整，显示数会取近似值。','Only coefficients [2,1,1], [4,-6,0], [-2,7,2]. Adjust right-hand sides. Rounded display.'],
    source:'OpenStax · Systems of linear equations in three variables',
  }),
  eigen:lab({
    cue:/特征(?:值|向量)|矩阵.{0,6}(?:拉伸|剪切|变换平面)|\beigen(?:values?|vectors?)\b|matrix shear/i,
    title:['矩阵变换与特征向量','Matrix action and eigenvectors'],
    why:['特征向量一定朝原来的方向吗？','Must an eigenvector keep pointing the same way?'],
    controls: [
      domain(ctl('stretch','横向倍数','Horizontal factor',-2,2,-1.5,.1),-10,10),
      domain(ctl('shear','水平剪切','Shear',-1.5,1.5,.5,.1),-10,10),
      ctl('direction','向量方向','Direction',-180,180,0,5,'°'),
    ],
    compare:['direction',45,0],
    fields:[['direction','与原向量相比','Compared with the original'],['x','新横坐标','New x'],['y','新纵坐标','New y'],['det','行列式','Determinant']],
    data:(p,t,zh)=>{const {u,y,kind,det}=warp(p,t)
      return [(zh?['反向共线','变成零向量','同向共线','转到另一条线']:['Reversed','Zero vector','Same direction','Different line'])[kind+1]!,u,y,det]},
    marks:(p,end)=>[stop('initial','原平面','Original',0),...(p.stretch!<0?[stop('zero','压成一条线','Collapse',end/(1-p.stretch!))]:[]),stop('mapped','目标矩阵','Target matrix',end)],
    hint:['转动空心点选原向量。看终点的蓝箭头和虚线是否共线。','Turn the open dot. Compare the final arrow with the original line.'],
    note:['特征值为负时箭头反过来，为 0 时原向量被送到原点。特征向量本身不能为零。','A negative eigenvalue reverses the arrow. A zero eigenvalue sends it to the origin. The input eigenvector must be nonzero.'],
    math:[tex`A=\begin{pmatrix}a&b\\0&1\end{pmatrix},\quad Av=\lambda v`,tex`A_s=(1-s)I+sA,\quad0\le s\le 1`],
    assume:['输入为单位向量。中间帧取单位矩阵与目标矩阵的线性插值，只在终点判断目标矩阵的特征向量。','Unit input. Linearly interpolate from identity to A. Test A itself at the last frame.'],
    source:'MIT · Introduction to Linear Algebra, 6.1',
  }),
  complex:lab({
    cue:/复数(?:的?乘法|相乘)?|复平面|\bcomplex (?:numbers?|multiplication|plane)\b|multiply complex/i,
    title:['复数相乘与旋转','Complex multiplication'],
    why:['乘一个模为 1 的复数，点还会动吗？','Can a point move when you multiply by a number of modulus one?'],
    controls: [
      domain(ctl('start','原幅角','Initial argument',-180,180,30,5,'°'),-360,360),
      domain(ctl('radius','原来的模','Input modulus',.1,2,1,.1),0.01,10,'nonzero input modulus for a defined argument'),
      domain(ctl('turn','乘数幅角','Multiplier angle',-180,180,90,5,'°'),-360,360),
      domain(ctl('factor','乘数的模','Multiplier modulus',.1,2,1,.1),0.01,10,'a positive scale for a nonzero complex multiplier'),
    ],
    compare:['factor',1.5,1],duration:5,
    fields:[['arg','累计角度','Angle','°'],['mod','模','Modulus'],['real','实部','Real part'],['imag','虚部','Imaginary part']],
    data:(p,t)=>{const {angle,r,x,y}=polar(p,t);return [angle,r,x,y]},
    marks:(_,end)=>[stop('input','原位置','Input',0),stop('half','转过一半','Halfway',end/2),stop('product','乘完','Product',end)],
    hint:['转动空心点调原来的幅角。蓝点走过的路只用来跟踪变化。','Turn the open dot to set the initial angle. The path just tracks the change.'],
    note:['两个模相乘，两个幅角相加。乘 i 就逆时针转 90°，长度不变。','Multiply lengths and add angles. Multiplying by i rotates 90° without changing length.'],
    math:[tex`r e^{i\theta}\,s e^{i\phi}=rs e^{i(\theta+\phi)}`],
    caption:['中间轨迹按长度、角度插值','Path interpolates length and angle'],
    assume:['非零复数。界面输入度，计算先转弧度。中间取长度和角度的线性插值。累计幅角可相差整圈。','Nonzero inputs. Degrees converted to radians. Linear interpolation of angle and modulus, no principal-angle wrapping.'],
    source:'OpenStax · Polar form of complex numbers',
  }),
}
