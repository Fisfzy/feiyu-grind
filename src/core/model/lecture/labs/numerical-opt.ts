import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

type Pt=[number,number]
export function polygon(p:Params,t:number){
  const a=p.a!,b=p.b!,cap=p.cap!,u=Math.min(p.u!,cap),v=Math.min(p.v!,cap)
  const f=([x,y]:Pt)=>a*x+b*y+0 // 负系数乘原点也报 0，去掉浮点负零
  const vertices:Pt[]=[[0,0],[u,0]]
  if(u+v>cap){
    if(cap>u)vertices.push([u,cap-u])
    if(cap>v)vertices.push([cap-v,v])
  }else vertices.push([u,v])
  vertices.push([0,v])
  const values=vertices.map(f),low=Math.min(...values),best=Math.max(...values)
  const level=t===6?best:low+(best-low)*t/6
  const i=values.indexOf(best)
  // 正上限保证可行域有内部。只有目标与某条边平行才有整边同优。
  const winners=vertices.filter(([x,y],j)=>{
    if(!a&&!b)return true
    if(!a)return y===(b>0?v:0)
    if(!b)return x===(a>0?u:0)
    if(a===b&&a>0&&u+v>cap)return (x===u&&y===cap-u)||(x===cap-v&&y===v)
    return i===j
  })
  const dim=!a&&!b?2:winners.length>1?1:0
  return {a,b,cap,u,v,f,vertices,low,best,level,winners,dim}
}
export const optName=(i:number,zh:boolean)=>(zh?['一个点','一条边','整个区域']:['One point','An edge','Whole region'])[i]!
const size=(key:string,zh:string,en:string,v:number)=>domain(ctl(key,zh,en,.1,10,v,.1),1e-5,1e6,'positive bounds keep an area with interior')
const weight=(key:string,v:number)=>domain(ctl(key,key,key,-5,5,v,.1),-1e6,1e6)
const formula=(p:Params,zh:boolean)=>zh?`横纵坐标非负，上限各为 ${p.u}、${p.v}，两数之和不超过 ${p.cap}。系数 a = ${p.a}，b = ${p.b}。`:
  `Nonnegative x, y with caps ${p.u}, ${p.v}. Sum at most ${p.cap}. Weights a = ${p.a} and b = ${p.b}.`

export function optimizePath(p:Params,t:number){
  const convex=!!p.convex,newton=!!p.newton,rate=p.rate!,beta=p.beta!
  const f=(x:number)=>convex?x*x/2:(x*x-1)**2/4
  const d=(x:number)=>convex?x:x*(x*x-1),dd=(x:number)=>convex?1:3*x*x-1
  let x=p.x!,v=0,issue=''
  const rows=[{x,y:f(x),v}]
  for(let i=0;i<Math.floor(t*p.steps!/6+1e-10);i++){
    if(newton&&Math.abs(dd(x))<1e-13){issue='flat';break}
    const change=newton?-d(x)/dd(x):beta*v-rate*d(x)
    if(Math.abs(x+change)>1e12){issue='large';break}
    v=change
    x+=v
    rows.push({x,y:f(x),v})
  }
  return {f,d,dd,x,y:f(x),v,rows,issue,newton,convex}
}
const reason=(issue:string,zh:boolean)=>issue==='flat'?(zh?'二阶导数太接近 0，牛顿步无法计算。':'Curvature near zero. Newton step stopped.'):
  issue==='large'?(zh?'下一步坐标超过 10¹²，停在前一步。':'Next coordinate exceeds 10¹². Stopped before that step.'):''
export const optimize:Collection={
  linearopt:lab({
    cue:/线性规划|可行域.{0,6}等值线|linear program(?:s|ming)?\b|graphical (?:LP|optimization)/i,
    title:['线性规划的最优解','Linear programming optima'],
    why:['把一条等值线推到最后，碰到可行域的地方只能是一个角吗？','When the level line reaches its last contact, must that be just one corner?'],
    controls:[weight('a',2),weight('b',2),size('u','横向上限','Upper x',4),size('v','纵向上限','Upper y',3),size('cap','和的上限','Sum cap',5)],
    compare:p=>({...p,a:p.a===p.b?(p.b===3?2:3):p.b!}),duration:6,
    fields:[['dim','最优集维数','Optimal dimension','',0],['level','目前等值线','Level','',6],['best','最大值','Maximum','',6],['count','最优顶点数','Optimal vertices']],
    data:(p,t)=>{const a=polygon(p,t);return[t===6?a.dim:'—',a.level,t===6?a.best:'—',t===6?a.winners.length:'—']},
    marks:()=>[stop('start','最小值','Minimum',0),stop('mid','中途','Middle',3),stop('end','最大值','Maximum',6)],
    given:formula,forecast:{at:'end',direct:true,label:'最优集维数',en:'Optimal dimension',unit:'',
      scale:()=>({min:0,max:2,step:1,start:0}),read:p=>polygon(p,6).dim,
      explain:(p,t,zh)=>{const a=polygon(p,t)
        if(a.dim===2)return zh?'两个系数都为 0，区域内每个点的目标值都一样。':'Both coefficients vanish. Every feasible point ties.'
        if(a.dim===1)return zh?'目标在这条边的两个端点一样大，中间每一点也是同一个值。':'The endpoints tie. Linearity gives the same value everywhere between them.'
        return zh?'只有一个顶点留到最后。往任何相邻边走，目标都会减小。':'Only one vertex remains. Moving along either neighboring edge lowers the value.'}},
    hint:['拖动橙线，找它最后碰到的地方。再把 a 调到和 b 相等。','Drag the orange line to last contact. Then set a equal to b.'],
    note:['非恒定的线性目标在这个有界多边形的边界上取到最大值。端点同优时，整条线段都同优。','A nonconstant linear objective reaches its maximum on the boundary here. If both endpoints tie for best, the segment does too.'],
    assume:['两个连续变量非负，三个上限都取正数。坐标可独立缩放。维数 0、1、2 对应点、边、整个区域。','Two nonnegative continuous variables with positive caps. Axes may scale separately. Dimensions 0, 1, 2 mean point, edge or region.'],
    math:[tex`\max\ (ax+by)`,tex`0\le x\le u,\quad 0\le y\le v,\quad x+y\le c`],
    source:'Oregon State University · Using the Graphical Method to Solve Linear Programs',inline:['level','best'],
  }),
  stationary:lab({
    inline:['slope','curve'],
    cue:/非凸优化|凸优化|凸与非凸|牛顿(?:法)?优化|牛顿法.{0,4}极值|驻点|动量(?:法|梯度下降|优化法)|non[- ]?convex optimization|convex optimiz|momentum descent|Newton.?s? method for optimization|stationary point/i,
    title:['驻点与非凸优化','Stationary points and nonconvex optimization'],
    why:['牛顿法找到了导数为 0 的地方。能直接把它当最低点吗？','Newton iteration finds a zero derivative. Is that enough to identify a minimum?'],
    controls:[pick('newton','更新方法','Update',[['动量法','Momentum'],['牛顿法','Newton']],1),
      pick('convex','目标函数','Objective',[['双井','Double well'],['二次','Quadratic']]),
      domain(ctl('x','起点','Start',-2,2,.2,.05),-1e4,1e4),
      domain(ctl('rate','动量法步长','Momentum step',0,1,.3,.01),0,1e4),
      domain(ctl('beta','动量系数','Momentum weight',0,1,.5,.05),-10,10),
      domain(ctl('steps','更新次数','Updates',1,20,10,1,'',true),1,500)],
    duration:6,compare:['newton',1,0],
    fields:[['x','当前 x','Current x','',9],['cost','函数值','Value','',9],['slope','导数','Derivative','',8],['curve','二阶导数','Second derivative','',7],['change','刚走了','Step','',8]],
    data:(p,t)=>{const a=optimizePath(p,t);return[a.x,a.y,a.d(a.x),a.dd(a.x),a.v]},
    frame:(p,t)=>'n = '+(optimizePath(p,t).rows.length-1),
    marks:p=>[stop('start','起点','Start',0),...(p.steps!>1?[stop('one','更新一次','One update',6/p.steps!)]:[]),stop('end','最后一步','Last step',6)],
    hint:['横拖空心点换起点。先用牛顿法，再换动量法，看最后停在峰还是谷。','Drag the open start. Try Newton and momentum. Do the iterates approach a peak or a valley?'],
    note:(p,t,zh)=>reason(optimizePath(p,t).issue,zh)||(p.newton?(zh?'这里用牛顿法求导数的零点，不检查这一步是否让函数值下降。':'Newton here solves for zero derivative without a test for decreasing values.'):
      zh?'动量法保留上一步位移的一部分，即使在谷底也可能继续走。':'Momentum retains part of the last step and may carry a point past a minimum.'),
    assume:['无量纲的一维函数。动量初值为 0。二阶导数过小会停止牛顿法，下一步坐标绝对值超过 10¹² 也暂停。','Dimensionless 1D example. Initial momentum zero. Stop Newton for near-zero curvature. Stop before a coordinate exceeds 10¹² in magnitude.'],
    math:[tex`f=(x^2-1)^2/4\quad\text{or}\quad f=x^2/2`,tex`x'=x-f'/f''`,tex`v'=\beta v-\eta f',\quad x'=x+v'`],
    source:'UC Berkeley · Gradient-Based Optimization · CMU 10-725, Newton method',
  }),
}
