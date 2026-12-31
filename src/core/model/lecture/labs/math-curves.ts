import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp, ctl, lab, stop, tex } from './lab-kit.js'

export function arcAngles(p:Params,t:number){
  const arc=p.arc!, from=arc/2+12,travel=p.travel!*clamp(t/5)
  // P 只能在另一段弧上，避免把补角当成同一圆周角。
  const position=from+(360-2*from)*travel
  return {position,arc,alpha:arc/2}
}
export function taylor(p:Params,t:number,x=p.point!){
  const index=Math.min(p.pairs!,Math.floor(clamp(t/5)*(p.pairs!+1)+1e-9))
  let term=1,value=1
  for(let n=1;n<=index;n++){term*=-x*x/((2*n-1)*2*n);value+=term}
  return {order:2*index,term,value,error:value-Math.cos(x)}
}
export function mapping(p:Params,t:number,u=p.original!){
  const f=clamp(t/4),k=1+(p.factor!-1)*f,h=p.shift!*f
  return {k,h,x:h+u/k,y:u*u}
}
export const curves:Collection={
  transform:lab({
    cue:/函数.{0,7}(?:平移|伸缩)|抛物线平移|函数图像变换|function transformations?|horizontal (?:stretch|shift)/i,
    title:['函数平移与伸缩','Function transformations'],
    why:['把函数括号里的 x 换成 2x，横向会变成原来的 2 倍吗？','Does replacing x by 2x double the width?'],
    controls: [
      domain(ctl('factor','括号内的倍数','Inside factor',.5,3,2,.1),0.1,10,'a positive horizontal scale, no reflection in this example'),
      domain(ctl('shift','平移量','Shift',-2,2,0,.1),-20,20),
      domain(ctl('original','原横坐标 u','Original x',-2,2,2,.1),-10,10),
    ],
    compare:['factor',1,2],
    fields:[['x','新横坐标','Mapped x'],['y','不变的高度','Height'],['scale','从顶点量的宽度倍数','Width factor']],
    data:(p,t)=>{const m=mapping(p,t);return [m.x,m.y,1/m.k]},
    marks:(_,e)=>[stop('old','变换前','Original',0),stop('mid','参数变到一半','Midpoint',e/2),stop('new','变换后','Transformed',e)],
    hint:['拖空心点改原来的横坐标。实心点始终和它一样高。','Drag the open point to set the original x. The solid point stays level with it.'],
    note:['要保住同一个函数值，追着同一个输入 u 看。先把横坐标除以 k，再加 h。','Track the same input u. Divide its coordinate by k, then add h.'],
    math:[tex`f(u)=u^2,\quad y=f(k(x-h))`,tex`k(x-h)=u\ \Rightarrow\ x=h+u/k`],
    assume:['平方函数，k 为正。横纵刻度分别标出。动画从 k=1、h=0 过渡。','Square function with positive k. Independently scaled axes. Start at k=1 and h=0.'],
    source:'OpenStax · Transformations of functions',
  }),
  inscribed:lab({
    cue:/圆周角|圆心角.{0,8}圆周|inscribed angle/i,
    title:['圆周角与圆心角','Inscribed angles'],
    why:['顶点移动时，只要对着同一段弧，角也会跟着变吗？','Does the angle change as the vertex moves opposite the same arc?'],
    controls: [
      domain(ctl('arc','小弧的度数','Minor arc',30,170,100,5,'°'),10,180,'the specified arc must be a minor arc or a semicircle'),
      ctl('travel','沿大弧走的比例','Fraction travelled',.1,1,.82,.05),
    ],
    compare:['travel',.3,.82],duration:5,
    fields:[['angle','圆周角 APB','Inscribed angle APB','°'],['arc','圆心角 AOB','Central angle AOB','°'],['at','P 的方位','Position of P','°']],
    data:(p,t)=>{const a=arcAngles(p,t);return [a.alpha,a.arc,a.position]},
    marks:(_,e)=>[stop('start','靠近 A','Near A',0),stop('half','走了一半','Halfway',e/2),stop('end','终点','End',e)],
    hint:['沿圆周拖 P，再改小弧的度数。比较哪次让角变了。','Slide P, then change the arc. Which action changes the angle?'],
    note:['顶点停在大弧上才一直对着这段小弧。跨过 A 或 B 就换成了另一段弧。','P stays on the major arc. Crossing A or B would change the intercepted arc.'],
    math:[tex`\angle APB=\tfrac{1}{2}\angle AOB`],
    assume:['同一圆，A、B 固定，P 只走对面的大弧，离两端至少 12°。','Fixed A and B. P stays on the opposite arc, at least 12° from either endpoint.'],
    source:'Dickinson College · About inscribed angles',
  }),
  taylor:lab({
    cue:/泰勒(?:级数|公式|展开|多项式)|麦克劳林|taylor (?:series|polynomial|expansion|formula)|maclaurin series/i,
    title:['余弦的泰勒展开','Taylor series for cosine'],
    why:['在 0 附近贴得很准，离 0 远一点也一样准吗？','Will a good fit near zero work equally well far from zero?'],
    controls: [
      domain(ctl('pairs','非常数项数 n','Maximum n',1,7,4,1,'',true),1,12,'a positive, whole number of even-power terms'),
      domain(ctl('point','观察位置','Probe x',-3.2,3.2,2,.1,'rad'),-10,10,'radians, finite Taylor polynomial around zero'),
    ],
    compare:['point',.5,2],duration:5,
    fields:[['error','多项式减真值','Signed error','',6],['value','近似值','Approximation','',6],['term','最新一项','Latest term','',6],['order','次数','Degree']],
    data:(p,t)=>{const a=taylor(p,t);return [a.error,a.value,a.term,a.order]},
    marks:(p,e)=>[stop('zero','常数项','Constant',0),stop('second','加二次项','Quadratic',e/(p.pairs!+1)),stop('end','最后一项','Last term',e)],
    frame:(p,t)=>'P'+taylor(p,t).order,
    hint:['拖竖线到 0 附近和远处。竖线上两点隔得越远，误差就越大。','Drag the probe near and far from zero. The gap shows the absolute error.'],
    note:['在 0 处匹配的导数越多，多项式和曲线通常能在越宽的范围内贴近。','Matching more derivatives at zero can extend the interval of good agreement.'],
    math:[tex`P_{2n}(x)=\sum_{j=0}^n(-1)^j\frac{x^{2j}}{(2j)!}`,tex`E=P_{2n}(x)-\cos x`],
    assume:['只展开余弦函数，中心在 0，用弧度。纵轴随次数调整以保留完整曲线，误差最多显示 6 位小数，显示 0 不保证恒等。','Maclaurin series of cosine only, radians. Vertical axis rescales. Errors shown to six decimals may round to zero.'],
    source:'OpenStax · Taylor and Maclaurin series',
  }),
}
