import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

export const logistic=(r:number,x:number)=>r*x*(1-x)
export function orbitMap(p:Params,t:number){
  const n=Math.min(p.steps!,Math.floor(t*p.steps!/8+1e-10)),x=p.x!
  const a=[x],b=[x+(x<=.5?1:-1)*p.delta!]
  for(let i=0;i<n;i++){
    a.push(logistic(p.r!,a[i]!))
    b.push(logistic(p.r!,b[i]!))
  }
  return {n,a,b,diff:Math.abs(a[n]!-b[n]!)}
}
export function bifurcations(r:number){
  let x=.231
  const a:number[]=[]
  for(let i=0;i<304;i++){
    x=logistic(r,x)
    if(i>=240)a.push(x)
  }
  return a
}

export function escapeSet(x:number,y:number,n:number){
  const points:(readonly [number,number])[]=[[0,0]]
  let a=0,b=0
  for(let i=1;i<=n;i++){
    ;[a,b]=[a*a-b*b+x,2*a*b+y]
    points.push([a,b])
    if(a*a+b*b>4)return {escape:i,points}
  }
  return {escape:0,points}
}
export function levels(p:Params,t:number){
  const n=Math.floor(t*p.depth!/8+1e-10),k=Math.floor(t*p.iter!/8+1e-10)
  return {n,k,count:3**n,area:100*(.75**n),scale:2**n,...escapeSet(p.real!,p.imag!,k)}
}
export const discrete:Collection={
  logistic:lab({
    cue:/logistic\s*(?:映射|map)|逻辑斯蒂映射|逻辑斯谛映射|倍周期|分岔图|分叉图|混沌映射|period.doubling|bifurcation diagram|chaotic map/i,
    title:['logistic 映射、分岔图与混沌','Logistic map, bifurcation diagram and chaos'],
    why:['两次只差一点就走向不同的地方。把起点改回去，还能重走原路吗？','Two near starts separate. If you set the first value back exactly, will the same path return?'],
    controls:[ctl('r','增长参数 r','Parameter r',0,4,3.9,.01),ctl('x','起点','Start',0,1,.2,.01),
      domain(ctl('delta','起点差','Initial gap',.000001,.01,.000001,.000001),1e-12,.5,'offset toward the opposite half of the unit interval'),
      domain(ctl('steps','迭代轮数','Iterations',10,100,48,1,'',true),3,2000,'3 to 2000 finite iterates')],
    duration:8,compare:['r',3.2,3.9],inline:['x','other','diff','index'],
    fields:[['x','蓝线当前值','Blue value','',7],['other','虚线当前值','Dashed value','',12],['diff','两线相差','Gap','',9],['index','迭代轮','Iteration']],
    data:(p,t)=>{const a=orbitMap(p,t);return[a.a[a.n]!,a.b[a.n]!,a.diff,a.n]},
    marks:p=>[stop('start','起点','Start',0),stop('once','第 1 次','First step',8/p.steps!),stop('half','中途','Halfway',4),stop('end','末次','Last',8)],
    frame:(p,t)=>'n = '+orbitMap(p,t).n,
    given:(p,zh)=>zh?`从 ${p.x} 开始，先乘（1 − 起点），再乘 ${p.r}。`:`Start at ${p.x}. Multiply it by its complement, then by ${p.r}.`,
    forecast:{direct:true,at:'once',label:'下一步蓝点的位置',en:'Next blue value',unit:'',scale:()=>({min:0,max:1,start:.5,step:.001}),
      read:(p,t)=>orbitMap(p,t).a.at(-1)!,explain:(p,_t,zh)=>zh?`用同一条规则算。${p.r} × ${p.x} × ${fmt(1-p.x!,8)}。之后每轮都用上一轮的结果。`:`Multiply ${p.r} × ${p.x} × ${fmt(1-p.x!,8)}, then feed each result back in.`},
    hint:['拖下图竖线改变 r。上面两条线相差很小时会重叠。','Drag the lower cursor to change r. The two upper paths can overlap at first.'],
    note:['没有抽随机数。相近起点可能分开，同一起点重放会逐轮重合。分岔图只取有限次，不能证明混沌。','No random draws. Nearby starts may separate. The same start replays exactly. A finite bifurcation plot cannot prove chaos.'],
    assume:['无量纲，r 在 0 到 4 内。第二起点向区间另一半偏移。分岔图从 0.231 出发，略去前 240 次再取 64 次。长轨迹受浮点舍入影响。','Dimensionless, 0 ≤ r ≤ 4. Offset toward the other half. Background starts at 0.231, discards 240 and keeps 64 iterates. Long paths depend on rounding.'],
    math:[tex`x_{n+1}=rx_n(1-x_n)`,tex`f'(x)=r(1-2x)`],source:'Wolfram MathWorld · Logistic Map',
  }),
  fractal:lab({
    cue:/分形(?:维数|几何|图|与|怎么|$)|自相似维数|谢尔宾斯基三角|曼德[尔勃]?布?罗|Mandelbrot|Sierpi[nń]ski|fractal(?:s|\b)/i,
    title:['分形维数与 Mandelbrot 集','Fractal dimension and the Mandelbrot set'],
    why:['边长减半还剩 3 份，维数该怎么数？换成 Mandelbrot 集，有限次没逃出能下定论吗？','Three copies at half size. What dimension fits? On a Mandelbrot plot, can finitely many bounded steps decide membership?'],
    controls:[pick('mode','构造','Construction',[['三角形','Gasket'],['复迭代','Mandelbrot']]),
      ctl('depth','细分轮数','Subdivisions',1,8,5,1,'',true),
      domain(ctl('real','实部','Real part',-2,1,.5,.01),-100,100),domain(ctl('imag','虚部','Imaginary part',-1.5,1.5,.5,.01),-100,100),
      domain(ctl('iter','复迭代上限','Iteration limit',5,100,32,1,'',true),1,2000,'finite escape test up to 2000 updates')],
    duration:8,compare:['mode',1,0],inline:['count','area','dim','steps','escape'],
    fields:[['count','三角块数','Triangle copies'],['area','剩余面积','Area left','%',5],['dim','极限自相似维数','Limit dimension','',6],['steps','已算迭代','Computed'],['escape','首次越界','First escape']],
    data:(p,t,zh)=>{const a=levels(p,t);return p.mode?['—','—','—',a.escape||a.k,a.escape||(zh?'暂未逃逸':'No escape yet')]:[a.count,a.area,Math.log(3)/Math.log(2),'—','—']},
    marks:p=>{
      const n=p.mode?p.iter!:p.depth!,k=p.mode?escapeSet(p.real!,p.imag!,n).escape:1
      return [stop('start','开始','Start',0),...(k&&k<n?[stop('event',p.mode?'越过半径 2':'第一次挖空',p.mode?'Outside 2':'First cut',8*k/n)]:[]),stop('end','所选上限','Limit',8)]
    },
    frame:(p,t)=>{const a=levels(p,t);return p.mode?'k = '+(a.escape||a.k):'n = '+a.n},
    hint:['在三角形下点选层数。切到复迭代，拖空心点选参数 c。','Choose a depth below the triangles. In Mandelbrot mode drag the open parameter c.'],
    note:(p,t,zh)=>p.mode?(levels(p,t).escape?(zh?'从 0 出发，模超过 2 就能断定逃逸。':'Starting at zero, modulus above 2 proves escape.'):
      zh?'这几步还没有越界，单凭它们不能断定属于集合。':'These steps alone cannot establish membership.'):
      zh?'看无限重复的极限。放大 2 倍得到 3 份，所以 2 的维数次方等于 3。':'In the limit, doubling gives three copies, so two raised to the dimension equals three.',
    assume:['三角形每轮删中央开三角，公式只给极限集的维数。复平面底图固定测试 40 轮，标出的参数按所选上限单独算。','Remove the middle open triangle each round. The dimension belongs only to the limiting gasket. The parameter backdrop uses 40 steps. The probe uses its own limit.'],
    math:[tex`D_{\triangle}=\frac{\ln 3}{\ln 2}`,tex`z_0=0,\quad z_{k+1}=z_k^2+c`],source:'Wolfram MathWorld · Sierpiński Sieve · Mandelbrot Set',
  }),
}
