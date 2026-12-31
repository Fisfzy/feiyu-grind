import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

type Pair=[number,number]
export const factors:Pair[]=[[2,0],[3,0],[1,1],[1,-1],[6,0]]
export const symbols=['2','3','1+ω','1−ω','6']
export const multiply=([a,b]:Pair,[c,d]:Pair):Pair=>[a*c-5*b*d,a*d+b*c]
export const norm=([a,b]:Pair)=>a*a+5*b*b
const ideals:Pair[][]=[[[2,0],[1,1]],[[3,0],[1,1]],[[3,0],[1,-1]]]
const splits=[[0,0],[1,2],[0,1],[0,2],[0,0,1,2]]
const gcd=(a:number,b:number):number=>b?gcd(b,a%b):Math.abs(a)
const determinant=([a,b]:Pair,[c,d]:Pair)=>a*d-b*c
export function principal([a,b]:Pair,[c,d]:Pair){
  const n=norm([c,d])
  return (a*c+5*b*d)%n===0&&(b*c-a*d)%n===0
}
export function factorization(p:Params){
  const list=splits[p.factor!]!,value=factors[p.factor!]!
  let points:Pair[]=[[1,0]]
  for(const i of list)points=points.flatMap(v=>ideals[i]!.map(q=>multiply(v,q)))
  // 生成元需含其 ω 倍才生成完整整数格。所有 2 阶子式的 gcd 就是格指数。
  const lattice=[...points,...points.map(v=>multiply(v,[0,1]))]
  let index=0
  for(const a of lattice)for(const b of lattice)index=gcd(index,determinant(a,b))
  const includes=lattice.every(x=>principal(x,value)),m=norm(value)
  const probe:Pair=[p.a!,p.b!]
  return {list,points,lattice,index,includes,m,probe,together:includes&&m===index,inside:principal(probe,value),test:norm(probe)}
}
export const number:Collection={
  idealclasses:lab({
    cue:/唯一分解(?:失效|整环|性质|与理想)|理想分解|代数数论.{0,4}理想|戴德金整环|non.?unique factorization|ideal factorization|dedekind domain/i,
    title:['唯一分解失效与理想分解','Non-unique factorization and ideal factorization'],
    why:['6 写成 2 × 3 或 (1+ω)(1−ω)，还能把两边继续拆成相同的元素吗？','Can 2 × 3 and (1+ω)(1−ω) be split further into the same irreducible elements?'],
    controls:[pick('factor','看哪个主理想','Principal ideal',symbols.map(v=>[v,v]),2),
      ctl('a','格点 a','Point a',-4,4,1,1,'',true),ctl('b','格点 b','Point b',-3,3,1,1,'',true)],
    duration:6,compare:['factor',0,2],
    fields:[['norm','元素范数','Element norm','',0],['index','乘积理想指数','Product index','',0],
      ['probe','所选点范数','Probe norm','',0],['member','属于主理想','In principal ideal'],['same','理想相等','Equal ideals']],
    data:(p,t,zh)=>{const a=factorization(p),yn=(v:boolean)=>v?zh?'是':'Yes':zh?'否':'No'
      return [a.m,t>=4?a.index:'—',a.test,yn(a.inside),t>=6?yn(a.together):'—']},
    inline:['norm','index','probe','member'],
    marks:()=>[stop('start','元素分解','Elements',0),stop('norm','看范数','Norms',2),stop('ideals','看乘积理想','Products',4),stop('end','核对格指数','Index check',6)],
    hint:['点选因子，再点格点看是否属于主理想。核对 4 个因子的范数，以及两条路线合起来的素理想。','Pick a factor and tap lattice points. Check norms and compare the prime ideals from each factorization.'],
    note:(_p,t,zh)=>t<4?(zh?'范数乘起来。要再拆 2、3、1±ω，得出现范数 2 或 3。b 不为 0 时至少是 5，b 为 0 时只能是平方。':'Norms multiply. Further splitting would need norm 2 or 3. Nonzero b gives at least 5. Zero b gives a square.'):
      (zh?'P 在 2 上，Q、R 在 3 上。把左右两种分解的理想因子各排一次，都得到 P、P、Q、R。':'P lies over 2, Q and R over 3. Each side gives exactly P, P, Q and R.'),
    assume:['环 Z[ω]，ω²=−5。P=(2,1+ω)，Q=(3,1+ω)，R=(3,1−ω)。逐个验证乘积包含及格指数相等。格点只画一个窗口。','Z[ω], ω²=−5. P=(2,1+ω), Q=(3,1+ω), R=(3,1−ω). Verify inclusion and index equality. Finite lattice window.'],
    caption:['实心点属于所选主理想。横向 a，向上 b。','Filled dots belong to the chosen principal ideal. a right, b up.'],
    math:[tex`N(a+b\omega)=a^2+5b^2`,tex`N(uv)=N(u)N(v)`],
    source:'Dummit, Math 4527 lecture 20 · Conrad, Prime Factorization from Euclid to Noether',
  }),
}

// 同一小曲线在实数和模 5 下的纸上几何。只做一条弦或切线的交点与反射。
export const dots:Pair[]=[[-1,1],[0,1],[1,1],[-1,-1],[0,-1],[1,-1]]
const reduce=(v:number)=>((v%5)+5)%5
export function chord(p:Params){
  const small=!!p.modular,fix=(x:number)=>small?reduce(x):x
  const point=([x,y]:Pair):Pair=>[fix(x),fix(y)]
  const P=point(dots[p.first!]!),Q=point(dots[p.second!]!),[x,y]=P
  const tangent=x===Q[0]&&y===Q[1]
  const dx=fix(tangent?2*y:Q[0]-x),dy=fix(tangent?3*x*x-1:Q[1]-y)
  if(dx===0)return {P,Q,small,tangent,m:null,third:null,sum:null}
  const m=small?[0,1,2,3,4].find(k=>reduce(k*dx-dy)===0)!:dy/dx
  const u=fix(m*m-x-Q[0]),v=fix(m*(u-x)+y)
  const third:Pair=[u,v],sum:Pair=[u,fix(-v)]
  return {P,Q,small,tangent,m,third,sum}
}
export const curves:Collection={
  elliptic:lab({
    cue:/椭圆曲线(?:上的?)?(?:加法|群律|点加)?|elliptic curve (?:addition|group law)|chord.and.tangent law/i,
    title:['椭圆曲线加法','Elliptic curve addition'],
    why:['两点都在曲线上，把两组坐标直接相加，结果也在曲线上吗？','Will adding the coordinates of two points on a curve keep the result on the curve?'],
    controls:[pick('modular','数系','Scalars',[['实数','Real'],['模 5','Mod 5']]),
      ...['first','second'].map((k,j)=>pick(k,j?'点 Q':'点 P',j?'Point Q':'Point P',dots.map(d=>[d.join(','),d.join(',')]),j+1))],
    duration:6,compare:['modular',1,0],
    fields:[['result','曲线上的和','Sum on curve'],['third','第三个交点','Third intersection'],['slope','斜率','Slope'],['mode','构造','Construction']],
    data:(p,t,zh)=>{const a=chord(p)
      return [t>=6?a.sum?.join(', ')??'𝒪':'—',t>=4?a.third?.join(', ')??'𝒪':'—',t>=2?a.m??'—':'—',
        a.tangent?zh?'切线':'Tangent':a.m===null?zh?'竖线':'Vertical':zh?'弦':'Chord']},
    inline:['result','third','slope'],
    marks:()=>[stop('start','选 P、Q','Select P, Q',0),stop('line','弦或切线','Chord or tangent',2),stop('third','第三点','Third point',4),stop('end','关于横轴取负','Negate y',6)],
    hint:['从 6 个整点选 P、Q。试同一点、互为相反数和模 5 的同一条弦。','Pick P and Q from six points. Try a tangent, two opposites, then the same chord modulo five.'],
    note:(p,_t,zh)=>{
      const a=chord(p)
      if(!a.sum)return zh?'竖线在射影平面经过无穷远点 𝒪。两点互为相反数，和是 𝒪。':'A vertical line meets the point at infinity 𝒪. These inverse points sum to 𝒪.'
      if(a.small)return zh?'所有等式都按模 5 计算。先找过两点的直线在方格里的点，再把第 3 个交点的纵坐标取负。':'Use arithmetic modulo 5. The line is a set of grid points. Negate the third y coordinate modulo five.'
      return a.tangent?(zh?'点重合时取切线。相切的点按重数算 2 次。':'Use a tangent for equal points, counting the contact twice.'):
        (zh?'沿弦找第三个交点。把那个点的纵坐标取负，得到和。':'Find the third intersection on the line. Negate its y coordinate to obtain the sum.')
    },
    assume:['固定光滑曲线 y²=x³−x+1，实数或模 5。选点编号按整数代表元给出。只演示几何加法，交点按重数计。','Fixed smooth curve y²=x³−x+1 over the reals or modulo 5. Select integer representatives. Count intersections with multiplicity.'],
    caption:['模 5 图只画离散点。空心圈标 P、Q，菱形是和。','Only discrete points modulo 5. Rings mark P and Q, diamond marks the sum.'],
    math:[tex`y^2=x^3-x+1`,tex`x_R=m^2-x_P-x_Q`,tex`y_R=m(x_P-x_R)-y_P`],
    source:'Snowden, University of Michigan, Math 679 · Elliptic curves, lecture 2',
  }),
}
