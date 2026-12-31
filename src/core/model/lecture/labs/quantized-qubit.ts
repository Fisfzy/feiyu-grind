import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

const rad=Math.PI/180
const trig=(n:number)=>Math.abs(n)<1e-14?0:n
export function spinVector(p:Params,t:number){
  const dt=t*p.span!/8,θ=p.tilt!*rad,φ=p.phase!*rad+2*Math.PI*((p.turns!*t/8)%1)
  const transverse=trig(Math.sin(θ))*(p.ideal?1:Math.exp(-dt/p.t2!))
  const x=transverse*trig(Math.cos(φ)),y=transverse*trig(Math.sin(φ)),z=trig(Math.cos(θ))
  const chance=(1+[z,x,y][p.axis!]!)/2,rng=draws(p.seed!)
  const result=rng()<chance?1:-1
  return {dt,θ,φ,x,y,z,chance,result,length:Math.hypot(x,y,z),purity:(1+x*x+y*y+z*z)/2}
}
// 单态加白噪声。先算四个联合分布，再把右侧结果求和，不能从另一端事后筛选来推断本地计数。
export function chsh(p:Params,t:number){
  const u=p.angle!*t/8,v=p.visibility!/100
  const pairs=[[0,u],[0,-u],[90,u],[90,-u]].map(([a,b])=>{
    const corr=-v*trig(Math.cos((a!-b!)*rad)),same=(1+corr)/4,diff=(1-corr)/4
    return {a:a!,b:b!,corr,pp:same,pn:diff,np:diff,nn:same}
  })
  const S=pairs.reduce((sum,q,j)=>sum+(j===3?-1:1)*q.corr,0)
  return {u,S,pairs,selected:pairs[p.setting!]!}
}
export const information:Collection={
  bloch:lab({
    cue:/量子比特|布洛赫球|Bloch\s*球|布洛赫矢量|退相干|退相位|\bqubits?\b|Bloch (?:sphere|vector)|decoherence|dephasing/i,
    title:['量子比特、Bloch 球与退相干','Qubit, Bloch sphere and dephasing'],
    why:['把量子比特制成等幅叠加。按 z 轴测一次，会同时拿到两个结果吗？','Prepare an equal superposition. Does one z measurement give both outcomes?'],
    controls:[ctl('tilt','初始极角','Polar angle',0,180,90,1,'°'),ctl('phase','初始方位角','Azimuth',-180,180,0,1,'°'),
      domain(ctl('turns','总进动圈数','Turns',-3,3,1,.125),-1e6,1e6),
      domain(ctl('span','总时长','Duration',.1,20,4,.1,'μs'),1e-6,1e12),
      domain(ctl('t2','退相干时间 T₂','Dephasing T₂',.1,20,2,.1,'μs'),1e-9,1e15),
      pick('ideal','相位噪声','Noise',[['纯退相位','Dephasing'],['无噪声','Ideal']]),
      pick('axis','测量轴','Measure along',[['z','z'],['x','x'],['y','y']]),
      domain(ctl('seed','单次读数种子','Shot seed',1,1000,30,1,'',true),0,4294967295)],
    duration:8,compare:['ideal',1,0],
    fields:[['chance','读到 + 的概率','Probability of +','%',5],['outcome','测一次','One shot'],['length','向量长度','Vector length','',6],['purity','纯度','Purity','',6]],
    data:(p,t)=>{const a=spinVector(p,t);return [100*a.chance,a.result>0?'+1':'−1',a.length,a.purity]},
    marks:()=>[stop('start','制备','Prepare',0),stop('quarter','时长 1/4','Quarter time',2),stop('half','过半','Half time',4),stop('end','末帧','End',8)],
    frame:(p,t)=>digits(spinVector(p,t).dt,5)+' μs',
    hint:['切换测量轴，再换一次制备的种子。拖虚线初始方向，比较相位噪声开关。','Switch axis and seed for a fresh preparation. Drag initial orientation and compare with noise off.'],
    note:(_p,_t,zh)=>zh?'每个时刻都从相同的初态重新制备，测一次只留一个符号。纯退相位让横向分量变短，z 分量保持不变。':'Each time uses a fresh preparation. One shot gives one sign. Dephasing shortens the transverse components but leaves z fixed.',
    assume:['单比特绕 z 匀速进动，指数纯退相位，无能量弛豫。固定随机数用于重放。只模拟末端测量，不连续测同一个粒子。','One qubit precessing about z, exponential pure dephasing, no relaxation. Seeded terminal measurement on a fresh state at each time.'],
    caption:['蓝箭头投影到 xz 和 xy 面。橙色虚线是初始角度旋钮。','Blue projects on xz and xy. Orange dials set initial angles.'],
    math:[tex`x+iy=\sin\theta\,e^{-t/T_2+i\phi},\quad z=\cos\theta`,
      tex`P(+_{\mathbf n})=(1+\mathbf n\cdot\mathbf r)/2`,tex`{\rm Tr}\,\rho^2=(1+|\mathbf r|^2)/2`],
    source:'IBM Quantum · Bloch sphere · Maryland NMR, transverse relaxation',
    inline:['outcome','chance'],
  }),
  bellpair:lab({
    cue:/贝尔不等式|贝尔实验|量子纠缠|纠缠态|超光速通信|无信号定理|Bell.?s? inequalit|CHSH|quantum entanglement|no.signall?ing/i,
    title:['量子纠缠与贝尔不等式','Quantum entanglement and the CHSH inequality'],
    why:['右边换了测量方向，两边一起看的结果会变。只看左边的人能读出右边选了什么吗？','Changing the right axis changes joint results. Can the left side alone read the right choice?'],
    controls:[ctl('angle','右端最终夹角','Final right angle',0,180,45,1,'°'),ctl('visibility','单态占比','Singlet fraction',0,100,100,1,'%'),
      pick('setting','选一对方向','Pair',[['AB','AB'],['AB′','AB′'],['A′B','A′B'],['A′B′','A′B′']])],
    duration:8,compare:['visibility',60,100],
    fields:[['score','CHSH 绝对值','Absolute CHSH','',6],['correlation','这对方向的相关','Pair correlation','',6],
      ['local','只看左边的 +','Left + alone','%',5],['post','右边为 + 时左边为 +','Left + given right +','%',5]],
    data:(p,t)=>{const a=chsh(p,t),j=a.selected;return [Math.abs(a.S),j.corr,100*(j.pp+j.pn),100*j.pp/(j.pp+j.np)]},
    marks:p=>[stop('start','同轴 B 与 B′','B and B′ aligned',0),
      ...(p.angle!>45?[stop('max','夹角 45°','45°',360/p.angle!)]:[]),stop('end','设定角','Target',8)],
    frame:(p,t)=>digits(chsh(p,t).u,4)+'°',
    hint:['拖右边的轴，点 AB、AB′、A′B 或 A′B′。比较四格里的数和左边 + 的行和。','Drag the right axis and select AB, AB′, A′B or A′B′. Compare the four cells with the left + row sum.'],
    note:(_p,_t,zh)=>zh?'按右边的结果筛选，要先收到对方的记录。把右边两列相加，左边拿到 + 的概率始终是 50%。':'Postselection requires the right record. Sum over both columns and the left probability stays at 50%.',
    assume:['自旋单态与白噪声混合。A、A′ 取 0°、90°，B、B′ 取 ±θ，均在同一平面。显示理论期望。局域隐变量的 CHSH 上限为 2。','Spin singlet plus white noise. Coplanar angles 0°, 90°, ±θ. Theoretical expectations. Local hidden-variable CHSH bound 2.'],
    math:[tex`E=-v\cos(a-b),\quad P(s,t)=(1+stE)/4`,
      tex`S=E_{AB}+E_{AB'}+E_{A'B}-E_{A'B'}`,tex`P_A(+)=P_{++}+P_{+-}=1/2`],
    source:'IBM Quantum documentation, CHSH inequality · singlet marginals by summing the displayed joint law',
    inline:['score','local'],
  }),
}
