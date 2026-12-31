import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 三个类代表分别是恒等、交换末两项、按 120° 轮换。
const matrices=[
  [[1,0],[0,1]],[[1,0],[0,-1]],[[-.5,-Math.sqrt(3)/2],[Math.sqrt(3)/2,-.5]],
]
const reps=['012','021','120']
export function matrix(rep:number,c:number){
  if(rep===0)return [0,1,2].map(i=>[...reps[c]!].map(k=>Number(+k===i)))
  if(rep===1)return [[1,0,0],...matrices[c]!.map(r=>[0,...r])]
  if(rep===2)return matrices[c]!
  return [[rep===3&&c===1?-1:1]]
}
const trace=(m:number[][])=>m.reduce((s,r,i)=>s+r[i]!,0)
const size=[1,3,2]
export function characters(p:Params,t:number){
  const rep=p.rep!,current=matrix(rep,p.element!)
  const chi=size.map((_,i)=>trace(matrix(rep,i)))
  const rows=[4,3,2].map(i=>size.map((_,j)=>trace(matrix(i,j))))
  const k=Math.floor(t/2)
  const mult=rows.map(values=>values.reduce((s,x,i)=>s+(i<k?x*chi[i]!*size[i]!:0),0)/6)
  return {current,chi,mult,rows,k,value:chi[p.element!]!,dimension:current.length}
}

type Q=[number,number,number,number]
const mul=([a,b,c,d]:Q,[w,x,y,z]:Q):Q=>[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y-b*z+c*w+d*x,a*z+b*y-c*x+d*w]
const spin=(axis:number,angle:number):Q=>{
  const q:Q=[Math.cos(angle/2),0,0,0]
  q[axis+1]=Math.sin(angle/2)
  return q
}
export function turn(p:Params,t:number){
  const theta=t*p.angle!*Math.PI/(180*8)
  const half=theta/2,quarter=t*p.angle!/1440
  const c=Number.isInteger(quarter)&&quarter%2!==0?0:Math.cos(half)
  const s=Number.isInteger(quarter/2)?0:Math.sin(half)
  const eps=p.epsilon!*Math.PI/180,i=p.order===1?1:0,j=p.order===1||p.order===2?0:1
  const first=spin(i,eps),second=spin(j,eps)
  const loop=mul(mul(first,second),mul(spin(i,-eps),spin(j,-eps)))
  return {theta,c,s,x:Number.isInteger(quarter*2)&&!Number.isInteger(quarter)?0:c*c-s*s,y:2*c*s,plus:(1+c)/2,loop,ratio:2*loop[3]/(eps*eps)}
}
export const rotation:Collection={
  characters:lab({
    cue:/群表示|表示论|特征标(?:表|正交)?|不可约表示|不可约分解|置换表示|representation theory|character table|irreducible representation|group representations?/i,
    title:['群表示与特征标分解','Group representations and character tables'],
    why:['同一个置换换了一套矩阵，对角线的和一定会变吗？','Does writing a permutation with different matrices necessarily change its trace?'],
    controls:[pick('rep','表示','Representation',[['置换','Permutation'],['分块','Block'],['标准','Standard'],['符号','Sign'],['平凡','Trivial']]),
      pick('element','置换','Element',[['恒等','Identity'],['对换','Swap'],['3 循环','3-cycle']],2)],
    duration:6,compare:['rep',1,0],
    fields:[['trace','所选矩阵的迹','Selected trace'],['dim','维数','Dimension','',0],['class','特征标','Character'],['mult','重数','Multiplicities']],
    inline:['trace','class','mult'],
    data:(p,t)=>{const a=characters(p,t);return [a.value,a.dimension,a.chi.join(' , '),a.k<3?'—':a.mult.join(' , ')]},
    marks:()=>[stop('start','读矩阵','Matrix',0),stop('id','恒等类','Identity class',2),stop('swap','对换类','Transpositions',4),stop('end','3 循环类','3-cycles',6)],
    frame:(_,t,zh)=>(zh?'累加共轭类 ':'Classes added ')+Math.floor(t/2)+' / 3',
    hint:['切换置换矩阵和分块基。点一个共轭类，读迹。逐类乘以 1、3、2，再除以 6。','Change basis and select a class. Compare traces. Weight character products by 1, 3 and 2, then divide by six.'],
    note:(p,t,zh)=>t<6?(zh?'对角线相加得到迹。右边的数只加到这一类，先别把它当成重数。':'Sum the diagonal for the trace. Partial inner products are not yet multiplicities.'):
      (p.rep!<2?(zh?'平凡、符号、标准的重数是 1、0、1。维数合起来是 1 + 2 = 3。换基不改迹。':'Multiplicities are 1, 0, 1. Dimensions add to 1 + 2 = 3. A basis change preserves trace.'):
        (zh?'这次只有一种不可约表示的重数为 1。对比置换表示，可以看到同一个群有不同表示。':'Here exactly one irreducible has multiplicity one. Compare it with the permutation representation of the same group.')),
    assume:['对称群 S₃ 的复表示，这里可用实矩阵。按恒等、对换、3 循环排列，类大小为 1、3、2。重数顺序为平凡、符号、标准。','Complex representations of S₃ using real matrices. Class order identity, swap, 3-cycle with sizes 1, 3, 2. Multiplicities in trivial, sign, standard order.'],
    caption:['圈出矩阵对角元。右列按共轭类累加，3 类加完才是重数。','Circled diagonal. Right column accumulates over classes. Read multiplicities after all three.'],
    math:[tex`m_i=\frac1{6}\sum_C |C|\chi(C)\overline{\chi_i(C)}`],
    source:'Kamnitzer, Representation theory of compact groups and complex reductive groups · S₃',
  }),
  spinors:lab({
    cue:/双覆盖|旋量|李代数|SO\s*\(?3\)?\s*(?:与|和|and|vs|\/)\s*SU|SU\s*\(2\)|SO\s*\(3\)|spinors?|rotation double cover|lie algebra/i,
    title:['SO(3)、SU(2) 与李代数','SO(3), SU(2) and Lie algebras'],
    why:['空间箭头转过 360° 回到原位，跟参考臂比较的旋量也回去了吗？','The spatial arrow returns after 360°. Has the spinor returned relative to a reference arm?'],
    controls:[domain(ctl('angle','总转角','Total angle',0,1440,720,15,'°'),-1e6,1e6),
      pick('mode','演示','Mode',[['转动','Rotation'],['交换子','Commutator']]),
      pick('order','小转动顺序','Axis order',[['XY','XY'],['YX','YX'],['XX','XX']]),
      domain(ctl('epsilon','小转角 ε','Small angle',.5,60,15,.5,'°'),.0001,180)],
    duration:8,compare:p=>p.mode?{...p,order:p.order===0?1:0}:{...p,angle:p.angle===360?720:360},
    fields:[['angle','空间转角','Angle','°',4],['phase','旋量实部','Real component','',6],
      ['plus','同相出口概率','Plus port','%',5],['bracket','交换子 z 系数','Bracket z estimate','',8]],
    inline:['angle','phase','plus','bracket'],
    data:(p,t)=>{
      const a=turn(p,t)
      return p.mode?['—','—','—',a.ratio]:[t*p.angle!/8,a.c,a.plus*100,'—']
    },
    marks:p=>p.mode?[stop('start','取生成元','Generators',0),stop('loop','组成交换子','Commutator',4),stop('end','除以角度平方','Rescale',8)]:
      [stop('start','起点','Start',0),...[180,360,720].filter(d=>Math.abs(p.angle!)>d).map(d=>stop('turn'+d,d+'°',d+'°',8*d/Math.abs(p.angle!))),stop('end','终点','End',8)],
    hint:['比较空间箭头与旋量相位。另页交换小转动次序，减小角度，看归一化的 z 分量趋向哪一边。','Compare spatial direction and spinor phase. Swap small rotation axes and shrink the angle to approach a Lie bracket.'],
    note:(p,_t,zh)=>p.mode?(zh?'交换子按矩阵乘积 XYX⁻¹Y⁻¹。ε 用弧度。单位四元数的 z 分量乘 2 再除以 ε²，趋向李括号的 z 系数。':'Use the product XYX⁻¹Y⁻¹. Twice the unit quaternion z component divided by ε² in radians approaches the z coefficient of the Lie bracket.'):
      (zh?'单独测同一个自旋，整体负号看不见。只有让转动的支路和未转的参考支路干涉，才看得出相对负号。':'A global sign is invisible on a lone spin. Interference against an unrotated arm makes a relative sign observable.'),
    assume:['绕 z 轴，初态为自旋向上。理想等分同相参考臂。交换子页采用右手系，生成元为 −iσⱼ/2。','Spin up along z, z rotation with a balanced coherent reference. Right-handed generators −iσⱼ/2 for the commutator.'],
    caption:['左图是空间方向，右图是复相位。交换子页比较群乘积的小角极限。','Spatial direction and complex phase. Commutator mode compares the small-angle limit.'],
    source:'University of Rochester · SU(2)’s Double-Covering of SO(3)',
  }),
}
