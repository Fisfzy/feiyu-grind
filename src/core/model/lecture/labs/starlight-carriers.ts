import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 紧束缚两条带。12 个波数，每个只计一个自旋。一次共同冲量后读出瞬时速度和。
export function bandState(p:Params,t:number){
  const phi=p.kick!*Math.PI/180*t/6,W=p.hopping!,gap=p.gap!
  const level=(upper:boolean,x:number)=>(upper?1:-1)*(gap/2+2*W*(1-Math.cos(x)))
  const modes=Array.from({length:12},(_,i)=>{
    const m=i-6,x=m*Math.PI/6+phi,k=x-2*Math.PI*Math.floor((x+Math.PI)/(2*Math.PI))
    const pair=p.states===2&&m===0
    const valence=p.states===0?Math.abs(m)<=2:!pair
    const speed=Math.sin(k)
    return {m,k,valence,pair,lower:level(false,k),upper:level(true,k),speed,chargeFlow:(Number(valence)-Number(pair))*speed}
  })
  const total=modes.reduce((s,v)=>s+v.chargeFlow,0)
  return {phi,modes,level,total:Math.abs(total)<1e-12?0:total,occupied:modes.filter(v=>v.valence).length,unit:2*W*p.pitch!*1e-9/6.582119569509067e-16}
}
export const vtPerKelvin=8.617333262145e-5
export function diode(p:Params,t:number){
  const V=p.bias!,thermal=vtPerKelvin*p.kelvin!,I=(u:number)=>p.saturation!*Math.expm1(u/thermal)
  // 一次手递手的示意。只画净输运方向，离子不走，步数不编码电流。
  const sign=Math.sign(V),x=sign===0?0:Math.min(4,t*2/3),start=sign<0?4:0
  const place=(i:number)=>start+i*sign
  const gap=place(Math.floor(x)),progress=sign?x%1:0
  return {V,thermal,I,current:I(V),sign,x,gap,progress,hole:place(x),from:gap+sign,
    electron:gap+sign*(1-progress)}
}
export function channel(p:Params,t:number){
  const over=Math.max(0,p.gate!-p.threshold!),v=p.drain!*t/6
  const I=(u:number)=>p.factor!*Math.min(u,over)*(over-Math.min(u,over)/2)
  // 长沟道渐变沟道近似，局部反型电荷取正的大小。
  const charge=(x:number)=>Math.sqrt(Math.max(0,over**2-2*x*I(v)/p.factor!))
  return {over,v,I,current:I(v),charge,regime:!over?0:v<over?1:2}
}
const voltage=(key:string,name:string,en:string,v:number,neg=false)=>domain(ctl(key,name,en,neg?-1:0,5,v,.05,'V'),neg?-1000:0,1000)
export const carriers:Collection={
  bandflow:lab({
    cue:/^(?:带隙|禁带)$|能带(?:理论|结构|与|和|模型|图|怎么回事|$)|满带|导带与价带|价带与导带|半导体(?:导电|能带|材料|物理|怎么回事|$)|semiconductors?(?: please|$)|金属与半导体|能隙|禁带宽度|band (?:gap|structure|theory|filling)|(?:filled|full) (?:valence )?band|valence band (?:is )?full|metals? and semiconductors?/i,
    title:['能带、金属与半导体','Band filling in metals and semiconductors'],
    why:['把价带里的位置坐满，再给所有电子同一个冲量，合起来的电流会比只填一部分大吗？','Fill all states and give every electron the same kick. Does a full band carry a larger current?'],
    controls:[pick('states','占据方式','Occupation',[['部分填充','Partial'],['价带全满','Full'],['激发一对','One pair']],1),
      domain(ctl('kick','波数相移','Shift in ka',-90,90,30,1,'°'),-3600,3600),
      domain(ctl('gap','禁带宽度','Energy gap',.1,3,1.1,.1,'eV'),0,100),
      domain(ctl('hopping','跃迁积分','Hopping',.1,1,.25,.05,'eV'),.0001,100),
      domain(ctl('pitch','晶格间距','Lattice spacing',.1,1,.3,.01,'nm'),1e-4,100)],
    duration:6,compare:['states',0,1],
    fields:[['flow','电流相对值','Relative current','',6],['valence','价带电子','Valence electrons','',0],
      ['conduction','导带电子','Conduction electrons','',0],['speed','速度单位','Velocity unit','m/s',6],['shift','波数相移','Shift in ka','°',5]],
    inline:['flow','shift'],
    data:(p,t)=>{const a=bandState(p,t);return [a.total,a.occupied,Number(p.states===2),a.unit,p.kick!*t/6]},
    marks:()=>[stop('start','无冲量','Initial',0),stop('mid','冲量一半','Half kick',3),stop('end','冲量结束','After kick',6)],
    frame:(p,t)=>'Δka = '+digits(p.kick!*t/6,5)+'°',
    hint:['拖相移，再把价带填满。看正负两行是怎么抵消的。最后把一个电子移到上面那条带。','Drag the shift, then fill the band. Compare the two directions. Lift one electron into the upper band.'],
    note:(p,_t,zh)=>p.states===1?(zh?'每个波数都被占了。相隔 π 的两项始终大小相同、方向相反，总和为 0。':'Every state is occupied. Terms a half-turn apart cancel for every shift.'):
      p.states===2?(zh?'移走一个价带电子，又多一个导带电子。这两处变化对电流的贡献同向。':'A missing valence electron and an added conduction electron change the current in the same direction.'):
      (zh?'部分填充时，有些速度项没有相反项抵消。冲量可以改变合电流。':'A partial band leaves some velocities unpaired. A kick can change the current.'),
    assume:['一维对称双带，各 12 个等距波数，只计一个自旋。比较瞬时响应，电流按正电荷方向计，忽略散射、跨带跃迁和稳态电阻。','Symmetric 1D bands with 12 k values each, one spin. Conventional current just after a kick. No scattering, driven interband transitions or DC resistance.'],
    caption:['横轴 ka，纵轴能量。短线是各电子的电流贡献，空圈表示空态。','Horizontal ka, vertical energy. Strokes give electron current contributions. Empty circles are vacant states.'],
    math:[tex`E_\pm=\pm[E_g/2+2J(1-\cos ka)]`,tex`v=\hbar^{-1}\partial_k E,\quad I_*=-\sum v/(2Ja/\hbar)`],
    source:'University of Northern Iowa, Modern Materials ch. 5 · Illinois Phys 525 Semiconductors',
  }),
  junction:lab({
    cue:/\bp[- ]?n\s*结|PN结|PN 结|半导体二极管|二极管.{0,6}(?:正偏|反偏)|空穴(?:导电|运动|电流|迁移|与结电流|(?:向[左右])?移动)|肖克利方程|场效应(?:管|晶体管)|MOS管|晶体管|p.n junction|pn junction|hole (?:motion|transport|current)|nmos|mosfet|field.effect transistor|\btransistors?\b/i,
    title:['PN 结、空穴与场效应晶体管','PN junction, holes and MOSFET'],
    why:['空穴向右移动时，哪一个原子去了右边？给晶体管加大漏极电压，为什么电流会趋平？','When a hole moves right, which atom went right? Why does transistor current flatten at high drain bias?'],
    controls:[pick('device','器件','Device',[['PN 结','PN junction'],['nMOS','nMOS']]),
      domain(ctl('bias','正向偏压','Diode bias',-.2,.65,.1,.01,'V'),-10,2),
      domain(ctl('saturation','反向饱和电流','Saturation current',.01,20,1,.01,'nA'),1e-15,1e12),
      domain(ctl('kelvin','结温','Temperature',220,420,300,1,'K'),50,1000),
      voltage('gate','栅源电压','Gate voltage',3,true),voltage('threshold','阈值电压','Threshold',1),voltage('drain','漏源电压','Drain voltage',4),
      domain(ctl('factor','导电参数','Device factor',.2,5,1,.1,'mA/V²'),1e-9,1e9)],
    duration:6,primary:'bias',compare:p=>p.device?{...p,gate:p.gate===0?3:0}:{...p,bias:p.bias===0?.1:0},
    fields:[['diodeI','结电流','Diode current','nA',6],['thermal','热电压','Thermal voltage','mV',6],
      ['drainI','漏电流','Drain current','mA',6],['cut','饱和起点','Saturation onset','V',5],['regime','工作区','Region']],
    data:(p,t,zh)=>{
      if(!p.device){const a=diode(p,t);return [a.current,1000*a.thermal,'—','—','—']}
      const a=channel(p,t)
      return ['—','—',a.current,a.over||'—',(zh?['截止','线性','饱和']:['Cutoff','Linear','Saturation'])[a.regime]!]
    },
    inline:['diodeI','drainI','regime'],
    marks:p=>{const start=stop('start','起始','Start',0),end=stop('end','终点','End',6)
      if(!p.device)return p.bias?[start,stop('hop','移动一格','One site',1.5),stop('mid','移动两格','Two sites',3),end]:[start,end]
      const a=channel(p,6)
      return a.over>0&&a.over<a.v?[start,stop('pinch','漏端夹断','Pinch-off',6*a.over/a.v),end]:[start,end]},
    frame:(p,t,zh)=>p.device?'VDS = '+digits(channel(p,t).v,5)+' V':(zh?'空位移动 ':'Site shift ')+digits(diode(p,t).x,4),
    hint:['把偏压从正调到负，看固定格点和正在补位的电子。换到 nMOS，拖栅压和漏压。','Reverse the bias. Track the lattice and the filling electron. In nMOS, drag gate and drain voltages.'],
    note:(p,t,zh)=>p.device?(channel(p,t).regime===2?(zh?'漏端的反型电荷趋近 0，载流子仍能穿过耗尽区。理想长沟道电流趋平。':'The drain end pinches off. Carriers still cross the depletion region. Long-channel current levels off.'):
      (zh?'栅压超过阈值才有反型沟道。曲线随栅压重新计算。':'Inversion needs gate voltage above threshold. The curve follows that voltage.')):
      (p.bias?(zh?'相邻电子补进空位，空位往相反方向走。带电的杂质离子留在原位。':'An electron fills a vacancy. The vacancy moves oppositely and dopant ions stay put.'):
        (zh?'零偏压时扩散与漂移抵消，净流为 0。微观热运动仍在。':'At zero bias diffusion balances drift. Thermal motion continues with zero net current.')),
    assume:['理想 PN 结，理想因子 1，给定饱和电流，忽略击穿、高注入和串联电阻。nMOS 取长沟道平方律，无调制和亚阈值电流。','Ideal PN diode, ideality one, fixed saturation current. No breakdown, high injection or series resistance. Long-channel nMOS, no modulation or subthreshold current.'],
    caption:['只画 P 侧空穴净移动方向，步速不代表电流。nMOS 厚度表示反型电荷量。','P-side net hole direction only. Animation speed is arbitrary. nMOS thickness represents inversion charge.'],
    math:[tex`I=I_s(e^{V/V_T}-1),\quad V_T=k_BT/e`,tex`U=\max(V_{GS}-V_{th},0),\quad v=\min(V_{DS},U)`,
      tex`I_D=K(Uv-v^2/2)`],
    source:'MIT 3.15 PN junction lecture 4–6 · USC, The MOS Field-Effect Transistor, ch. 5',
  }),
}
