import {capacitor,rcTime,realValue} from './electric.js'
import {ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'

export const scopeEnd=4

// 同一只电容。换路时把 A 路终值交给 B 路；电流采用右极限，正号指向上极板。
export function switchedRC(p:Params,t:number){
  const cut=p.cut!,charging={...p,mode:0},edge=capacitor(charging,cut)
  const discharge={...p,mode:1,r:p.rd!,volts:edge.voltage}
  const after=t>=cut
  const a=after?capacitor(discharge,t-cut):capacitor(charging,t)
  return {after,held:edge.voltage,voltage:a.voltage,current:a.current*1000,
    before:cut===0?0:edge.current*1000,right:-1000*edge.voltage/p.rd!,
    tauA:edge.tau,tauB:rcTime(discharge),charge:a.charge,energy:a.energy}
}

function explain(p:Params,t:number,zh:boolean){
  const a=switchedRC(p,t)
  if(!p.volts||!p.cut)return zh?'初始没有储能，也没有从电源取得电荷。两条曲线都在零线上。':
    'The capacitor starts empty and receives no charge. Both traces stay at zero.'
  if(!t&&p.cut===scopeEnd)return zh?'从空电容开始。点播放，充电时点刀闸换到 B。未拨闸时，4 秒末自动切换。':
    'Start empty. Press Play, then tap the blade to switch to B. Otherwise it switches at 4 s.'
  if(!a.after)return zh?'A 接通。上板不断积累正电荷，电阻分到的电压随之变小。':
    'A is closed. As charge builds on the top plate, less voltage remains across the resistor.'
  return zh?`换路时电流有限，电容电压从 ${fmt(a.held)} V 接着走。B 路的电流从 ${fmt(a.right)} mA 开始，负号表示流出上板。`:
    `Finite current cannot change charge instantly. B starts at ${fmt(a.held)} V and ${fmt(a.right)} mA. Negative current leaves the top plate.`
}

export const rcswitch=lab({
  title:['RC 半途换路','RC switching during charge'],
  cue:/RC\s*(?:电路)?(?:半途|中途|换路|切换|开关)|换路定[律则]|电容(?:器)?(?:两端)?(?:的)?电压(?:的)?(?:为什么|为何)?(?:是否|能否|能不能|不能|会不会|突然|不)?(?:连续|突变|跳变)|充(?:电)?(?:到一半|一半|到半|中途|途中|后).{0,14}(?:放电|开关|换路|切换|断开电源|切断电源)|\bRC\s+(?:circuit\s+)?switch|capacitor voltage (?:continuity|jump)|switch(?:ing)? (?:an? )?RC circuit|switch.{0,16}charg.{0,12}discharg/i,
  why:['拨到放电支路的一瞬间，电容电压和电流都会跳变吗？','Do capacitor voltage and current both jump at switch-over?'],
  controls:[{...ctl('cut','换路时刻','Switch time',0,scopeEnd,.7,.05,'s'),crossing:p=>Math.LN2*rcTime(p)},
    ctl('rd','放电电阻 R₂','Discharge R₂',100,5000,1000,50,'Ω'),
    ctl('r','充电电阻 R₁','Charge R₁',100,5000,1000,50,'Ω'),
    ctl('cap','电容 C','Capacitance',100,2000,1000,25,'µF'),ctl('volts','直流电源','DC source',0,24,10,.5,'V')],
  duration:scopeEnd,speed:.6,compare:['rd',1000,2000],primary:'cut',
  fields:[['v','电容电压','Capacitor voltage','V',5],['i','流入上板','Into top plate','mA',5],
    ['edge','换路电压','Voltage at switch','V',5],['before','换路前电流','Current just before','mA',5],
    ['right','换路后电流','Current just after','mA',5],['tauA','充电时间常数','Charging time constant','s',5],
    ['tauB','放电时间常数','Discharge time constant','s',5],['q','上板电荷','Top plate charge','µC',5],['energy','储能','Stored energy','J',7]],
  inline:['v','i','edge','before','right'],
  data:(p,t)=>{
    const a=switchedRC(p,t)
    return [a.voltage,a.current,a.held,a.before,a.right,a.tauA,a.tauB,a.charge,a.energy].map(realValue)
  },
  marks:(p,end)=>{
    const cut=p.cut!,later=cut+rcTime({...p,r:p.rd!})
    return [stop('start','起点','Start',0),stop('switch','刚换到 B','Just on B',cut),
      ...(later<=end?[stop('later','换路后 1τ₂','One τ₂ later',later)]:[]),stop('end','观察结束','Window end',end)]
  },
  frame:(_,t)=>fmt(t,4)+' s',
  hint:['在 A 点刀闸换到 B，在 B 点「再充电」重来。拖金色标记改换路时刻，拖底部圆点改时间。','On A, tap the blade to switch. On B, choose Recharge for a fresh run. Drag gold to retime the switch or the lower dot to scrub time.'],
  given:(p,zh)=>(zh?'初始未充电，A → B':'Initially empty, A → B')+` · ${fmt(p.volts!)} V · R₁ ${fmt(p.r!)} Ω · R₂ ${fmt(p.rd!)} Ω · C ${fmt(p.cap!)} µF · tₛ ${fmt(p.cut!,5)} s`,
  note:explain,feedback:explain,
  assume:['初始未充电。A 接直流电源经 R₁ 充电，B 断开电源经 R₂ 放电。理想瞬时换路，不计漏电。电流流入上板为正，换路当刻取 B 路值。观察窗 4 s。','Initially empty. A charges through R₁ from DC. B disconnects the source and discharges through R₂. Ideal switch, no leakage. Positive current enters the top plate. At the switch we read B. Window of 4 s.'],
  caption:['上图是电压，下图是电流。金线定换路时刻，空心点读换路前，实心点读换路后。','Voltage above, current below. The gold line marks the switch. Open and filled dots show the values just before and after.'],
  math:[tex`U_*=U_s(1-e^{-t_s/(R_1 C)})`,tex`U_C(t\ge t_s)=U_*e^{-(t-t_s)/(R_2 C)}`,tex`i_-=(U_s-U_*)/R_1\;(t_s>0),\quad i_+=-U_*/R_2`],
  forecast:{at:'switch',direct:true,label:'换到 B 瞬间的电容电压',en:'Capacitor voltage just after switching',unit:'V',
    scale:p=>({min:0,max:p.volts||1,step:(p.volts||1)/100,start:0}),read:(p,t)=>switchedRC(p,t).voltage,explain},
  source:'MIT Circuits, Recitation 6, Capacitors and 1st order dynamic circuits (p. 2) · Georgia Tech Physics Book, RC Circuit',
})
