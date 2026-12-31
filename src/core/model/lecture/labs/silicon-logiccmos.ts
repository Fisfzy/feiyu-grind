import {clamp,ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 相邻样本只换一位。循环平移整张表，保证最后一行恰好是题目给定的输入。
export const gray=[0,1,3,2] as const
const keys=['a','b'] as const
export function gateName(gate:number,zh:boolean){
  return gate?(zh?'或非门':'NOR'):(zh?'与非门':'NAND')
}
function network(up:boolean,series:boolean,bits:number[]){
  const devices=keys.map((key,i)=>({
    key,id:(up?'p':'n')+key.toUpperCase(),input:bits[i]!,on:bits[i]===(up?0:1),
  }))
  const paths=(series?[devices]:devices.map(d=>[d])).filter(path=>path.every(d=>d.on))
  return {up,series,paths,connected:!!paths.length,
    devices:devices.map(d=>({...d,through:paths.some(path=>path.includes(d))}))}
}
export function logicAt(gate:number,code:number){
  const a=code>>1,b=code&1
  const upper=network(true,!!gate,[a,b]),lower=network(false,!gate,[a,b])
  // 从接通的支路取电平。NAND / NOR 的布尔式留给独立测试核对。
  const y=upper.connected?1:0,rail=y?'VDD':'GND'
  const path=(y?upper:lower).paths.map(chain=>chain.map(d=>d.id).join(' — ')).join(' ∥ ')
  return {a,b,y,code,upper,lower,rail,path}
}
export function logicSweep(p:Params,t:number){
  const gate=p.gate!,vdd=p.vdd!
  const end=2*p.a!+p.b!,phase=Math.floor(clamp(t/2,0,3))
  const index=(gray.findIndex(c=>c===end)+1+phase)%4
  const row=logicAt(gate,gray[index]!)
  return {...row,gate,vdd,phase,voltage:row.y*vdd}
}
type Transistor=ReturnType<typeof network>['devices'][number]
export function gateState(d:Transistor,zh:boolean){
  return d.through?(zh?'导通，接成通路':'On, in the path'):d.on?(zh?'导通，串联支路断开':'On, series path broken'):(zh?'关断':'Off')
}
function note(p:Params,t:number,zh:boolean){
  const a=logicSweep(p,t),open=[...a.upper.devices,...a.lower.devices].find(d=>d.on&&!d.through)
  const result=zh?`${a.path} 把输出接到${a.y?'电源':'地'}，Y = ${a.y}。`:
    `${a.path} connects the output to ${a.rail}, giving Y = ${a.y}.`
  if(open){
    const other=(open.id[0]==='n'?a.lower:a.upper).devices.find(d=>!d.on)!
    return result+(zh?`${open.id} 虽导通，和它串联的 ${other.id} 已关断。`:
      ` ${open.id} is on, but its series partner ${other.id} is off.`)
  }
  return result+(zh?'另一侧全部关断，电源与地之间没有直流通路。':' Both switches on the other side are off. There is no DC path from supply to ground.')
}

export const logiccmos=lab({
  title:['CMOS 与非门和或非门','CMOS NAND and NOR gates'],
  cue:/^(?:NAND|NOR)$|与非门|或非门|(?:CMOS|互补MOS).{0,22}(?:与非|或非|上下拉|逻辑门|上拉网络|下拉网络|真值表|NAND|NOR\b|logic gates?|pull.?up|pull.?down|truth table)|(?:NAND|NOR\b).{0,16}(?:gate|CMOS|logic)|PMOS.{0,16}(?:串联|并联).{0,12}(?:NMOS|上拉|下拉)/i,
  why:['一只 nMOS 导通，输出就一定为 0 吗？','Does one conducting nMOS always pull the output low?'],
  controls:[pick('gate','门类型','Gate',[['与非门','NAND'],['或非门','NOR']],0),
    pick('a','终点 A','Final A',[['0','0'],['1','1']],1),pick('b','终点 B','Final B',[['0','0'],['1','1']],0),
    ctl('vdd','电源 VDD','Supply VDD',1.8,5,3.3,.1,'V')],
  primary:'gate',duration:6,compare:['gate',1,0],
  fields:[['y','输出 Y','Output Y','',0],['voltage','输出电压','Output voltage','V',4],
    ['path','接通的管子','Complete paths'],['rail','接至','Connected rail'],
    ['pa','pA','pA'],['pb','pB','pB'],['na','nA','nA'],['nb','nB','nB'],
    ['inputs','输入 AB','Inputs AB'],['gate','门类型','Gate']],
  inline:['y','voltage','path','rail','inputs','gate'],
  data:(p,t,zh)=>{
    const s=logicSweep(p,t)
    return [s.y,s.voltage,s.path,s.rail,...[...s.upper.devices,...s.lower.devices].map(d=>gateState(d,zh)),
      ''+s.a+s.b,gateName(s.gate,zh)]
  },
  marks:(p)=>[0,2,4,6].map((t,i)=>{
    const {a,b}=logicSweep(p,t),name=`A ${a} · B ${b}`
    return stop(['start','second','third','end'][i]!,name,name,t)
  }),
  frame:(p,t)=>{const {a,b}=logicSweep(p,t);return `A = ${a} · B = ${b}`},
  forecast:{direct:true,at:'end',label:'输出 Y',en:'Output Y',unit:'',digits:0,
    scale:()=>({min:0,max:1,start:0,step:1}),read:(p,t)=>logicSweep(p,t).y,explain:note},
  given:(p,zh)=>`CMOS ${gateName(p.gate!,zh)}, A = ${p.a}, B = ${p.b}, VDD = ${p.vdd} V.`,
  hint:['点管子旁的 A 或 B 切换输入。点门名改接法，点真值表选一行。','Tap A or B by a transistor to toggle that input. Tap the gate name to rewire it, or choose a truth-table row.'],
  caption:['空隙表示关断，细实线表示导通，粗彩线标出接到输出的完整通路。栅极带小圆圈的是 pMOS。','Gaps mark off switches. Thin solid lines show on switches. Thick colored lines trace complete paths to Y. Gate bubbles mark pMOS.'],
  assume:['互补静态 CMOS，理想开关，0 接地、1 接 VDD。只比较空载稳态，忽略泄漏、切换延迟和短时贯通电流。每步只换一位输入，终点回到题设。','Static complementary CMOS with ideal switches, 0 at ground and 1 at VDD. Unloaded steady states only. Ignore leakage, delays and transient current. Each playback step changes one bit and the last step matches the given inputs.'],
  math:[tex`Y_{\rm NAND}=\overline{A\cdot B}`,tex`Y_{\rm NOR}=\overline{A+B}`,tex`V_Y=YV_{DD}`],
  note,feedback:note,
  source:'MIT 6.004 3.1, complementary pullups and pulldowns · MIT 6.012 Lecture 14, digital CMOS',
})
