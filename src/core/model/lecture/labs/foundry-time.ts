import { domain,niceTop } from '../physics/controls.js'
import { ctl, fmt, lab, type Params,stop, tex } from './lab-kit.js'

/** 单个集总 RC 段，作为长度缩放的极简对照。Ω × fF = 0.001 ps。 */
export function wireAt(p:Params,t:number,factor=1) {
  const length=p.length!*factor, squares=length/p.width!
  const rw=p.sheet!*squares,cw=p.density!*length
  const r=p.driver!+rw,c=p.load!+cw,tau=r*c/1000
  return {length,squares,rw,cw,r,c,tau,half:tau*Math.LN2,
    value:-p.vdd!*Math.expm1(-Math.max(0,t)/tau),current:1000*p.vdd!/r*Math.exp(-Math.max(0,t)/tau)}
}
/** 半长导线的时间常数已知，横轴容得下 2 倍、4 倍两种猜法。 */
export function wireHorizon(p:Params) {
  const base=wireAt(p,0,.5).tau*9
  const d=10**Math.floor(Math.log10(base))
  return Math.ceil(base/d)*d
}
const wireStory=(p:Params,_:number,zh:boolean)=>{
  const a=wireAt(p,0),b=wireAt(p,0,.5),k=fmt(a.tau/b.tau)
  return zh?`线长翻倍，线阻和线电容都翻倍。${p.driver||p.load?'算上不变的驱动电阻和负载，':'这里没有额外驱动电阻和负载，'}升到电源一半用时变为 ${k} 倍。`:
    `Doubling length doubles both wire R and wire C. With the same driver and load, half-rise time scales by ${k}×.`
}
export const wirelag=lab({
  title:['片上互连与 RC 延迟','On-chip RC wire delay'],
  cue:/互连线?(?:延迟|延时|时延)|线长.{0,12}(?:芯片|片上|互连).{0,8}(?:延迟|延时)|(?:芯片|片上|金属线|集成电路|互连线|布线|片内).{0,10}(?:线长|互连|走线).{0,12}(?:快|慢|多久|等|翻倍|加倍)|互连.{0,12}(?:延迟|时延|寄生|RC)|(?:片上|芯片|金属线|走线).{0,14}(?:RC|线长|线宽|布线延[时迟]|互连延[时迟]|信号延[时迟])|(?:RC|寄生).{0,10}互连|(?:on.chip|interconnect|wire|metal line).{0,14}(?:RC|delay|latency|parasitic)|rc (?:wire|interconnect)/i,
  why:['把线拉到 2 倍长，收到半高信号要等 2 倍久吗？','If a wire doubles in length, does its half-rise time double?'],
  controls:[domain(ctl('length','线长','Wire length',100,2000,1000,50,'µm'),1,50000),
    domain(ctl('width','线宽','Width',.05,2,.5,.05,'µm'),.01,100),
    domain(ctl('sheet','方块电阻','Sheet resistance',.01,.5,.1,.01,'Ω/□'),.001,1e3),
    domain(ctl('density','单位长度电容','Capacitance per length',.05,.6,.2,.01,'fF/µm'),.001,100),
    domain(ctl('driver','驱动电阻','Source R',0,600,0,10,'Ω'),0,1e6),
    domain(ctl('load','负载电容','Load C',0,400,0,5,'fF'),0,1e6),
    domain(ctl('vdd','阶跃电压','Step',.5,3.3,1,.1,'V'),.05,20)],
  fields:[['half','升到一半用时','50% delay','ps',4],['voltage','收端电压','Far end','V',4],
    ['rw','线阻','Wire R','Ω'],['cw','线电容','Wire C','fF'],['tau','时间常数','Time constant','ps',4],
    ['factor','相对半长用时','Delay / half-length delay','×',4],['current','流入电流','Charging current','mA',5]],
  inline:['half','voltage','rw','cw','factor'],
  data:(p,t)=>{const a=wireAt(p,t);return [a.half,a.value,a.rw,a.cw,a.tau,a.tau/wireAt(p,t,.5).tau,a.current]},
  compare:p=>({...p,length:p.length!>=2?p.length!/2:p.length!*2}),
  duration:wireHorizon,sharedEnd:true,frame:(_,t)=>fmt(t,4)+' ps',
  marks:p=>[stop('step','送出阶跃','Step',0),stop('short','半长线过半','Short 50%',wireAt(p,0,.5).half),
    stop('half','本线过半','Full 50%',wireAt(p,0).half),stop('tau','时间常数','One τ',wireAt(p,0).tau)],
  hint:['拖动金属线右端。虚线是同条件下半长的线。','Drag the wire end. The dashed curve is for half this length under the same conditions.'],
  note:wireStory,
  assume:['理想阶跃，单段集总 RC，全部电容集中在末端，单位长度电容给定。忽略电感、漏电和耦合。用来比较趋势，实际长线要按分布参数求解。',
    'Ideal step into a single lumped RC. All C at the far end, fixed C per length. No inductance, leakage or coupling. For scaling only. Long wires need a distributed model.'],
  caption:['单段集总近似。线宽和线长分别缩放。','Lumped model. Length and width scaled separately.'],
  given:(p,zh)=>zh?`${p.length!/2} µm 时过半用 ${fmt(wireAt(p,0,.5).half,2)} ps。${p.driver||p.load?`驱动 ${p.driver} Ω，负载 ${p.load} fF。`:'只计线阻和线电容。'}`:
    `At ${p.length!/2} µm the delay was ${fmt(wireAt(p,0,.5).half,2)} ps. Driver ${p.driver} Ω, load ${p.load} fF.`,
  math:[tex`R_w=R_\square\frac Lw,\quad C_w=c'L`,
    tex`\tau=(R_d+R_w)(C_L+C_w),\quad t_{50}=\tau\ln 2`,
    tex`V_o=V_{DD}(1-e^{-t/\tau})`],
  source:'University of Michigan EECS 427, Lecture 3 · Lumped and distributed interconnect models · https://www.eecs.umich.edu/courses/eecs427/w07/lecture3.pdf',
  forecast:{at:'half',direct:true,label:'到半高的时刻',en:'Half-rise time',unit:'ps',
    scale:p=>({min:0,max:wireHorizon(p),start:0,step:wireHorizon(p)/400}),
    read:p=>wireAt(p,0).half,explain:wireStory},
})

// 同一发射沿置 0，偏斜 = 接收时钟到达时刻 − 发射时钟到达时刻。快慢路径都包含 clk→Q。
// 抵消十进制输入相加时的浮点尾差，不能让刚好卡在边界的值变成微小负裕量。
const timingRound=(d:number,ref:number)=>Math.abs(d)<=8*Number.EPSILON*ref?0:d
export function margins(p:Params) {
  const {period:T=0,skew:s=0,early:a=0,late:b=0,setup:u=0,hold:h=0}=p
  const protect=s+h,deadline=T+s-u
  const hold=timingRound(a-protect,Math.abs(s)+a+h)
  const setup=timingRound(deadline-b,Math.abs(s)+T+u+b)
  return {protect,deadline,hold,setup,first:s,next:T+s,minPeriod:Math.max(0,b+u-s)}
}
export const earlyWindow=(p:Params)=>niceTop(Math.max(2*p.early!,3*Math.abs(p.skew!),4*p.hold!,.01))
export const timingEnd=(p:Params)=>Math.max(p.late!,margins(p).next,margins(p).protect,p.period!)*1.1
const check=(p:Params,zh:boolean)=>p.early!>p.late!?
  [zh?'最早变化不能晚于最晚稳定。两者从同一发射沿起算。':'Earliest change cannot be later than final settling. Both are measured from launch.']:[]
const timingNote=(p:Params,_:number,zh:boolean)=>{
  const a=margins(p)
  return zh?`保持看同一沿。最早变化 ${fmt(p.early!,5)} ns，保护到 ${fmt(a.protect,5)} ns，${a.hold<0?'差':'余'} ${fmt(Math.abs(a.hold),5)} ns。改周期只移动下一沿。`:
    `Hold checks the same edge. Earliest change ${fmt(p.early!,5)} ns, protected until ${fmt(a.protect,5)} ns. Only the next edge moves with period.`
}
export const clockslack=lab({
  title:['建立与保持裕量','Setup and hold slack'],
  cue:/建立(?:时间)?(?:与|和|\/|、)?保持|(?:建立|保持)(?:时间)?(?:裕量|违例|违规|约束|检查)|降频.{0,10}(?:保持|违例)|(?:静态|数字)时序分析|静态时序|时钟偏斜|时钟偏移|(?:触发器|寄存器|数字电路|数字逻辑|芯片).{0,14}(?:建立时间|保持时间|时序分析|时序违例|时序约束|降频)|\bsetup (?:time )?(?:and |\/)?hold|(?:setup|hold) (?:slack|violation|constraint|margin)|clock skew|static timing analysis/i,
  why:['时钟慢下来，建立和保持两种错误都能消失吗？','Does a slower clock fix both setup and hold failures?'],
  controls:[domain(ctl('period','周期 T','Period T',.5,2.5,1,.02,'ns'),.001,1e5),
    domain(ctl('skew','接收沿晚到','Capture skew',-.2,.2,.06,.01,'ns'),-1e4,1e4),
    domain(ctl('early','最早变化','Earliest change',0,.5,.12,.01,'ns'),0,1e5),
    domain(ctl('late','最晚稳定','Latest settling',.3,2,1.02,.02,'ns'),0,1e5),
    domain(ctl('setup','建立时间','Setup',0,.4,.12,.01,'ns'),0,1e4),
    domain(ctl('hold','保持时间','Hold',0,.4,.1,.01,'ns'),0,1e4)],
  constraints:check,
  fields:[['holdSlack','保持裕量','Hold slack','ns',5],['setupSlack','建立裕量','Setup slack','ns',5],
    ['protect','同沿保护到','Hold ends','ns',5],['deadline','下一沿前须稳定','Settle by','ns',5],
    ['minT','仅建立所需最小周期','Min period for setup only','ns',5],['safe','时序保证','Timing guaranteed']],
  inline:['holdSlack','setupSlack'],
  data:(p,_,zh)=>{const x=margins(p);return [x.hold,x.setup,x.protect,x.deadline,x.minPeriod,x.hold<0||x.setup<0?(zh?'无保证':'Not guaranteed'):(zh?'满足约束':'Meets constraints')]},
  duration:timingEnd,sharedEnd:true,marks:(p,end)=>{
    const a=margins(p)
    return [stop('launch','发射沿','Launch',0),stop('early','最早变化','First change',p.early!),
      stop('held','保持结束','Hold ends',a.protect),stop('late','最晚稳定','Last change',p.late!),
      stop('capture','下一接收沿','Next edge',a.next),stop('review','查两项','Check both',end)]
      .filter(m=>m.t>=0).sort((a,b)=>a.t-b.t)
  },
  frame:(_,t)=>fmt(t,5)+' ns',primary:'period',compare:p=>({...p,period:p.period!<=5e4?p.period!*2:p.period!/2}),
  hint:['拖下一接收沿改周期。再拖同一拍的接收沿改偏斜。','Drag the next capture edge to change period. Drag the same-cycle edge to change skew.'],
  given:(p,zh)=>zh?`接收沿在 ${p.skew} ns，保持 ${p.hold} ns。周期 ${p.period} ns，建立 ${p.setup} ns。`:
    `Capture at ${p.skew} ns, hold ${p.hold} ns. Period ${p.period} ns, setup ${p.setup} ns.`,
  forecast:{at:'review',direct:true,label:'满足保持的最小路径延迟',en:'Minimum delay for hold',unit:'ns',
    scale:p=>({min:0,max:earlyWindow(p),step:earlyWindow(p)/300,start:0}),
    read:p=>Math.max(0,margins(p).protect),explain:timingNote},
  note:timingNote,
  assume:['同源上升沿寄存器。偏斜 s = 接收时刻 − 发射时刻，早晚数据都含 clk→Q。忽略抖动。负裕量表示不保证采对，0 为理想边界。',
    'Rising-edge registers, common clock. Skew s = capture minus launch. Both path delays include clk→Q. No jitter. Negative slack removes the guarantee. Zero meets the ideal limit.'],
  caption:['两排刻度不同，0 都是发射沿。负裕量表示无法保证。','Scales differ. Launch is at 0. Negative slack means no guarantee.'],
  math:[tex`S_h=t_{\rm early}-s-t_h`,tex`S_s=T+s-t_s-t_{\rm late}`],
  source:'MIT 6.004 · Computation Structures · Dynamic discipline and register timing · https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/pages/c5/c5s1/',
})
