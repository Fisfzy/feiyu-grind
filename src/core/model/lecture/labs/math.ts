import { cosRad,sinRad } from '../physics/angles.js'
import { domain, niceTop } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js'
import { algebra } from './math-algebra.js'
import { curves } from './math-curves.js'

/** f(x)=x²。提前展开差商，避免很小的 h 让两次近似相等的平方相减。 */
export function chord(p:Params,t:number) {
  const a=p.point!,h=p.stepX!*(1-clamp(t/4))**2
  return {a,h,b:a+h,rise:h*(2*a+h),slope:2*a+h,limit:2*a}
}
export function slopeScale(p:Params){
  const span=Math.max(4,niceTop(Math.abs(p.point!)*2.5))
  return {min:-span,max:span,step:span/80,start:0}
}

/** 相邻矩形合成等面积的一列。连续 m 个整数的方差为 (m²−1)/12。 */
export function strips(n:number,dx:number,sample:number,capacity:number){
  const group=Math.max(1,Math.ceil(n/capacity))
  return Array.from({length:Math.ceil(n/group)},(_,i)=>{
    const first=group*i,count=Math.min(group,n-first)
    const centre=dx*(first+sample+(count-1)/2)
    return {first,count,x:dx*first,width:dx*count,height:centre**2+dx**2*(count**2-1)/12}
  })
}
export function sums(p:Params,t:number) {
  const b=p.endX!, n=Math.min(p.parts!,1+Math.floor(clamp(t/5)*p.parts!+1e-9))
  const dx=b/n, left=b**3*(n-1)*(2*n-1)/(6*n*n),right=left+b**3/n
  const f=p.sample!, total=left+b**3*(f*(n-1)+f*f)/(n*n)
  return {n,b,dx,left,right,total,exact:b**3/3}
}
export function sinePoint(p:Params,t:number) {
  const angle=p.angle!*clamp(t/6), theta=angle*Math.PI/180
  return {angle,theta,x:cosRad(theta),y:sinRad(theta)}
}
export const models:Collection={
  secant:lab({
    cue:/导数|割线.{0,8}切线|切线斜率|差商|secant.{0,10}tangent|difference quotient|\bderivatives?\b|slope of (?:the |a )?tangent/i,
    title:['割线逼近切线','Secant to tangent'],
    why:['两点重合以后，能把 0 除以 0 当斜率吗？','Can you get a slope by dividing zero by zero?'],
    controls: [
      domain(ctl('point','切点横坐标','Anchor x',-1.5,1.5,1,.05),-100,100),
      domain(ctl('stepX','初始横向间隔','Starting gap',-1,1,1,.05),-100,100),
    ],
    compare:['stepX',-1,1],
    fields:[['slope','斜率','Slope'],['gap','横向间隔','Horizontal gap','',4],['rise','纵向变化','Rise','',4]],
    data:(p,t)=>{const a=chord(p,t);return [a.slope,a.h,a.rise]},
    marks:(_,end)=>[stop('start','两点起始位置','Start',0),stop('half','间隔减半','Half gap',end*(1-Math.sqrt(.5))),stop('near','间隔剩 1%','1% gap',end*.9),stop('limit','切线','Tangent',end)],
    frame:(p,t)=>`Δx = ${fmt(chord(p,t).h,4)}`,
    forecast:{at:'limit',label:'切线斜率',en:'Slope of the tangent',direct:true,unit:'',
      scale:slopeScale,read:p=>2*p.point!,
      explain:(p,_,zh)=>zh?`横向间隔趋近 0，割线的斜率就趋近切点横坐标的 2 倍。这里是 2 × (${p.point})。`:`The secant slope approaches twice the anchor coordinate, 2 × (${p.point}).`},
    given:(p,zh)=>zh?`抛物线上的点 P 是 (${p.point}, ${fmt(p.point!**2,5)})。`:`P is at (${p.point}, ${fmt(p.point!**2,5)}).`,
    hint:['拖蓝点 P 改切点，拖另一个点 Q 改间隔。','Drag P along the curve, or drag Q to change the gap.'],
    feedback:(p,t,zh)=>chord(p,t).h===0 ? zh?'现在画的是极限位置。原来的差商在这一步没有定义。':'This line is the limit. The original quotient is undefined here.'
      :zh?'两点还分开时看斜率。再从另一侧靠近一次。':'Compare the slopes as Q approaches from opposite sides.',
    note:['在两点分开时先约去公因子，再看间隔趋近 0 时的值。','Cancel the common factor at a nonzero gap, then take the limit.'],
    math:[tex`f(x)=x^2`,tex`\frac{(a+h)^2-a^2}{h}=2a+h\quad(h\ne0)`,tex`f'(a)=\lim_{h\to0}(2a+h)=2a`],
    assume:['只演示平方函数，横纵刻度随题目分别标出。进度表示间隔缩小，不是物理时间。','Square function only. Axes labeled separately. Playback reduces the gap.'],
    source:'OpenStax · Calculus 1, 3.1',
  }),
  riemann:lab({
    cue:/黎曼和|矩形(?:法|逼近)|(?<!不)定积分|面积切分|riemann sum|rectangular sums?|\bdefinite integrals?\b/i,
    title:['面积切分与黎曼和','Riemann sums'],
    why:['切成很多条以后，每个小矩形的高度该取哪一点？','Which height belongs to a rectangle under a curve?'],
    controls:[domain(ctl('parts','最多几份','Max strips',2,64,16,1,'',true),1,10000,'a whole number of equal strips'),domain(ctl('endX','区间右端','Right endpoint',.5,4,2,.1),0.01,100,'positive upper endpoint'),
      ctl('sample','取样位置','Sample fraction',0,1,0,.05)],
    primary:'sample',compare:['sample',1,0],duration:5,
    fields:[['sum','矩形面积和','Area sum','',4],['n','矩形个数','Rectangles'],['error','面积和减真值','Signed error','',4],['exact','曲线下面积','Exact area','',5]],
    data:(p,t)=>{const v=sums(p,t);return [v.total,v.n,v.total-v.exact,v.exact]},
    marks:(p,end)=>[stop('one','1 份','1 strip',0),...(p.parts!>=2?[stop('two','2 份','2 strips',end/p.parts!)]:[]),stop('last','最后一次切分','Final partition',end)],
    frame:(p,t,zh)=>zh?`${sums(p,t).n} 份`:`n = ${sums(p,t).n}`,
    hint:['拖曲线末端改区间，切换取样位置，对比左端和右端。','Drag the curve endpoint. Compare sampling at the left and right edges.'],
    feedback:(p,t,zh)=>{const r=sums(p,t);return zh?`同样切 ${r.n} 份，左端和右端取样的面积差是 ${fmt(r.right-r.left,5)}。`:`The right sum exceeds the left sum by ${fmt(r.right-r.left,5)}.`},
    note:['函数递增，左端取样会漏一块，右端取样会多一块。增大份数看两者差距。','The square increases on this interval. Left endpoints omit area, right endpoints add it.'],
    math:[tex`f(x)=x^2,\quad\Delta x=b/n`,tex`S_n=\sum_{i=0}^{n-1}[(i+s)\Delta x]^2\Delta x`,tex`R_n-L_n=b^3/n,\quad\int_0^b x^2\,dx=b^3/3`],
    assume:['只演示平方函数在 [0,b] 上的等宽切分。s 是取样点在小区间的位置，0 取左端，1 取右端。面积用坐标单位的平方。','Square function only, equal subintervals of [0,b]. Sample fraction s ranges from 0 (left) to 1 (right). Area in squared coordinate units.'],
    source:'OpenStax · Calculus 1, 5.1',
  }),
  sine:lab({
    cue:/三角函数|单位圆|正弦曲线|正弦函数|unit circle|sine (?:curve|wave|function)|\btrigonometry\b|trigonometric functions?/i,
    title:['单位圆与正弦曲线','Unit circle and sine'],
    why:['角越大，圆上的点就一直越高吗？','Does a larger angle always give a higher point?'],
    controls: [
      domain(ctl('angle','终点角度','Final angle',10,720,360,5,'°'),-1440,1440,'degrees, up to four revolutions in either direction')], duration:6,compare:['angle',
      180,
      360,
    ],
    fields:[['height','纵坐标 sin θ','Height sin θ'],['angle','已转过','Angle','°'],['x','横坐标 cos θ','Horizontal cos θ']],
    data:(p,t)=>{const v=sinePoint(p,t);return [v.y,v.angle,v.x]},
    marks:(p,end)=>Array.from({length:16},(_,i)=>(i+1)*90*Math.sign(p.angle!))
      .filter(a=>Math.abs(a)<Math.abs(p.angle!))
      .map(a=>stop('deg'+Math.abs(a),a+'°',a+'°',a*end/p.angle!))
      .concat([stop('end','转到终点','Final angle',end)]),
    frame:(p,t)=>fmt(sinePoint(p,t).angle,2)+'°',
    forecast:{at:'end',direct:true,label:'终点的纵坐标',en:'Height at the final angle',unit:'',
      scale:()=>({min:-1,max:1,step:.01,start:0}), read:(p,t)=>sinePoint(p,t).y,
      explain:(_,__,zh)=>zh?'正弦读的是圆上点的高度。越过最高点，即使角度继续增大，高度也会下降。':'Sine is the point’s signed height. Past the top, increasing the angle lowers the point.'},
    given:(p,zh)=>p.angle===0?(zh?'从最右端出发，转角为 0°。':'Start at the right, with a turn of 0°.')
      :zh?`从最右端${p.angle!<0?'顺':'逆'}时针转 ${Math.abs(p.angle!)}°。`:`Rotate ${Math.abs(p.angle!)}° ${p.angle!<0?'clockwise':'counterclockwise'} from the right.`,
    hint:['拖圆上的点，或者沿曲线左右回看，跟踪同一条水平线。','Drag the dot around the circle or scrub the curve. Follow the horizontal guide.'],
    note:['曲线横轴记录转过的角度。竖直方向照搬同一时刻的圆上高度。','Plot the angle horizontally and carry the circle height across at that instant.'],
    math:[tex`P=(\cos\theta,\sin\theta)`,tex`\sin^2\theta+\cos^2\theta=1`],
    assume:['半径为 1，横轴使用度，逆时针为正。曲线与圆共用竖直刻度。','Unit radius. Degrees, positive counterclockwise. Both drawings share a vertical scale.'],
    source:'OpenStax · Algebra and Trigonometry, 7.3',
  }),
  ...algebra,...curves,
}
