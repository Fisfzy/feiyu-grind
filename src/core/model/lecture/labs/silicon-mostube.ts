import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'
import {channel} from './starlight-carriers.js'

// 与 junction 共用长沟道电流和渐变沟道电荷。Cox 用 μF/cm²，μn 用 cm²/(V·s)。
export const oxide=.2,mobility=500
const gateStop=(p:Params)=>!p.gate?0:!p.drain?6:2
const same=(a:number,b:number)=>Math.abs(a-b)<=8*Number.EPSILON
export function probeMos(p:Params,t:number){
  const split=gateStop(p),threshold=p.threshold!,ratio=p.ratio!,probe=p.probe!
  const g=split===0?0:p.gate!*clamp(t/split)
  const gate=same(g,threshold)?threshold:g
  const v=split===6?0:p.drain!*clamp((t-split)/(6-split))
  const factor=mobility*oxide*ratio/1000
  const base=channel({gate,threshold,drain:v,factor},6),over=base.over
  const drain=same(v,over)?over:v,current=base.I(drain)
  const state=!over?'off':drain<over?'linear':drain===over?'knee':'saturation'
  // 漏端用解析极限，避开根号下两项相消。夹断后探针 100% 指向反型层末端。
  const right=oxide*Math.max(0,over-drain)
  const charge=(x:number)=>x>=1?right:oxide*base.charge(clamp(x))
  const local=charge(probe/100)
  // 将 U−|Qi|/Cox 有理化，在靠近源端时仍可分辨很小的电势。
  const potential=over?(2*current/factor)*(probe/100)/(over+local/oxide):null
  const extra=over?Math.max(0,drain-over):null
  return {gate,threshold,ratio,drain,over,probe,factor,current,state,local,right,potential,extra,charge,I:base.I} as const
}
export function modeName(s:ReturnType<typeof probeMos>['state'],zh:boolean){
  return s==='off'?(zh?'截止':'Cutoff'):s==='linear'?(zh?'线性区':'Linear'):
    s==='knee'?(zh?'刚好夹断':'Pinch-off'):(zh?'饱和区':'Saturation')
}
function note(p:Params,t:number,zh:boolean){
  const a=probeMos(p,t)
  if(!a.over)return zh?'栅压还没超过阈值。这个模型忽略亚阈值电流，此时没有强反型沟道。':
    'Gate bias has yet to exceed threshold. This model ignores subthreshold current. There is no strong inversion channel.'
  if(!a.drain)return zh?'源漏等电位。反型层已经连通，沿沟道的电场为零，漏电流仍为零。':
    'The inversion layer is continuous. Source and drain sit at the same potential, so the lateral field and drain current are zero.'
  const local=zh?`离源端 ${a.probe}% 处，|Qi| = ${fmt(a.local,4)} μC/cm²。`:`At ${a.probe}% from the source, |Qi| = ${fmt(a.local,4)} μC/cm². `
  return local+(a.state==='linear'?(zh?'向漏端走，局部栅压余量变小，反型电荷随之减少。':'The local gate overdrive and inversion charge both decrease toward the drain.'):
    (zh?`漏端夹断，电子仍被电场扫向漏极。电流保持在 ${fmt(a.current,4)} mA。`:`At pinch-off the field still sweeps electrons into the drain. Current holds at ${fmt(a.current,4)} mA.`))
}
export const mostube=lab({
  title:['nMOS 沟道与夹断','nMOS channel and pinch-off'],
  cue:/(?:长沟道|栅压|反型层).{0,12}(?:沟道|漏电流|栅压)|沟道(?:与|和)?夹断|夹断(?:电压|点|区|现象)|反型(?:层|电荷|沟道)|(?:MOS(?:FET)?|场效应管).{0,26}(?:沟道|夹断|反型|栅压|漏压|输出特性|饱和|pinch|saturation|channel|gate voltage|output characteristic)|(?:long.channel|pinch.off).{0,12}MOS|inversion (?:charge|layer|channel)/i,
  why:['漏端夹断了，整条沟道都没了吗？','Does pinch-off erase the whole channel?'],
  controls:[ctl('gate','栅压终值 VGS','Final VGS',0,4,3,.05,'V'),ctl('drain','漏压终值 VDS','Final VDS',0,4,3,.05,'V'),
    ctl('probe','探针 x/L','Probe x/L',0,100,75,1,'%'),ctl('threshold','阈值 VT','Threshold VT',.5,2,1,.05,'V'),
    ctl('ratio','宽长比 W/L','Width/length W/L',2,12,10,1)],
  primary:'gate',duration:6,compare:['probe',100,75],
  fields:[['local','探针 |Qi|','Probe |Qi|','μC/cm²',5],['current','漏电流 ID','Drain current ID','mA',5],
    ['right','漏端 |Qi|','Drain end |Qi|','μC/cm²',5],['state','工作区','Region'],['vg','VGS','VGS','V',5],
    ['vd','VDS','VDS','V',5],['potential','探针处沟道电势','Channel potential at probe','V',5],
    ['extra','夹断区压降','Drop beyond pinch-off','V',5],['factor','电流系数 K','Device factor K','mA/V²',4],
    ['probe','位置 x/L','Position x/L','%',0]],
  inline:['local','current','state','vg','vd','probe','potential','extra'],
  data:(p,t,zh)=>{
    const a=probeMos(p,t),absent=zh?'无沟道':'No channel'
    return [a.local,a.current,a.right,modeName(a.state,zh),a.gate,a.drain,a.potential??absent,a.extra??absent,a.factor,a.probe]
  },
  marks:(p,end)=>{
    const g=gateStop(p),over=p.gate!-p.threshold!,d=p.drain!
    const at=(v:number)=>g+(end-g)*v/d
    return [stop('start','两端为零','Both zero',0),
      ...(over>0?[stop('threshold','栅压到阈值','Threshold',g*p.threshold!/p.gate!)]:[]),
      ...(g>0&&g<end?[stop('gate','仅加栅压','Gate only',g)]:[]),
      ...(over>0&&d>0?[stop('linear','线性区','Linear',at(Math.min(over,d)/2))]:[]),
      ...(over>0&&d>over&&!same(d,over)?[stop('pinch','漏端夹断','Pinch-off',at(over))]:[]),
      stop('end','终点','End',end)]
  },
  frame:(p,t)=>{const a=probeMos(p,t);return `VGS ${fmt(a.gate)} V · VDS ${fmt(a.drain)} V`},
  forecast:{direct:true,at:'end',label:'探针 |Qi|',en:'Probe |Qi|',unit:'μC/cm²',digits:4,
    scale:()=>({min:0,max:.8,step:.01,start:0}),read:(p,t)=>probeMos(p,t).local,
    explain:(p,t,zh)=>{
      const a=probeMos(p,t),u=fmt(a.local/oxide,4)
      return !a.over?note(p,t,zh):zh?`这里的栅压余量是 ${u} V。乘以单位面积栅氧电容，就得到探针处的电荷面密度大小。`:
        `The local overdrive is ${u} V. Multiply by the oxide capacitance per area to get the charge magnitude per area.`
    }},
  given:(p,zh)=>(zh?'长沟道 nMOS，源极和体区接地。':'Long-channel nMOS, source and body grounded. ')+
    `VGS = ${p.gate} V, VDS = ${p.drain} V, VT = ${p.threshold} V, Cox = 0.2 μF/cm², x/L = ${p.probe}%.`,
  hint:['横拖栅极、漏压曲线上的点或沟道探针。点 W/L 改宽长比。','Slide the gate marker, drain-curve point or channel probe sideways. Tap W/L to change the width ratio.'],
  caption:['青色厚度表示反型电荷面密度大小，蓝箭头表示电子方向。夹断后，探针 100% 指向反型层末端。','Teal thickness tracks inversion charge per area. Blue arrows follow electrons. After pinch-off, 100% samples the end of the inversion layer.'],
  assume:['长沟道渐变沟道近似，体源短接，μn = 500 cm²/(V·s)，Cox = 0.2 μF/cm²。忽略亚阈值电流、体效应和沟道长度调制。先升栅压，再升漏压。截面为示意。','Long-channel gradual approximation with body tied to source, μn = 500 cm²/(V·s), Cox = 0.2 μF/cm². Ignore subthreshold current, body effect and channel length modulation. Sweep gate then drain. Schematic section.'],
  math:[tex`U=\max(V_{GS}-V_T,0),\quad v=\min(U,V_{DS})`,tex`K=\mu_n C_{ox}W/L,\quad I_D=Kv(U-v/2)`,
    tex`|Q_i(x)|=C_{ox}\sqrt{U^2-\frac{2I_D}{K}\frac{x}{L}}`],
  note,feedback:note,
  still:p=>!p.gate&&!p.drain?'Both biases are zero. Raise the gate or drain voltage to sweep.':undefined,
  source:'MIT 6.012 Lectures 10–11, gradual channel approximation · C. Hu, Modern Semiconductor Devices, ch. 6',
})
