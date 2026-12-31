import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import type { Params } from './lab-kit.js'
import { clamp,ctl,fmt,lab,stop,tex } from './lab-kit.js'

export function pitch(p:Params,t:number){
  const low=p.base!,ratio=2**(p.steps!/12),high=low*ratio
  // 两行用同一个时间窗，至少能看到 1 个周期，最高频时避免细到读不清。
  const span=Math.min(12/Math.max(low,high),Math.max(.012,1/Math.min(low,high)))
  const seconds=clamp(t/5)*span
  return {low,high,span,ratio,difference:high-low,seconds,turns:[low*seconds,high*seconds] as const}
}
export function beat(p:Params,t:number){
  const low=p.fork!,diff=p.gap!,high=low+diff,seconds=clamp(t/6)
  // 跟着第一个音叉转，保留两者的相位差。取模后相位从 0 重新计。
  const phase=2*Math.PI*((seconds*diff)%1)
  const height=2*Math.abs(Math.cos(phase/2))
  return {low,high,diff,seconds,phase,height:height<1e-12?0:height}
}
export function beatMarks(p:Params){
  const d=p.gap!,marks=[stop('begin','开始','Start',0)]
  if(d>=.5) marks.push(stop('trough','第一次抵消','First cancellation',3/d))
  if(d>=1) marks.push(stop('peak','再次同相','In phase again',6/d))
  if(d!==.5&&d!==1) marks.push(stop('end','1 s','1 s',6))
  return marks
}
function gcd(a:number,b:number):number{return b===0?a:gcd(b,a%b)}
export function cross(p:Params,t:number){
  const outer=p.outer!,inner=p.inner!,together=gcd(outer,inner),grid=outer*inner/together
  const a=grid/outer,b=grid/inner,part=clamp(t/6),edge=part*grid
  // 一圈取 [0,1)。格子坐标用整数，所以最后一格之后不会把下一圈的 0 再数一次。
  const hits=Array.from({length:grid},(_,k)=>({k,one:k%a===0,two:k%b===0,reached:k<=edge+1e-10}))
    .filter(r=>r.one||r.two)
  const past=hits.filter(r=>r.reached)
  return {outer,inner,grid,part,hits,together,one:past.filter(r=>r.one).length,two:past.filter(r=>r.two).length,
    count:past.filter(r=>r.one&&r.two).length}
}
export const models:Collection={
  temperament:lab({
    title:['十二平均律与频率','Equal temperament and frequency'],
    cue:/十二平均律|半音.{0,8}(赫兹|频率)|(?:赫兹|频率).{0,6}半音|equal temperament|semitone.{0,8}frequen/i,
    why:['同样升高 1 个半音，增加的赫兹数也一样吗？','Does one semitone always add the same number of hertz?'],
    controls: [
      domain(ctl('base','起始频率','Starting frequency',110,440,220,5,'Hz'),27.5,2000,'positive reference frequency in Hz'),
      domain(ctl('steps','移动的半音数','Semitone shift',-12,12,1,1,'',true),-12,12,'whole semitones within one octave of the reference'),
    ],
    compare:['base',220,440],duration:5,frame:(p,t)=>fmt(1000*pitch(p,t).seconds,2)+' ms',
    fields:[['high','移调后','New frequency','Hz',3],['difference','频率变化','Change','Hz',3],['ratio','频率比','Ratio','',6],['cycles','上图周期数','Upper cycles'],['more','下图周期数','Lower cycles']],
    inline:['high','difference','ratio'],
    data:(p,t)=>{const a=pitch(p,t);return [a.high,a.difference,a.ratio,...a.turns]},
    marks:p=>{
      const {span,high,low}=pitch(p,0),end=fmt(span*1000,3)+' ms'
      return [stop('faster','下图走完 1 周期','Lower wave completes 1 cycle',Math.min(5,5/(span*high))),
        ...(p.steps?[stop('slower','上图走完 1 周期','Upper wave completes 1 cycle',Math.min(5,5/(span*low)))]:[]),
        stop('end',end,end,5)].sort((a,b)=>a.t-b.t)
    },
    hint:['拖动下面的圆点改半音数。再按对比，换一个起始频率，看两条波各多走了几圈。','Move the dot to change semitones. Compare two starting frequencies and count cycles in each wave.'],
    note:['每升 1 个半音都乘同一个数。起点越高，同样上升 1 个半音增加的 Hz 越多。','Every semitone uses the same multiplier. A higher starting frequency gives a larger increase in hertz.'],
    assume:['只看十二平均律。两条正弦波同一时刻从 0 开始，振幅相同。横轴是同一段时间，慢放，无声。','Twelve-tone equal temperament only. Sine waves start together at zero with equal amplitudes. Shared time window, slowed and silent.'],
    caption:['按横轴的毫秒数慢放 · 无声','Time in ms · slowed and silent'],
    source:'UNSW Music Acoustics · Note names, MIDI numbers and frequencies',
    math:[tex`f_n=f_0\,2^{n/12}`,tex`y=\sin(2\pi ft)`],
  }),
  beats:lab({
    title:['两支音叉的拍频','Beats between tuning forks'],
    cue:/拍频|音叉.{0,5}(?:差频|拍音)|beats between tuning forks|acoustic beats|beat frequency/i,
    why:['两支音叉各自都没变弱，合起来怎么会忽强忽弱？','Why can the sum fade while both tuning forks stay steady?'],
    controls: [
      domain(ctl('fork','第 1 支音叉','First fork',200,500,440,1,'Hz'),20,2000,'positive frequency in Hz'),
      domain(ctl('gap','第 2 支高出','Second fork above first',0,8,2,.5,'Hz'),0,20,'a small, nonnegative difference in Hz'),
    ],
    compare:['gap',0,2],duration:6,frame:(p,t)=>fmt(beat(p,t).seconds)+' s',marks:beatMarks,art:['music/fork'],
    fields:[['amplitude','合成振幅','Combined amplitude','',3],['hz','拍频','Beat frequency','Hz'],['phase','相位差','Relative phase','°',2],['other','第 2 支音叉','Second fork','Hz']],
    inline:['amplitude','other','hz'],
    data:(p,t)=>{const a=beat(p,t);return [a.height,a.diff,a.phase*180/Math.PI,a.high]},
    hint:['拖动曲线上的圆点。在谷底看看两支箭头各朝哪儿。把频差调到 0 试试。','Drag the envelope dot to a dip. Which way do the arrows point? Now set the gap to zero.'],
    note:['2 支音叉各自振幅不变。箭头相反时互相抵消，同向时叠加。两次最强之间，较快的一支正好多转了 1 圈。','Each fork stays steady. Opposite arrows cancel, aligned ones add. The faster fork gains one full turn between successive maxima.'],
    assume:['同一点的两路理想正弦信号，振幅各为 1，起初同相，无衰减。箭头跟随第 1 支一起转，曲线表示合成振幅，不表示响度。频差为 0 时不出现拍。','Ideal sinusoids observed at one point, unit amplitude, initially in phase and undamped. Arrows in the first fork’s rotating frame. The curve shows amplitude, not perceived loudness. Equal frequencies give no beats.'],
    caption:['跟着第 1 支一起转 · 无声','Frame of the first fork · silent'],
    source:'OpenStax University Physics Volume 1 · 17.6 Beats',
    math:[tex`f_{\rm beat}=|f_2-f_1|`,tex`A(t)=2|\cos(\pi\,\Delta f\,t)|`],
  }),
  polyrhythm:lab({
    title:['交叉节奏与重合点','Polyrhythm and shared attacks'],
    cue:/交叉节奏|复节奏|多重节奏|节奏.{0,6}(?:重合点|几次同时)|polyrhythm|cross[- ]rhythm/i,
    why:['一圈里有 4 下和 6 下，除了开头还会碰上吗？','With 4 against 6, will both layers strike together again before the next lap?'],
    controls: [
      domain(ctl('outer','外圈每圈几下','Outer hits per lap',2,8,4,1,'',true),1,16,'whole pulses per cycle'),
      domain(ctl('inner','内圈每圈几下','Inner hits per lap',2,8,6,1,'',true),1,16,'whole pulses per cycle'),
    ],
    compare:['inner',6,5],duration:6,
    fields:[['count','同时敲了几次','Shared attacks'],['outer','外圈已敲','Outer so far'],['inner','内圈已敲','Inner so far'],['grid','一圈分几格','Grid divisions']],
    inline:['count','outer','inner'],frame:(p,t,z)=>fmt(100*cross(p,t).part,1)+(z?'% 圈':'% of lap'),
    data:(p,t)=>{const a=cross(p,t);return [a.count,a.one,a.two,a.grid]},
    marks:p=>[stop('first','第 1 下','First attack',0),
      stop('next','下次敲击','Next attack',6/Math.max(p.inner!,p.outer!)),
      stop('end','完整 1 圈','Full lap',6)],
    hint:['拖动指针。外圈用实心圆，内圈用空心方块。两边同时敲时，中间连一小段线。','Drag the hand. Dots mark outer attacks, squares mark inner ones. A bridge joins simultaneous hits.'],
    note:['两层各自等分同一圈。恰好对齐的次数等于两个数的最大公因数。起点算 1 次，终点是下一圈的起点。','Divide one lap evenly on each ring. Shared attacks equal the greatest common divisor. Include the start and exclude the next lap.'],
    assume:['两层同起，周期相同，各自等分。每一圈只数左闭右开区间内的敲击。指针用时只为演示，不指定曲速。','Both layers start together. Equal subdivisions of one shared cycle. Count the start once and exclude the end. Display speed is arbitrary.'],
    caption:['从起点数到下一圈之前 · 无声','Start included, next lap excluded · silent'],
    math:[tex`L=\operatorname{lcm}(a,b)`,tex`N=\gcd(a,b)`],
    source:'Journal of Music Theory Pedagogy · Cycling Through Polyrhythms',
    given:(_,z)=>z?'两圈同时起步，各自均匀地敲。':'Start together. Space the hits evenly on each ring.',
    forecast:{at:'end',label:'重合次数',en:'Shared attacks',unit:'',scale:p=>({min:0,max:Math.max(8,p.outer!,p.inner!),start:0,step:1}),
      read:(p,t)=>cross(p,t).count,explain:(p,t,z)=>{
        const {outer,inner,count}=cross(p,t)
        if(count===1)return z?'除了起点，外圈的圆和内圈的方块都没对齐。':'Only the first outer dot lines up with an inner square.'
        return z?`走过 ${outer/count} 个外圈间隔，正好是 ${inner/count} 个内圈间隔，两边又对齐了。回到起点算下一圈。`:
          `Split the lap into ${count} equal parts. Each has ${outer/count} outer and ${inner/count} inner hits, aligned only at its start.`
      }},
  }),
}
