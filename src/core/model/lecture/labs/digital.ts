import { domain } from '../physics/controls.js'
import type { Collection } from './definitions.js'
import { floatModels } from './digital-float.js'
import type { Params } from './lab-kit.js'
import { ctl, fmt,lab, pick, stop, tex } from './lab-kit.js'
import { ints } from './step-film.js'

export const modulus=(x:number,w:number)=>((x%2**w)+2**w)%2**w
export const binary=(x:number,w:number)=>modulus(x,w).toString(2).padStart(w,'0')
export const signed=(v:number,n:number)=>{
  const u=modulus(v,n)
  return u>=2**(n-1)?u-2**n:u
}
export function addWord(p:Params) {
  const w=p.width!,a=modulus(p.a!,w),b=modulus(p.b!,w),word=modulus(a+b,w)
  const exact=signed(a,w)+signed(b,w),value=signed(word,w)
  return {w,a,b,word,value,exact,overflow:exact!==value,carry:a+b>=2**w}
}
export const bit=(n:number,i:number)=>Math.floor(n/2**i)&1
export function adder(p:Params) {
  let cin=p.cin!,sum=0
  return ints(p.width!).map(i=>{
    const a=bit(p.a!,i),b=bit(p.b!,i),half=a^b,gen=a&b,prop=half&cin
    const value=half^cin,carry=gen|prop
    sum+=2**i*value
    const out={i,a,b,cin,half,gen,prop,value,carry,sum}
    cin=carry
    return out
  })
}
function wordInputs(width:number,first:number,limit:number) {
  return [ctl('width','字长','Width',1,limit,width,1,'bit',true),...['a','b'].map((key,i)=>
    domain(ctl(key,'整数 '+key,'Integer '+key,-16,31,i?1:first,1,'',true),-2147483648,4294967295,'32-bit input pattern, read the low width bits'))]
}
const yn=(v:boolean,zh:boolean)=>zh?(v?'是':'否'):(v?'Yes':'No')

// C20. 单个高脉冲，固定观察 5 个时钟周期。边界也保守地标为 X。
export function clockTrace(p:Params) {
  const period=p.period!,end=5*period,up=p.rise!,down=up+p.pulse!,margin=p.margin!
  const eps=Number.EPSILON*8*Math.max(period,down,1)
  const level=(u:number)=>u>=up&&u<down?1:0
  const edges=ints(5).map(i=>{
    const x=(i+.5)*period
    const uncertain=[up,down].some(y=>Math.abs(x-y)<=margin+eps)
    return {x,value:uncertain?'X':String(level(x))}
  })
  return {end,edges,up,down,level}
}
export function sampled(p:Params,t:number) {
  const a=clockTrace(p)
  const seen=a.edges.filter(e=>e.x<=t)
  return {d:a.level(t),q:seen.at(-1)?.value??'0',edge:seen.at(-1)?.x,seen:seen.length,
    ones:seen.filter(e=>e.value==='1').length}
}
export const models:Collection={
  complement:lab({
    inline:['signed','exact','carry','overflow'],
    cue:/二进制(?:加法|整数|表示|补码|溢出|怎么|是|$)|补码|有符号(?:数|整数)溢出|整数溢出|two['’]?s complement|integer overflow|binary addition/i,
    title:['二进制补码与有符号溢出','Two’s complement and integer overflow'],
    why:['4 位补码里，7 加 1 会得到 8 吗？','In four-bit two’s complement, does 7 plus 1 give 8?'],
    controls:wordInputs(4,7,32),compare:['width',8,4],duration:3,
    fields:[['signed','有符号读数','Signed value'],['exact','不截断的和','Full signed sum'],['carry','最高位进位','Carry out'],['overflow','有符号溢出','Signed overflow']],
    data:(p,t,zh)=>{const a=addWord(p);return [t>=3?a.value:'—',t>=1?a.exact:'—',t>=2?Number(a.carry):'—',t>=3?yn(a.overflow,zh):'—']},
    marks:()=>[stop('sum','先相加','Add',1),stop('bits','保留低位','Low bits',2),stop('read','读补码','Interpret',3)],
    frame:(_,t)=>Math.floor(t)+' / 3',
    forecast:{direct:true,at:'read',label:'有符号结果',en:'Signed result',unit:'',digits:0,
      scale:p=>({min:-(2**p.width!),max:2**p.width!,start:0,step:1}),read:p=>addWord(p).value,
      explain:(p,_,zh)=>zh?`最高位的权是 −${2**(p.width!-1)}，下面各位仍是正权。`:`The top bit has weight −${2**(p.width!-1)}. Lower weights are positive.`},
    given:(p,zh)=>zh?`只看低 ${p.width} 位。把结果按有符号整数读。`:`Keep the low ${p.width} bits. Read them as signed.`,
    hint:['点 a 或 b 的一位翻转它。看进位和有符号溢出能否分别出现。','Flip a bit in a or b. Can carry and signed overflow occur separately?'],
    note:(p,t,zh)=>t<3?(zh?'先看两排位，再读最高位的权。':'Read the two words, then the high bit’s weight.'):
      zh?(addWord(p).overflow?'原来的和超出有符号范围。':'有符号结果可以表示。'):(addWord(p).overflow?'The signed sum does not fit.':'The signed sum fits.'),
    assume:['补码（two’s complement），1 到 32 位。a 和 b 先取低位再按补码读。模型演示固定位宽加法器，不规定语言里的溢出行为。','One to 32 bits. Interpret the low bits of each input as signed first. Fixed-width hardware, not language-level overflow semantics.'],
    math:[tex`-b_{w-1}2^{w-1}+\sum_{i=0}^{w-2}b_i2^i`],
    source:'MIT Computation Structures · 32-bit ALU · Overflow',
  }),
  ...floatModels,
  ripple:lab({
    inline:['carry','low','sum'],
    cue:/半加器|全加器|行波进位|串行进位|逐位进位|逻辑门(?:电路|怎么|是|$)|half[ -]adder|full[ -]adder|ripple[ -]carry|logic gates?/i,
    title:['半加器、全加器与逐位进位','Ripple-carry adder'],
    why:['15 加 1 时，最高一位能和最低一位同时确定吗？','For 15 plus 1, can the top bit settle at the same time as the bottom bit?'],
    controls:[...wordInputs(4,15,16),pick('cin','初始进位','Initial carry',[['0','0'],['1','1']])],
    compare:['cin',1,0],duration:p=>p.width!,
    marks:(p,e)=>[stop('inputs','接好输入','Inputs',0),...(p.width!>1?[stop('first','最低位','Low bit',1)]:[]),stop('end','最高位','High bit',e)],
    frame:(p,t,zh)=>(zh?'完成 ':'Ready ')+Math.floor(t)+' / '+p.width,
    fields:[['count','完成位数','Ready bits'],['carry','传出进位','Outgoing carry'],['low','完成的低位','Resolved low bits'],['sum','带进位总值','Full value']],
    data:(p,t)=>{const i=Math.floor(t),a=adder(p)[i-1];return[i,a?.carry??p.cin!,a?binary(a.sum,i):'—',a&&i===p.width?a.sum+2**i*a.carry:'—']},
    hint:['点输入位，把连续的 1 断开。看哪一级不再向上传 1。','Flip an input bit to break a run of ones. Which carry becomes zero?'],
    note:['先由两个输入做半加，再加进位。两路产生的进位取或。','Half-add the inputs. Half-add the incoming carry. OR the two carry outputs.'],
    assume:['行波进位加法器（ripple-carry adder）。只读输入低位为无符号数。每级 1 个逻辑时间单位，按最慢依赖顺序展示，不模拟实际门延时。','Unsigned low bits. One abstract stage per step. Show worst-case carry dependency, not measured propagation or glitches.'],
    math:[tex`P=A\oplus B,\quad S=P\oplus C_{in}`,tex`C_{out}=(A\land B)\lor(P\land C_{in})`],
    source:'MIT Computation Structures · Design Tradeoffs · Ripple-carry adder',
  }),
  latchclock:lab({
    inline:['in','out'],
    cue:/^(?:数字时序|数字电路时序|digital timing)$|触发器|上升沿采样|时钟沿|建立时间与保持时间|D[ -]?flip[ -]?flop|^flip[- ]flop$|clock edge|edge.triggered flip/i,
    title:['D 触发器与时钟沿','D flip-flop timing'],
    why:['两次上升沿之间，输入变成 1 又回到 0，输出会跟着跳吗？','If D pulses between rising edges, will Q follow it?'],
    controls:[domain(ctl('period','时钟周期','Period',1,10,2,.1,'ns'),.001,100000),
      domain(ctl('rise','脉冲开始','Pulse start',0,8,1.5,.1,'ns'),0,500000),
      domain(ctl('pulse','脉冲宽度','Pulse width',.1,8,1,.1,'ns'),.0001,500000),
      domain(ctl('margin','沿两侧保护时间','Margin each side',0,.5,.05,.01,'ns'),0,10000)],
    compare:['rise',.5,1.5],duration:p=>p.period!*5,
    marks:p=>clockTrace(p).edges.map((e,i)=>stop('edge'+(i+1),`沿 ${i+1}`,`Edge ${i+1}`,e.x)),
    frame:(_,t)=>fmt(t,8)+' ns',
    fields:[['out','输出 Q','Output Q'],['in','输入 D','Input D'],['sampled','上升沿数','Rising edges'],['ones','稳读到 1 的次数','Certain high samples','',0]],
    data:(p,t)=>{const a=sampled(p,t);return [a.q,a.d,a.seen,a.ones]},
    given:(p,zh)=>zh?`周期 ${fmt(p.period!,8)} ns。D 在 ${fmt(p.rise!,8)} ns 变高，维持 ${fmt(p.pulse!,8)} ns。沿前后各避开 ${fmt(p.margin!,8)} ns。`:
      `Period ${fmt(p.period!,8)} ns. D rises at ${fmt(p.rise!,8)} ns for ${fmt(p.pulse!,8)} ns. Avoid ${fmt(p.margin!,8)} ns on either side of an edge.`,
    forecast:{at:'edge5',direct:true,label:'稳读到 1 的次数',en:'Certain high samples',unit:'',digits:0,
      scale:()=>({min:0,max:5,step:1,start:2}),
      read:(p,t)=>sampled(p,t).ones,
      explain:(p,_,zh)=>{
        const q=clockTrace(p),at=q.edges.filter(e=>e.value==='1').map(e=>fmt(e.x,8)),unsafe=q.edges.some(e=>e.value==='X')
        if(!at.length)return zh?(unsafe?'沿边上变动的输入记作 X，不能算作稳读到 1。':'D 为 1 的这段时间里，没有上升沿。'):
          (unsafe?'A transition in the protected interval is X. It is not a certain 1.':'No rising edge lands inside the high pulse.')
        return zh?`只有 ${at.join('、')} ns 的上升沿落在稳定的高电平内。`:
          `D is stably high at ${at.join(', ')} ns. Only those rising edges count.`
      }},
    hint:['左右拖 D 的脉冲。让它跨过一条上升沿，或者挨着上升沿变。','Drag the pulse horizontally. Cover a rising edge or change very close to one.'],
    note:['沿附近输入变化时用 X 表示这次值不能保证。下个安全沿可以重新采样。','X marks an unsafe sample. A later safe edge can sample again.'],
    assume:['上升沿 D 触发器（D flip-flop），Q 初值 0，忽略传播延时。建立和保持窗口一样宽，边界也标 X。观察 5 个周期，窗口外的边沿不画。','Rising-edge D flip-flop. Initial Q is 0. Zero propagation delay. Equal setup and hold margins. Boundaries included in X. Show five periods only.'],
    caption:['横轴为 ns，播放速度按 5 个周期缩放。X 表示不能确定。','Time in ns scaled to five cycles. X means uncertain.'],
    source:'MIT Computation Structures · Sequential Logic · Dynamic discipline',
  }),
}
