import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {ints} from './step-film.js'
import {combinatorics} from './topology-edges.js'

const deg=180/Math.PI
// 等腰直角测地三角形，以直角顶点为投影中心，另外两个顶点在坐标轴上。
// 球面用球极投影，双曲平面用 Poincaré 圆盘，两者都保角。
export function triangle(p:Params){
  const k=p.kind!,l=p.side!,q=k===1?Math.tan(l/2):k===2?Math.tanh(l/2):l/2
  const C=k===1?Math.cos(l):k===2?Math.cosh(l):1,angle=deg*Math.atan2(1,C)
  const c=(q*q+(k===1?-1:1))/(2*q),r=Math.hypot(q-c,c)
  const a=Math.atan2(-c,q-c),b=Math.atan2(q-c,-c),d=Math.atan2(Math.sin(b-a),Math.cos(b-a))
  const point=(t:number)=>!k?[1-t,t] as const:[(c+r*Math.cos(a+d*t))/q,(c+r*Math.sin(a+d*t))/q] as const
  return {angle,sum:90+2*angle,q,point}
}
export const vanish=(p:Params,t:number)=>{
  const inv=1-t/6,shift=p.slant!
  return {left:shift-inv,right:shift+inv,inv,shift}
}

export function surface(p:Params,t:number){
  const n=p.mesh!,hole=!!p.hole,V=hole?n*n:n*(n-1)+2,E=hole?2*n*n:n*(2*n-1),F=n*n
  const angle=hole?Math.PI*t/6:Math.PI*t/12
  const radius=(u:number)=>hole?.71+.29*Math.cos(u):Math.cos(u)
  const axis=(u:number)=>p.stretch!*(hole?.29:1)*Math.sin(u)
  return {n,hole,V,E,F,chi:V-E+F,angle,radius,axis,loop:!hole&&t===6?0:radius(angle)}
}

// Fox 3 着色。二股辫的每一行是一对入口颜色。上穿弧保持原色，下穿弧两色之和等于上穿色的 2 倍（模 3）。
const cross=(a:number,b:number)=>(2*a-b+3)%3
export function braidStep(state:number[],step:number){
  const i=Math.abs(step)-1,a=state[i]!,b=state[i+1]!,next=[...state]
  next.splice(i,2,...(step>0?[cross(a,b),a]:[b,cross(b,a)]))
  return next
}
export const braid=(word:number[],colors:number[])=>word.reduce((rows,s)=>[...rows,braidStep(rows.at(-1)!,s)],[colors])
export function knot(p:Params,t:number){
  const core=p.trefoil?3:1,pairs=Math.ceil(p.pairs!*(1-Math.max(0,t-1)/4))
  const word=[...ints(core).map(()=>1),...ints(pairs).flatMap(()=>[1,-1])]
  const rows=braid(word,[0,1])
  const solutions=ints(9).filter(k=>{
    const a=k%3,b=Math.floor(k/3),[u,v]=braid(word,[a,b]).at(-1)!
    return u===a&&v===b
  })
  return {word,rows,solutions,loop:t<1,crossings:word.length+(t<1?1:0)}
}
export const models:Collection={
  metricplane:lab({
    cue:/非欧几何|非欧几里得|双曲几何|球面三角形|球面几何|射影几何|消失点|projective geometry|vanishing point|spherical triangle|hyperbolic geometry|non.euclidean/i,
    title:['非欧几何与射影几何','Non-Euclidean and projective geometry'],
    why:['两条等长的边成直角。换到球面或双曲面，另外两个角还各是 45° 吗？','Equal legs meet at a right angle. Do the other two angles stay at 45° on a sphere or hyperbolic plane?'],
    controls:[pick('kind','构造','Model',[['平面','Plane'],['球面','Sphere'],['双曲','Hyperbolic'],['射影','Perspective']],1),
      domain(ctl('side','两直角边弧长','Equal leg length',.05,Math.PI/2,Math.PI/2,.05),.0001,Math.PI/2,'legs up to a quarter great circle in this comparison'),
      ctl('slant','平行线方向','Parallel direction',-1,1,0,.05)],
    duration:6,compare:p=>({...p,kind:p.kind===1?2:1}),
    inline:['base','sum','gap'],
    fields:[['sum','内角和','Angle sum','°',4],['base','底角','Base angle','°',4],['gap','投影间距','Projected gap'],['limit','消失点横坐标','Vanishing x']],
    data:(p,t)=>{const a=triangle(p),b=vanish(p,t);return p.kind===3?['—','—',b.right-b.left,b.shift]:[t===6?a.sum:'—',t>=4?a.angle:'—','—','—']},
    marks:p=>p.kind===3?[stop('start','近处','Near',0),stop('middle','深度加倍','Twice as deep',3),stop('end','无穷远极限','Limit',6)]:
      [stop('start','直角','Right angle',0),stop('one','第一条边','First leg',2),stop('two','对边','Join ends',4),stop('end','合计','Total',6)],
    hint:['选同一边长换曲面。射影一栏可拖消失点，改平行方向。','Switch surfaces at fixed length. In perspective drag the vanishing point to change direction.'],
    note:(p,_t,zh)=>p.kind===3?(zh?'平行线共用一个无穷远点。在图里看似相交，任何有限深度的间距都大于 0。':'Parallel lines share a point at infinity. The projected gap stays positive at every finite depth.'):
      zh?'边都沿测地线走。投影保角，弯的那条边要沿端点切线读角。':'All sides are geodesics. The projection preserves angles. Read a curved side along its tangent.',
    assume:['曲率 0、+1、−1 的三角形，直角边最长 π/2。球极投影与庞加莱圆盘均以直角点为中心，显示大小归一。射影另用焦距 1 的相机。','Curvature 0, +1 or −1 with legs up to π/2. Stereographic or Poincaré disk views centered at the right angle, scaled to fit. Separate unit focal length perspective.'],
    math:[tex`\cot\alpha=\begin{cases}1&K=0\\\cos l&K=1\\\cosh l&K=-1\end{cases}`,tex`S=\tfrac\pi2+2\alpha`,tex`x_\pm=m\pm1/z`],
    source:'UCLA · Spherical Excess · Oregon State, Hyperbolic Lunes · MIT Foundations of Computer Vision 42, vanishing points',
  }),
  surfaces:lab({
    cue:/同胚|欧拉示性数|基本群|拓扑(?:学|变形|空间)|环面上的圈|homeomorph|Euler characteristic|fundamental group|topology of surfaces/i,
    title:['同胚、欧拉示性数与基本群','Homeomorphism, Euler characteristic and fundamental group'],
    why:['把带孔的面越拉越长，绕孔的一圈能在面上连续缩到一点吗？','Stretch a surface with a hole. Can a loop around it shrink to a point on the surface?'],
    controls:[pick('hole','曲面','Surface',[['球面','Sphere'],['环面','Torus']],1),
      domain(ctl('stretch','纵向伸缩','Height factor',.4,2,1,.1),.01,100,'positive deformation without collapse'),
      ctl('mesh','每向网格数','Mesh count',3,24,6,1,'',true)],
    duration:6,compare:['hole',0,1],
    fields:[['chi','欧拉示性数','Euler characteristic'],['v','顶点','Vertices'],['e','边','Edges'],['f','面片','Faces'],['loop','圈半径','Loop radius','',5]],
    data:(p,t)=>{const a=surface(p,t);return[a.chi,a.V,a.E,a.F,a.loop]},
    marks:()=>[stop('start','最外圈','Outer loop',0),stop('middle','沿曲面移','Slide along',3),stop('end','最小圈','Narrowest',6)],
    hint:['上下拖标记拉伸曲面。改网格数后再数顶点、边和面片。','Drag the handle to stretch. Refine the mesh and recount vertices, edges and faces.'],
    note:(p,_t,zh)=>p.hole?(zh?'环面沿竖轴投到单位圆，圈仍绕 1 次。若能缩成点，绕数要变为 0，连续变形做不到。':'Project radially to the unit circle. Winding one cannot continuously become zero, so this loop cannot contract.'):
      zh?'球面上这圈能缩到北极。球面的基本群平凡，环面基本群有两个独立的绕行方向。':'The circle shrinks to the pole. The sphere has trivial fundamental group. The torus has two independent windings.',
    assume:['正比例竖直伸缩，网格沿经纬分割，球面两极各合成一个点。只演示环面纵向绕孔的一类圈。圈半径按外半径计。','Positive axial stretch and a latitude-longitude mesh with collapsed sphere poles. One longitude class shown on the torus. Radius in units of outer radius.'],
    math:[tex`\chi=V-E+F`,tex`\pi_1(S^2)=0,\qquad\pi_1(T^2)=\mathbb Z^2`],
    source:'Schwartz · Mostly Surfaces · Hatcher · Algebraic Topology, 1.1',inline:['chi','loop','v','e','f'],
  }),
  knot:lab({
    cue:/纽结(?:论|与|不变量|怎么|$)|扭结理论|三叶结|三色着色|Reidemeister|knot theory|trefoil knot/i,
    title:['纽结与 Reidemeister 变换','Knot theory and Reidemeister moves'],
    why:['交叉很多就打了结吗？消掉小圈和相反交叉，看哪些颜色还能首尾接上。','Do many crossings imply a knot? Remove curls and opposite crossings and check which colors close.'],
    controls:[pick('trefoil','基本辫子','Core',[['平凡结','Unknot'],['三叶结','Trefoil']]),ctl('pairs','相反交叉对数','Opposite pairs',0,4,2,1,'',true),
      pick('third','看哪一步','View',[['闭合辫','Closure'],['第三类','Move III']])],
    duration:5,compare:p=>p.third?{...p,third:0}:{...p,trefoil:1-p.trefoil!},
    inline:['cross','ways','out'],
    fields:[['cross','图中交叉数','Crossings drawn'],['ways','闭合着色数','Closed colorings'],['extra','使用多色的着色数','Nonconstant'],['out','底端颜色','Exit colors']],
    data:(p,t)=>{const a=knot(p,t),v=braid(t<2.5?[1,2,1]:[2,1,2],[0,1,2]);return p.third?[3,'—','—',v.at(-1)!.join(' ')]:[a.crossings,a.solutions.length,a.solutions.length-3,a.rows.at(-1)!.join(' ')]},
    marks:p=>p.third?[stop('start','左式','Left',0),stop('end','右式','Right',5)]:[stop('start','原图','Start',0),stop('curl','去小圈','Remove curl',1),stop('end','去成对交叉','Cancel pairs',5)],
    hint:['换平凡结与三叶结，试着让入口颜色 0、1 在底端原样回来。第三类切换三股辫的顺序。','Switch closures. Test whether 0 and 1 return unchanged at the bottom. Move III changes the order of three strands.'],
    note:(p,_t,zh)=>p.third?(zh?'换交叉顺序，两侧的每一种入口配色都给相同出口。':'The two orders have the same output for every input coloring.'):
      zh?'上穿的颜色不变，下穿按模 3 更新。三叶结有非常数着色，可与平凡结区分。仅凭没有这种着色不能判定任意结平凡。':'The overpass keeps its color. Update the underpass modulo 3. Nonconstant colorings separate these knots. Their absence alone cannot certify an arbitrary unknot.',
    assume:['二股辫闭合，试遍 9 组入口。小圈颜色唯一延续，成对交叉互逆。另用三股辫演第三类局部变换，非闭合。','Two-strand closure, all nine inputs. A curl extends uniquely and opposite crossings cancel. A separate open three-strand diagram shows move III.'],
    math:[tex`c_{\rm in}+c_{\rm out}\equiv 2c_{\rm over}\pmod 3`],
    source:'Kauffman · Knots and three-coloring · Reidemeister moves',
  }),
  ...combinatorics,
}
