import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {topology} from './varieties-holes.js'
import {curves,number} from './varieties-number.js'

export function intersections(p:Params){
  const c=p.offset!,vertical=!!p.vertical,real=vertical?1:c>0?2:c===0?1:0
  const infinity=Number(vertical),nonreal=!vertical&&c<0?2:0,touch=!vertical&&c===0
  const points=vertical?[{x:c,y:c*c}]:c<0?[]:c===0?[{x:0,y:0}]:[{x:-Math.sqrt(c),y:c},{x:Math.sqrt(c),y:c}]
  const mult=points.length+Number(touch)
  return {c,real,infinity,nonreal,points,touch,mult,total:mult+nonreal+infinity}
}
export function tangent(p:Params){
  const k=p.shape!,u=p.u!,v=k<2?0:p.v!
  // 把 (uε, vε) 代入方程，分别保留一次和二次项。对偶数里 ε²=0。
  const linear=[u,0,v,0][k]!,quadratic=[0,u*u,-u*u,v*v-u*u][k]!
  const dim=k<2?0:1,space=[0,1,1,2][k]!
  return {linear,quadratic,u,v,dim,space,regular:space===dim,first:linear===0,full:linear===0&&quadratic===0}
}
export const models:Collection={
  ...number,...curves,...topology,
  bezout:lab({
    cue:/贝祖(?:定理|定律|交点)|贝秋定理|[Bb][ée]zout\s*定理|曲线相交.{0,4}重数|曲线交点重数|交点重数|相交重数|[Bb][ée]zout.?s? theorem|intersection multiplicity/i,
    title:['曲线相交、交点重数与贝祖定理','Intersection multiplicity and Bézout’s theorem'],
    why:['直线切到抛物线时只看见 1 个点，次数相乘的 2 到哪儿去了？','A tangent meets the parabola at one visible point. Where does the second count come from?'],
    controls:[pick('vertical','直线','Line',[['水平','Horizontal'],['竖直','Vertical']]),
      domain(ctl('offset','截距 c','Intercept c',-3,3,0,.1),-10000,10000)],
    duration:6,compare:['offset',1,0],
    fields:[['visible','有限实交点数','Finite real points','',0],['weighted','有限实点按重数','Finite real multiplicity','',0],['complex','非实点','Nonreal','',0],['infinity','无穷远点','At infinity','',0],['total','计重总数','Total multiplicity','',0]],
    inline:['visible','weighted','total'],
    data:(p,t)=>{const a=intersections(p);return [a.real,t>=2?a.mult:'—',t>=4?a.nonreal:'—',t>=4?a.infinity:'—',t>=6?a.total:'—']},
    marks:()=>[stop('start','看实点','Real points',0),stop('roots','查重根','Multiplicity',2),stop('projective','补齐交点','Complete',4),stop('end','按重数计','Total',6)],
    hint:['拖直线穿过顶点。检查重根、复交点和竖线对应的无穷远点。','Drag the line through the vertex. Check repeated roots, complex points and infinity for a vertical line.'],
    note:(p,_t,zh)=>p.vertical?(zh?'把 X=cZ 代入 YZ=X²，得到 Z(Y−c²Z)=0。Z=0 给出 [0:1:0]。':'Substitute X=cZ into YZ=X². In Z(Y−c²Z)=0 the factor Z gives [0:1:0].'):
      p.offset===0?(zh?'x²=0 只有根 0，重数 2。相切时两个交点合在一起。':'x²=0 has one root with multiplicity two. Two intersections coalesce.'):
      p.offset!<0?(zh?'x² 不能等于负实数，但复数里有两个不同的纯虚根。':'A negative right side gives two purely imaginary roots and no real roots.'):
        (zh?'x²=c 有两个不同的实根，各计一次。':'Two distinct real roots each contribute once.'),
    assume:['复射影平面，无公共分支。抛物线 YZ=X² 与一次直线，按交点重数计。图只画有限实点。','A line and YZ=X² in the complex projective plane. No shared component. Plot only finite real points.'],
    caption:['只画有限实点。无穷远点与非实根写在旁边。','Only finite real points on the plot. Other intersections listed separately.'],
    math:[tex`YZ=X^2`,tex`\sum_P I_P=2\cdot1`],
    source:'MIT 18.721 Algebraic Geometry · Bézout’s theorem, plane curves',
  }),
  infinitesimal:lab({
    cue:/代数簇|奇点与一阶方向|奇点与概形|非约化概形|概形(?:入门|直观|论)?|对偶数|扎里斯基切空间|代数曲线奇点|algebraic variet|non.?reduced scheme|dual numbers|zariski tangent/i,
    title:['代数簇、奇点与非约化概形','Algebraic varieties, singularities and dual numbers'],
    why:['x=0 和 x²=0 的实数解都只有原点。允许一个小量 ε，满足 ε²=0，还分得开吗？','Both equations have only zero as a real solution. Can a test with ε²=0 tell them apart?'],
    controls:[pick('shape','零点条件','Equation',[['一次点','Simple point'],['二重点','Double point'],['抛物线','Parabola'],['交叉','Crossing']],1),
      domain(ctl('u','x 方向 u','Direction u',-3,3,1,.1),-1e6,1e6),
      domain(ctl('v','y 方向 v','Direction v',-3,3,1,.1),-1e6,1e6)],
    duration:6,compare:p=>({...p,shape:p.shape!^1}),
    fields:[['coefficient','一次系数','Linear coefficient','',6],['ok','是一阶切向量','Tangent vector'],['dimension','切空间维数','Tangent dimension','',0],
      ['local','局部维数','Local dimension','',0],['regular','原点光滑','Smooth at origin']],
    data:(p,t,zh)=>{const a=tangent(p),yn=(v:boolean)=>v?zh?'是':'Yes':zh?'否':'No'
      return [t>=2?a.linear:'—',t>=4?yn(a.first):'—',a.space,a.dim,t===6?yn(a.regular):'—']},
    inline:['coefficient','ok','dimension','local'],
    marks:()=>[stop('start','看实数解','Real points',0),stop('plug','代入方向','Substitute',2),stop('first','丢掉二次项','First order',4),stop('end','查维数','Dimensions',6)],
    hint:['拖方向箭头。代入 ε，保留一次项。比较单点与二重点，或抛物线与两条线的交叉。','Drag a direction. Substitute ε and retain first-order terms. Compare simple and double points, then a parabola and a crossing.'],
    note:(p,_t,zh)=>{
      const a=tangent(p)
      if(p.shape!<2)return p.shape?(zh?'任取 u，(uε)² 都是 0。实点没多，能通过的一阶方向却多了。':'Every u passes because (uε)²=0. The same real point admits more infinitesimal directions.'):
        (zh?'要使 uε 本身等于 0，只能取 u=0。':'For uε itself to vanish, u must be zero.')
      return a.first&&!a.full?(zh?'能通过一阶检验，不保证整条直线都在曲线上。这里二次系数为 ':'Passing to first order does not place the whole line on the curve. Quadratic coefficient ')+digits(a.quadratic,6):
        (zh?'比较切空间维数与局部维数。这两个曲线例子都在原点检验。':'Compare tangent dimension and local dimension, both at the origin.')
    },
    assume:['实数上的 4 个仿射概形，在原点考察。ε 是对偶数的形式符号。前 2 个在直线上，只用 u。后 2 个在平面上，用 (u,v)。','Four affine schemes over the reals at the origin. ε is a formal dual number. Use u on a line and (u,v) in the plane.'],
    caption:['箭头表示代入方向，不是第二个实解。ε² 精确等于 0。','Arrow is a test direction. No extra real point. ε² is exactly zero.'],
    math:[tex`\varepsilon^2=0`,tex`f(\varepsilon v)=f(0)+\varepsilon\,df_0(v)`],
    source:'Stacks Project, Tangent spaces, section 33.16',
  }),
}
