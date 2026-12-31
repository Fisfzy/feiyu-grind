import { domain,niceTop } from '../physics/controls.js'
import { clamp, ctl, fmt, lab, type Params,pick, stop, tex } from './lab-kit.js'

export type Interval = readonly [number, number]
export const stages = [
  ['覆盖介质','Dielectric'],['涂胶','Coat'],['曝光','Expose'],
  ['显影','Develop'],['刻蚀','Etch'],['去胶','Strip'],
] as const
const phase = (n:number,zh:boolean) => stages[Math.max(0,Math.min(5,Math.ceil(n)))]![zh?0:1]
export const sizeOf = ([a,b]:Interval) => Math.max(0,b-a)
export function clipTo(spans:readonly Interval[],[a,b]:Interval):Interval[] {
  return spans.map(([l,r]) => [Math.max(l,a),Math.min(r,b)] as const).filter(pair=>sizeOf(pair)>0)
}
/** 水平坐标相对下层金属中心。几何量都在晶圆面量，不把光罩原尺寸当成投影尺寸。
 * 只算一条截线上的开口，不由截面宽度推导接触面积或良率。 */
export function waferAt(p:Params,t:number) {
  const span = (centre:number,w:number):Interval=>[centre-w/2,centre+w/2]
  const window = span(p.shift!,p.window!), pad = span(0,p.pad!)
  const clear:Interval[]=[window], shaded:Interval[]=[[-Infinity,window[0]],[window[1],Infinity]]
  const holes=p.negative?shaded:clear, protectedBy=p.negative?clear:shaded
  const dose=clamp(t-1),developed=clamp(t-2),strip=clamp(t-4)
  const etched = Math.min(p.film!,clamp(t-3)*p.depth!)
  const remaining=p.film!-etched
  const hits=remaining===0?clipTo(holes,pad):[]
  const exposed=hits.reduce((n,q)=>n+sizeOf(q),0)
  return {window,pad,clear,shaded,holes,protectedBy,hits,dose,developed,strip,etched,remaining,
    coat:clamp(t)*(1-strip),exposed,light:clipTo(clear,pad).reduce((n,q)=>n+sizeOf(q),0)}
}
function printResult(p:Params,t:number,zh:boolean) {
  const a=waferAt(p,t)
  if(t<3)return zh?'光只改了胶的溶解性。显影开出窗口，下面的介质还完整。':
    'Exposure changes solubility. Development opens resist, leaving the dielectric intact.'
  if(a.remaining>0)return zh?`窗口下还有 ${fmt(a.remaining)} nm 介质，金属还没露出来。`:
    `There is still ${fmt(a.remaining)} nm of dielectric under the opening. No metal is exposed.`
  return zh?`${p.negative?'负胶留下见光处，刻的是两侧':'正胶洗去见光处，刻的是窗内'}。沿这条截线，露出金属共 ${fmt(a.exposed)} nm。`:
    `${p.negative?'Negative resist protects the lit region. Etch outside.':'Positive resist washes off in light. Etch inside.'} Exposed metal totals ${fmt(a.exposed)} nm in this cut.`
}
export const lithography=lab({
  title:['光刻对准与刻蚀','Lithography and overlay'],
  cue:/光刻|光罩|光敏胶|正性?胶.{0,10}(显影|曝光|负性?胶)|(?:晶圆|芯片|硅片|微加工).{0,16}(?:刻蚀|蚀刻|对准|套刻|制造工艺|工艺流程|曝光和显影)|(?:掩模|掩膜).{0,12}(?:曝光|对准|刻蚀)|photoresist|photolithography|lithography(?= and overlay| process| mask| resist| on (?:a )?wafer)|\bwafer (?:etch|fabrication|alignment)|\bmask (?:alignment|overlay)/i,
  why:['窗口刻穿了，底下的铜就会全部露出来吗？','Does etching through the film expose all the copper?'],
  controls:[domain(ctl('shift','向右偏移','Rightward shift',-180,180,40,5,'nm'),-1e4,1e4),
    pick('negative','光刻胶','Resist',[['正胶','Positive'],['负胶','Negative']]),
    domain(ctl('window','透光窗宽','Projected window',20,260,120,5,'nm'),1,1e4),
    domain(ctl('pad','下层线宽','Metal width',40,320,160,5,'nm'),1,1e4),
    domain(ctl('film','介质厚度','Dielectric thickness',20,240,100,5,'nm'),1,1e4),
    domain(ctl('depth','设定刻深','Etch budget',0,260,100,5,'nm'),0,2e4)],
  fields:[['exposed','露铜总宽','Exposed width','nm'],['left','开口处剩余介质','Film remaining','nm'],
    ['etched','已刻深度','Etched depth','nm'],['stage','工序','Step'],['overlap','透光区与铜重合','Lit overlap','nm']],
  inline:['exposed','stage','left'],
  data:(p,t,zh)=>{const a=waferAt(p,t);return [a.exposed,a.remaining,a.etched,phase(t,zh),a.light]},
  duration:5,marks:()=>stages.map(([cn,en],i)=>stop(['film','coat','expose','develop','etch','strip'][i]!,cn,en,i)),
  frame:(_,t,zh)=>phase(t,zh),primary:'shift',compare:p=>({...p,shift:p.shift?0:p.pad!/2}),
  hint:['拖透光窗左右移动。再换负胶，看显影时洗掉哪一段。','Drag the mask opening. Reverse the resist tone and watch what washes away.'],
  given:(p,zh)=>zh?`${p.negative?'负胶':'正胶'}，铜宽 ${p.pad} nm，透光窗 ${p.window} nm，偏移 ${p.shift} nm。介质 ${p.film} nm，设定刻深 ${p.depth} nm。`:
    `${p.negative?'Negative':'Positive'} resist. Metal ${p.pad} nm, window ${p.window} nm, shift ${p.shift} nm. Film ${p.film} nm, etch budget ${p.depth} nm.`,
  note:printResult,
  assume:['晶圆上投影尺寸。理想二值曝光、完全显影、垂直刻蚀，底面完全停刻。忽略光学模糊、胶损耗和侧蚀。时间只表示顺序。',
    'At wafer scale. Binary exposure, complete development and vertical etch with an ideal stop. No blur, resist loss or undercut. Time orders stages.'],
  caption:['沿一条截线量宽。纵向放大，步骤时长示意。','One cut. Vertical scale and step times schematic.'],
  math:[tex`d=\min(d_{\rm set},h),\quad W_{\rm Cu}=\begin{cases}|M\cap O|&d=h\\0&d<h\end{cases}`],
  source:'ASML · Six crucial steps in semiconductor manufacturing · https://www.asml.com/en/company/stories/2021/semiconductor-manufacturing-process-steps',
  forecast:{at:'strip',direct:true,label:'露出铜的总宽',en:'Exposed copper width',unit:'nm',
    scale:p=>({min:0,max:p.pad!,start:0,step:p.pad!/160}),read:(p,t)=>waferAt(p,t).exposed,explain:(p,t,zh)=>p.depth!<p.film!?printResult(p,t,zh):
      zh?(p.negative?'负胶保护了见光区。只有落在暗区的铜会露出来。':'正胶洗去了见光区。只有落在透光窗内的铜会露出来。'):
        (p.negative?'Only metal under the dark parts is exposed.':'Only metal under the clear window is exposed.')},
})

/** M1 两路驱动各带串阻，M2 是公共支线，M3 是高阻接收端。理想金属/过孔，开路不凭空指定电位。 */
export function routeAt(p:Params) {
  const a=!!p.viaA,b=!!p.viaB,z=!!p.viaZ, clash=a&&b
  const current=clash?p.vdd!/(p.ra!+p.rb!):0
  const y=a ? (clash?current*p.rb!:p.vdd!) : b?0:null
  const out=z?y:null
  const logic=out===null?'Z':out/p.vdd!<=.3+1e-14?'0':out/p.vdd!>=.7-1e-14?'1':'X'
  return {a,b,z,clash,current:current*1000,y,out,logic}
}
export const potential=(v:number|null,zh:boolean)=>v===null?(zh?'悬空':'floating'):fmt(v,4)+' V'
const plug=(k:string,initial:number)=>pick('via'+k,'过孔 '+k,'Via '+k,[['移除','Open'],['接上','Join']],initial)
export const chipvia=lab({
  title:['芯片的金属层与过孔','Metal layers and vias'],
  cue:/^芯片互连$|层间(?:互连|过孔)|(?:芯片|片上|集成电路).{0,10}(?:走线|线|导线).{0,4}(?:交叉|相交)|金属互连(?!延[迟时]|线?的?\s*RC)|(?:芯片|集成电路|片上).{0,12}(?:(?:金属)?互连(?!延[迟时])|金属层|过孔|通孔|布线|层间结构)|(?:金属层|片上|芯片|集成电路|版图|晶圆).{0,10}(?:相交|过孔|通孔|短接|走线.{0,6}(?:交叉|连通|短路))|\b(?:IC|chip|on.chip|metal)\b.{0,12}(?:vias?|layers? and vias?|routing)|interlayer via/i,
  why:['从上面看在交叉的地方，信号就能过去吗？','Do crossing wires on different layers always connect?'],
  controls:[plug('A',1),plug('B',0),plug('Z',1),domain(ctl('vdd','电源','Supply',.6,3.3,1,.1,'V'),.01,20),
    domain(ctl('ra','A 串联电阻','Series A',10,300,50,5,'Ω'),.1,1e6),
    domain(ctl('rb','B 串联电阻','Series B',10,300,50,5,'Ω'),.1,1e6)],
  fields:[['z','Z 点电位','Node Z'],['y','Y 点电位','Node Y'],['logic','接收端逻辑','Received logic'],
    ['ab','A 到 B 电流','A to B current','mA',5],['conflict','驱动冲突','Contention']],
  inline:['z','ab','y'],
  given:(p,zh)=>zh?`A 经 ${p.ra} Ω 接 ${p.vdd} V，B 经 ${p.rb} Ω 接地。Z 是高阻输入。实心点是铜过孔。`:
    `A goes to ${p.vdd} V via ${p.ra} Ω, B to ground via ${p.rb} Ω. Z draws no DC. Solid dots are vias.`,
  forecast:{at:'layers',label:'从 A 到 B 的电流',en:'Current from A to B',unit:'mA',digits:5,
    scale:p=>{
      // 同样两路电源和电阻，无论哪个过孔开合，预测尺都一样长。
      const max=niceTop(2000*p.vdd!/(p.ra!+p.rb!))
      return {min:0,max,step:max/400,start:max/4}
    },
    read:p=>routeAt(p).current,
    explain:(p,_,zh)=>{
      const a=routeAt(p)
      if(a.clash)return zh?'两路过孔都接到 Y。电流要串行通过两只电阻，Z 不分流。':
        'Both vias reach Y. Current passes through both resistors in series. Z draws none.'
      const missing=a.a?'B':a.b?'A':zh?'A、B':'A and B'
      return zh?`${missing} 与 Y 之间没有过孔。俯视时相交，实际没有闭合回路。`:
        `No via joins ${missing} to Y. The routes cross on the plan, but the loop is open.`
    }},
  data:(p,_,zh)=>{const f=routeAt(p);return [potential(f.out,zh),potential(f.y,zh),f.logic,f.current,f.clash?(zh?'有':'Yes'):(zh?'无':'No')]},
  duration:3,marks:()=>[stop('top','俯视','Plan',0),stop('layers','分层','Separate',1.7),stop('path','看通路','Trace',3)],
  frame:(_,t,zh)=>t<.05?(zh?'俯视':'Plan'):t<1.7?(zh?'拉开各层':'Explode'):(zh?'层间通路':'Connections'),
  compare:p=>({...p,viaB:1-p.viaB!}),primary:'viaB',
  hint:['点 A、B、Z 的孔位装上或拔掉过孔。看看哪条线悬空。','Tap A, B or Z to insert or remove a via. Which node now floats?'],
  note:(p,_,zh)=>{
    const f=routeAt(p)
    const path=f.clash?(zh?`A、B 把两路电源接到一起。两只串联电阻上流过 ${fmt(f.current,5)} mA。`:
      `Both drivers are tied together. Their series resistors carry ${fmt(f.current,5)} mA.`):
      f.y===null?(zh?'Y 没接到任一路驱动。':'Neither driver reaches Y.'):
      (zh?`只有 ${f.a?'A':'B'} 连到 Y。接收端不取直流电流。`:`Only ${f.a?'A':'B'} drives Y. The load draws no DC.`)
    return path+(f.out===null?(zh?'Z 悬空，不能当成 0 V。':' Z floats. Do not assume 0 V.'):(zh?'Z 和 Y 等电位。':' Z shares the potential of Y.'))
  },
  assume:['理想过孔与金属。A 接电源，B 接地，各串电阻。Z 为高阻输入，≤0.3 VDD 读 0，≥0.7 VDD 读 1，中间为 X，悬空记 Z。只算直流。',
    'DC only. Ideal links. A and B driven through resistors to supply and ground. High-impedance input Z reads 0 at ≤0.3 VDD, 1 at ≥0.7 VDD, X in between. Z means floating.'],
  caption:['拆开层间距离看连接，电路始终按稳态算。','Exploded layers. Connectivity and DC levels stay fixed.'],
  math:[tex`\text{A + B:}\quad I=\frac{V_{DD}}{R_A+R_B},\quad V_Y=IR_B`],
  source:'WVU EE 551 · Graham · Analog Layout, contacts and vias · https://community.wvu.edu/~dwgraham/classes/ee551/slides/analog_layout.pdf#page=16',
})
