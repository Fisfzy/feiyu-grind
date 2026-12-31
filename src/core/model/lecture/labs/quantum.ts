import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {electronA,hbar} from './quantum-constants.js'
import {barriers} from './quantum-tunnel.js'
const sig=(v:number)=>Number(v.toPrecision(6)).toString()
export function well(p:Params,t:number){
  const n=p.level!,L=p.length!,k=n*Math.PI,E=electronA*(k/L)**2,T=2*Math.PI*hbar/E
  const lo=Math.min(p.left!,p.right!)/100,hi=Math.max(p.left!,p.right!)/100
  const shape=(f:number)=>Math.abs(n*f-Math.round(n*f))<1e-13?0:Math.sin(k*f)
  const factor=Math.abs(t-1)<1e-12||Math.abs(t-3)<1e-12?0:Math.cos(Math.PI*t/2)
  const density=(f:number)=>2*shape(f)**2/L,real=(f:number)=>Math.sqrt(2/L)*shape(f)*factor
  // 展开 1−sinc 避免靠近节点的小区间出现相消损失。
  const w=hi-lo,z=k*w,sinc=Math.abs(z)<.001?1-z*z/6+z**4/120:Math.sin(z)/z
  const base=z<.001?z*z*(1/6-z*z/120+z**4/5040):1-sinc
  const probability=w*(base+2*sinc*shape((hi+lo)/2)**2)
  return {L,n,lo,hi,E,T,elapsed:T*t/4,probability,real,density,factor}
}
export function gaussian(p:Params,t:number){
  const s=p.sigma!,k=p.k!,dt=p.span!*t/4,dk=1/(2*s),ts=hbar*s*s/electronA
  const x=2*electronA*k*dt/hbar,dx=s*Math.hypot(1,dt/ts),product=dx*dk
  const curve=(v:number,sigma:number)=>Math.exp(-.5*(v/sigma)**2)/(Math.sqrt(2*Math.PI)*sigma)
  return {x,k,dt,dx,dk,product,ts,position:(v:number)=>curve(v-x,dx),momentum:(v:number)=>curve(v-k,dk)}
}
const cos2=(deg:number)=>Math.abs(deg%360)===180?0:Math.cos((deg%360)*Math.PI/360)**2
export function stern(p:Params){
  const mode=p.keep!,a=p.angle!,b=p.final!,bare=cos2(b)
  const first=mode===0?1:cos2(a),last=mode===0?bare:cos2(b-a)
  const up=mode===3?0:first,down=mode===2?0:1-first,alive=up+down
  const plusA=up*last,plusB=down*(1-last),minusA=up*(1-last),minusB=down*last
  return {mode,a,b,first,last,up,down,alive,plusA,plusB,minusA,minusB,plus:plusA+plusB,minus:minusA+minusB,bare}
}
const spinNote=(p:Params,_t:number,zh:boolean)=>{
  const a=stern(p)
  if(!a.mode)return zh?'中间不测，末端只看它和最初方向的夹角。':'Without the middle measurement only the angle to the preparation matters.'
  if(!a.alive)return zh?'保留的支路没有粒子到达，末端两边都没有计数。':'The selected branch is empty. Neither final detector receives particles.'
  if(p.angle!%180===0)return zh?'两次测量的轴重合或相反，第一道就只走一支。':'The first two axes coincide or oppose each other. Only one branch is populated.'
  return zh?'每支送进末端时，都按刚才测到的方向重新投影。两支分开测，末端把概率相加。':'Each measured branch projects from its new spin state. Separate detections add as probabilities.'
}
export const models:Collection={
  boxwell:lab({
    title:['一维无限深势阱','Infinite square well'],
    cue:/无限深势阱|一维势阱|方势阱|箱中粒子|粒子在盒子里|^量子势阱$|infinite (?:square |potential )?well|particle in (?:a |the )?box/i,
    why:['把波函数实部放到整条变成 0 的时刻，这一刻还能在阱里找到电子吗？','At an instant when the real part of the wavefunction is zero everywhere, can you still detect the electron in the well?'],
    controls:[domain(ctl('length','阱宽','Well width',.2,4,1,.1,'nm'),.001,1e6,'positive ideal well length in nm'),
      domain(ctl('level','能级序号 n','Level n',1,10,2,1,'',true),1,10000,'positive integer eigenstate label'),
      ctl('left','区间端点 A','End A',0,100,45,1,'%'),ctl('right','区间端点 B','End B',0,100,55,1,'%')],
    duration:4,compare:['level',1,2],
    inline:['chance','energy'],
    fields:[['chance','选区内概率','Interval probability','%'],['energy','能量','Energy','eV'],['middle','中央概率密度','Density at center','nm⁻¹'],['nodes','内部节点','Interior nodes'],['time','演化时间','Time','fs']],
    data:(p,t)=>{const a=well(p,t);return [sig(a.probability*100),sig(a.E),sig(a.density(.5)),a.n-1,sig(a.elapsed)]},
    marks:()=>[stop('zero','初始相位','Initial phase',0),stop('quarter','实部为 0','Real part zero',1),stop('half','实部反号','Sign reversal',2),stop('end','1 个周期','One period',4)],
    frame:(p,t)=>sig(well(p,t).elapsed)+' fs',
    hint:['拖上下两条曲线共用的区间边界。换能级，看阱中央附近的概率。','Drag either interval edge. Change energy level and compare the central interval.'],
    note:['电子处于一个定态。相位在走，概率密度保持原样。能找到它的概率要把密度在区间里加起来。','One stationary state changes phase while its probability density stays fixed. Integrate density across an interval for its detection probability.'],
    assume:['一维无限高硬壁，非相对论电子，取单一能量本征态。端点按阱宽百分比输入，区间概率用解析积分。','Infinite hard walls, one nonrelativistic electron in a single energy eigenstate. Endpoints in percent of length. Analytic interval integral.'],
    caption:['实部和密度各用自己的纵轴。进度走 1 个相位周期。高能级只放大局部。','Separate vertical scales. One phase cycle. High levels use a local zoom.'],
    math:[tex`E_n=\frac{\hbar^2\pi^2 n^2}{2mL^2},\quad n=1,2,\ldots`,tex`\psi=\sqrt{2/L}\sin(n\pi x/L)e^{-iE_nt/\hbar}`,tex`P(a,b)=\int_a^b|\psi|^2\,dx`],
    source:'OpenStax University Physics 3, 7.4 · Particle in a box. NIST CODATA 2022.',
  }),
  ...barriers,
  packet:lab({
    title:['高斯波包与不确定性原理','Gaussian wave packet and uncertainty'],
    cue:/^(?:讲讲)?波包(?:怎么回事)?$|波包.{0,6}(?:不确定|测不准|Δx)|高斯波包|不确定性原理|^uncertainty principle$|测不准原理|位置与动量|海森堡不确定|gaussian wave ?packet|heisenberg uncertainty|position.momentum uncertainty/i,
    why:['把电子起初的位置分布压窄一半，动量分布也能一起压窄吗？','Can you halve the initial position spread of an electron and halve its momentum spread too?'],
    controls:[domain(ctl('sigma','初始位置标准差','Initial position spread',.25,4,1,.05,'nm'),.001,1e6,'positive initial Gaussian spread'),
      domain(ctl('k','中心波数','Central wavenumber',-4,4,0,.1,'nm⁻¹'),-1e5,1e5,'signed central momentum divided by ħ'),
      domain(ctl('span','观察时长','Observation time',1,100,20,1,'fs'),0,1e9,'forward time in fs')],
    duration:4,primary:'sigma',compare:p=>({...p,sigma:p.sigma!>=.002?p.sigma!/2:p.sigma!*2}),
    inline:['spread','momentum','product','center'],
    fields:[['spread','位置标准差','Position σ','nm'],['momentum','动量标准差除以 ħ','Momentum σ / ħ','nm⁻¹'],['product','不确定度积除以 ħ','Product / ħ'],['center','平均位置','Mean position','nm'],['time','演化时间','Time','fs']],
    data:(p,t)=>{const a=gaussian(p,t);return [a.dx,a.dk,a.product,a.x,a.dt].map(sig)},
    marks:p=>{const {ts}=gaussian(p,0)
      return [stop('start','初态','Prepared',0),...(ts<p.span!?[stop('wide','位置方差翻倍','Variance doubles',4*ts/p.span!)]:[]),stop('end','观察结束','End',4)]},
    frame:(p,t)=>sig(gaussian(p,t).dt)+' fs',
    hint:['拖蓝色的初始半宽标记。看橙色动量分布怎样变，再让波包自由演化。','Drag the blue initial σ marker. Watch momentum respond, then let the packet evolve freely.'],
    note:['初态越窄，动量分布越宽。自由演化中动量分布不变，位置分布一般会展开。这里没加任何仪器误差。','Narrower preparation broadens momentum. Free evolution preserves momentum probabilities while position spreads. No measurement noise was added.'],
    assume:['一维自由电子，非相对论薛定谔方程，初始为无啁啾的最小不确定度高斯波包。宽度指标准差，动量轴用 p/ħ。','Free nonrelativistic electron in 1D. Unchirped minimum-uncertainty initial Gaussian. Spreads are standard deviations. Momentum is shown as p/ħ.'],
    caption:['两幅横轴分别相对各自均值。虚线是初态，纵轴为各自的概率密度。','Axes are relative to each mean. Dashed initial shape. Vertical axes show probability density in each variable.'],
    math:[tex`\Delta p=\hbar/(2\sigma),\quad\langle x\rangle=\hbar k_0t/m`,tex`\Delta x=\sigma\sqrt{1+(\hbar t/2m\sigma^2)^2}`],
    source:'OpenStax University Physics 3, 7.2. Reed College, Gaussian Wavepackets. NIST CODATA 2022.',
  }),
  spinpath:lab({
    title:['斯特恩–盖拉赫与连续测量','Stern–Gerlach spin measurements'],
    cue:/[斯施]特恩.{0,3}[盖格]拉赫|自旋(?:的)?连续测量|连续测量自旋|stern[- ]gerlach|successive spin measurement/i,
    why:['先选出自旋向上的粒子，中间改测横向，两路都保留。末端再测上下，还会全向上吗？','Prepare spin up, measure sideways and keep both outcomes. Does a final vertical measurement still give only up?'],
    controls:[domain(ctl('angle','中间轴','Middle axis',-180,180,90,5,'°'),-1e7,1e7,'coplanar spin axis angle'),
      domain(ctl('final','末端轴','Final axis',-180,180,0,5,'°'),-1e7,1e7,'coplanar spin axis angle'),
      pick('keep','中间测量','Middle measurement',[['不测','Bypass'],['两路','Both'],['只留 +','Only +'],['只留 −','Only −']],1)],
    duration:2,compare:['keep',0,1],
    inline:['plus'],
    fields:[['plus','末端 + 占入射','Final + of input','%',5],['minus','末端 − 占入射','Final − of input','%',5],['middle','保留下来','Kept','%',5],['lost','挡住','Blocked','%',5]],
    data:p=>{const a=stern(p);return [a.plus,a.minus,a.alive,1-a.alive].map(v=>100*v)},
    marks:()=>[stop('prepare','已选 +z','Prepare +z',0),stop('split','中间一步','Middle',1),stop('end','再测','Measure again',2)],
    frame:(_,t,zh)=>(zh?['选出 +z','中间一步','末端测量']:['Prepare +z','Middle','Final'])[Math.floor(t)]!,
    forecast:{direct:true,at:'end',label:'末端 + 占最初总数',en:'Final + as share of input',unit:'%',
      scale:()=>({min:0,max:100,start:0,step:1}),read:p=>100*stern(p).plus,explain:spinNote},
    given:(p,zh)=>'+z → '+(zh?['不测','两路','只留 +','只留 −']:['Bypass','Both','Only +','Only −'])[p.keep!]+' '+(p.keep?p.angle+'°':'')+' → '+p.final+'°',
    hint:['切换中间测量。先去掉，再留两路，再只留一路。分母一直是最初进入的总数。','Bypass, keep both or select a branch. Every percentage uses the original input.'],
    note:spinNote,feedback:spinNote,
    assume:['理想自旋 1/2，初态为 +z。共面测量轴，射束分开并记录结果，分别再测，不作相干合束。','Ideal spin 1/2, initially +z. Coplanar axes. Recorded branches are measured separately, without coherent recombination.'],
    caption:['分支宽度示意概率，百分比按全部入射粒子算。','Branch widths suggest probabilities. Percentages use the whole incoming beam.'],
    math:[tex`P(+_{\bf b}\mid+_{\bf a})=\cos^2(\theta_{ab}/2)`,tex`P(+)=\sum_{\rm kept}P(j)\,P(+\mid j)`],
    source:'OpenStax University Physics 3, 8.3. UNM Physics 330, lecture 12 · Successive Stern–Gerlach measurements.',
  }),
}
