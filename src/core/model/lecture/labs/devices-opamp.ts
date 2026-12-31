import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'

// 电压用 V，电阻用 kΩ，电流用 mA。横轴按输入电压扫描，不是瞬态响应。
export function nonInverting(p:Params,vin:number){
  const rf=p.rf!,rg=p.rg!,limit=p.limit!,gain=1+rf/rg
  const knee=limit/gain,raw=gain*vin
  // 拐点同时满足两条支路。单独区分恰好碰到限值和已经过驱。
  const edge=Math.abs(Math.abs(raw)-limit)<=Number.EPSILON*4*limit
  const clipped=!edge&&Math.abs(raw)>limit
  const linear=edge?Math.sign(vin)*limit:raw
  const output=clipped?Math.sign(vin)*limit:linear
  const minus=clipped?output/gain:vin
  return {vin,rf,rg,limit,gain,knee,linear,output,minus,error:vin-minus,
    current:output/(rf+rg),clipped,edge}
}
export const amplifier=(p:Params,t:number)=>nonInverting(p,p.vin!*clamp(t/6))

export function ampRegion(a:ReturnType<typeof amplifier>,zh:boolean){
  if(a.edge)return zh?'刚到限值':'At the limit'
  if(!a.clipped)return zh?'线性区':'Linear'
  return a.output>0?zh?'上限幅':'Upper clip':zh?'下限幅':'Lower clip'
}

function reason(p:Params,t:number,zh:boolean){
  const a=amplifier(p,t),target=fmt(a.linear),out=fmt(a.output),feedback=fmt(a.minus)
  if(a.edge)return zh?'输出刚好到限值，两输入端仍等电位。再增大输入幅度就会限幅。':
    'The output just reaches its limit. The inputs still match. A larger input magnitude clips the output.'
  if(a.clipped)return zh?`线性公式会给出 ${target} V，实际只能到 ${out} V。分压后反相端只有 ${feedback} V。`:
    `The linear formula gives ${target} V. The output stops at ${out} V, so the divider returns ${feedback} V.`
  return zh?`输出经两只电阻分压回到反相端。负反馈使它跟随同相端的 ${fmt(a.vin)} V。`:
    `The divider feeds the output back to the − input. Feedback keeps it at the + input voltage of ${fmt(a.vin)} V.`
}

export const opamp=lab({
  cue:/运算放大器|运放|同相放大(?:器|电路)|非反相放大|(?:负反馈|反相端).{0,16}虚短|虚短.{0,16}(?:限幅|饱和|失效)|\bop[ -]?amp\b|operational amplifier|non[ -]?inverting amplifier/i,
  title:['同相运放与限幅','Op-amp clipping'],
  why:['运放限幅后，两端还等电位吗？','Do the inputs still match after clipping?'],
  controls:[
    ctl('vin','输入终值','Final input',-4,4,3,.1,'V'),
    ctl('rf','反馈电阻 Rf','Feedback Rf',1,40,20,.5,'kΩ'),
    ctl('rg','接地电阻 Rg','Ground leg Rg',5,20,10,.5,'kΩ'),
    ctl('limit','对称输出限值','Output limit ±',2,12,6,.5,'V'),
  ],
  duration:6,primary:'vin',compare:['rf',5,20],
  fields:[['output','输出电压','Output voltage','V',4],['plus','同相端','+ input','V',4],
    ['minus','反相端','− input','V',4],['error','输入端电压差','Input difference','V',4],
    ['gain','线性增益','Linear gain','',4],['target','线性外推','Linear estimate','V',4],
    ['knee','临界输入幅度','Input limit','V',4],['current','输出向分压支路的电流','Divider current from output','mA',5],
    ['region','工作状态','Operating region']],
  inline:['output','plus','minus','error','gain','target','region'],
  data:(p,t,zh)=>{
    const a=amplifier(p,t)
    return [a.output,a.vin,a.minus,a.error,a.gain,a.linear,a.knee,a.current,ampRegion(a,zh)]
  },
  marks:(p,end)=>{
    const a=amplifier(p,end),k=a.edge?end:a.clipped?end*a.knee/Math.abs(a.vin):null
    return [stop('start','输入为零','Zero',0),
      stop('linear','线性段','Linear',(k??end)/2),
      ...(k!==null&&k<end?[stop('knee','刚到限值','Knee',k)]:[]),
      stop('end',a.edge?'终点 · 临界':'终点',a.edge?'End · knee':'End',end)]
  },
  frame:(p,t)=>`Vin = ${fmt(amplifier(p,t).vin)} V`,
  forecast:{direct:true,at:'end',label:'输出电压',en:'Output voltage',unit:'V',digits:3,
    scale:()=>({min:-12,max:12,step:.1,start:0}),read:(p,t)=>amplifier(p,t).output,explain:reason},
  given:(p,zh)=>zh?`理想同相运放。输入 ${p.vin} V，Rf = ${p.rf} kΩ，Rg = ${p.rg} kΩ。输出限于 ±${p.limit} V。`:
    `Ideal non-inverting op-amp. Input ${p.vin} V, Rf = ${p.rf} kΩ, Rg = ${p.rg} kΩ. Output limited to ±${p.limit} V.`,
  hint:['拖同相端蓝点或曲线上的点改输入，横拖电阻箭头改分压比。','Drag the + input or curve marker to change Vin. Slide a resistor arrow to change feedback.'],
  note:reason,feedback:reason,
  still:p=>p.vin===0?'Zero input holds both inputs and the output at 0 V. Change vin to see a sweep.':undefined,
  caption:['ΔV = V+ − V−。理想输入电流为零，斜虚线表示线性外推。','ΔV = V+ − V−. Zero input current. The sloping dashed line is the linear estimate.'],
  assume:['同相负反馈，开环增益和输入电阻取无穷大，输出限值对称。忽略共模范围、输出电流限制和动态效应。从零扫描至设定输入。','Non-inverting feedback, infinite open-loop gain and input resistance, symmetric hard limits. Ignore common-mode, drive and rate limits. Sweep from zero to the selected input.'],
  math:[tex`G=1+R_f/R_g,\quad V_o=\max(-L,\min(L,GV_i))`,tex`V_-=\frac{R_g V_o}{R_f+R_g}`],
  source:'MIT 6.310 Prelab 5, Non-inverting amplifier · HMC E84 Operational Amplifier, saturation rails · ideal static limit',
})
