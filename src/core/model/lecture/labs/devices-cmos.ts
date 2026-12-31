import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'

// 无外接负载的静态 Level 1 模型。p 管使用 VSG、VSD 和阈值的绝对值。
// βn = 1 mA/V²，两只管都保留沟道长度调制，避免在同时饱和时丢掉唯一交点。
const lambda=.05
const same=(a:number,b:number)=>Math.abs(a-b)<=8*Number.EPSILON
const drive=(gate:number,vt:number)=>gate<=vt||same(gate,vt)?0:gate-vt
function drain(u:number,d:number,beta:number){
  const z=Math.min(d,u)
  return beta*z*(u-z/2)*(1+lambda*d)
}
function region(u:number,d:number){
  return !u?'off':d>=u||same(d,u)?'saturation':'linear'
}
export function regionName(r:ReturnType<typeof region>,zh:boolean){
  return r==='off'?(zh?'截止':'Off'):r==='linear'?(zh?'线性区':'Linear'):(zh?'饱和区':'Saturation')
}
function crossing(low:number,high:number,gap:(x:number)=>number){
  for(let i=0;i<54;i++){
    const x=(low+high)/2,v=gap(x)
    if(v===0)return x
    if(v>0)low=x
    else high=x
  }
  return (low+high)/2
}

export function tripPoint(p:Params){
  // VM 是 Vin = Vo 时的电流平衡点。参数范围保证 VDD > Vtn + |Vtp|。
  const v=p.vdd!
  return crossing(p.vtn!,v-p.vtp!,x=>drain(drive(v-x,p.vtp!),v-x,p.beta!)-drain(drive(x,p.vtn!),x,1))
}
export function transfer(p:Params,vin:number){
  const v=p.vdd!,n=drive(vin,p.vtn!),s=drive(v-vin,p.vtp!)
  if(n===0)return v
  if(s===0)return 0
  return crossing(0,v,x=>drain(s,v-x,p.beta!)-drain(n,x,1))
}

const endVin=(p:Params)=>p.level!*p.vdd!/100
export function inverter(p:Params,t:number){
  const v=p.vdd!,vm=tripPoint(p),input=clamp(t/6)*endVin(p)
  const vin=same(input,vm)?vm:input,output=vin===vm?vm:transfer(p,vin)
  const n=drive(vin,p.vtn!),s=drive(v-vin,p.vtp!),vsg=v-vin
  // 取更弱的一侧算电流，在接近电源轨时避免小压差的消减误差。
  const current=vin<=vm?drain(n,output,1):drain(s,v-output,p.beta!)
  return {v,vin,vsg,vm,output,current,nmos:region(n,output),pmos:region(s,v-output),
    logic:vin===vm?'trip':vin>vm?'0':'1'} as const
}
function note(p:Params,t:number,zh:boolean){
  const a=inverter(p,t)
  if(!a.current){
    const on=a.nmos==='off'?'pMOS':'nMOS',off=on==='pMOS'?'nMOS':'pMOS'
    return zh?`${on} 导通，${off} 截止。输出为 ${fmt(a.output)} V。空载且忽略漏电，电源和地之间没有电流。`:
      `${on} is on and ${off} is off. Output is ${fmt(a.output)} V. With no load or leakage, no current flows from supply to ground.`
  }
  return zh?`两管都导通，电源到地流过 ${fmt(a.current,5)} mA。两管电流相等时，输出为 ${fmt(a.output)} V。`:
    `Both transistors conduct. Supply current is ${fmt(a.current,5)} mA. Their currents balance at ${fmt(a.output)} V out.`
}

export const cmosgate=lab({
  title:['CMOS 反相器','CMOS inverter'],
  cue:/CMOS.{0,20}(?:反相|非门|传输|翻转|inverter|transfer|switching)|互补\s*MOS.{0,20}(?:反相|非门|传输)|(?:反相器|非门).{0,24}(?:CMOS|互补\s*MOS)|MOS(?:FET)?.{0,12}反相器/i,
  why:['有一只管导通，电源就一定有电流吗？','Does one transistor being on imply a supply current?'],
  controls:[ctl('level','输入终值占 VDD','Final input / VDD',0,100,50,1,'%'),
    ctl('vdd','电源 VDD','Supply VDD',2.5,5,3.3,.1,'V'),
    ctl('beta','强度比 βp/βn','Strength βp/βn',.25,4,1,.05),
    ctl('vtn','n 管阈值 Vtn','nMOS Vtn',.3,1.2,.65,.05,'V'),
    ctl('vtp','p 管阈值 |Vtp|','pMOS |Vtp|',.3,1.2,.65,.05,'V')],
  primary:'level',duration:6,compare:['beta',2,1],
  fields:[['output','输出电压','Output','V',5],['vin','输入电压','Input','V',5],
    ['current','电源电流','Supply current','mA',6],['pmos','pMOS','pMOS'],['nmos','nMOS','nMOS'],
    ['vm','翻转点 VM','Trip point VM','V',5],['logic','阶跃近似','Step model']],
  inline:['output','vin','current','pmos','nmos','vm','logic'],
  data:(p,t,zh)=>{
    const a=inverter(p,t)
    return [a.output,a.vin,a.current,regionName(a.pmos,zh),regionName(a.nmos,zh),a.vm,a.logic==='trip'?(zh?'临界':'At VM'):a.logic]
  },
  marks:(p,end)=>{
    const last=endVin(p),vm=tripPoint(p),time=(input:number)=>input/last*end
    const stops=[
      stop('nEdge','n 管阈值','nMOS threshold',p.vtn!),
      stop('bridge','两管导通','Both on',(p.vtn!+vm)/2),
      stop('trip','翻转点','Trip point',vm),
      stop('pEdge','p 管阈值','pMOS threshold',p.vdd!-p.vtp!)]
    return [stop('start','零输入','Zero',0),
      ...stops.filter(s=>s.t<last&&!same(s.t,last)).map(s=>({...s,t:time(s.t)})),
      stop('end','终点','End',end)]
  },
  frame:(p,t)=>`Vin = ${fmt(endVin(p)*clamp(t/6))} V`,
  forecast:{direct:true,at:'end',label:'输出电压',en:'Output voltage',unit:'V',digits:3,
    scale:p=>({min:0,max:p.vdd!,step:.01,start:0}),read:(p,t)=>inverter(p,t).output,explain:note},
  given:(p,zh)=>(zh?'空载。':'No load. ')+
    `VDD = ${p.vdd} V, Vin = ${fmt(endVin(p))} V, Vtn = ${p.vtn} V, |Vtp| = ${p.vtp} V, βp/βn = ${p.beta}.`,
  hint:['上下拖输入端或横拖曲线上的点。点强度比改变 p 管，比较同一输入。','Drag the input vertically or the point horizontally. Tap the strength ratio to compare pMOS drive at the same input.'],
  caption:['实线为直流传输曲线。虚线把 Vin = Vo 的翻转点 VM 当作逻辑分界，恰好在 VM 时不判 0 或 1。','Solid shows the DC transfer curve. The dashed step changes at VM, where Vin = Vo. It assigns no bit at VM itself.'],
  assume:['缓慢扫输入，空载稳态，衬底各接源极。Level 1 平方律，βn = 1 mA/V²，λ = 0.05 V⁻¹。忽略亚阈值漏电和电容。VM 不代表噪声容限。','Quasi-static unloaded sweep, bodies tied to sources. Level 1 square law, βn = 1 mA/V² and λ = 0.05 V⁻¹. No leakage or capacitance. VM does not specify noise margins.'],
  math:[tex`I_n(V_{in},V_o)=|I_p(V_{DD}-V_{in},V_{DD}-V_o)|`,tex`V_o(V_M)=V_M`],
  note,feedback:note,
  still:p=>!p.level?'The input stays at zero. Raise the final input to sweep.':undefined,
  source:'MIT 6.012 Lecture 13 CMOS transfer curve · HSPICE MOSFET Models, Level 1 IDS',
})
