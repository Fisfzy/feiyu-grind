import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'
import {ni,thermal} from './silicon-material.js'

const epsilon=11.7*8.8541878128e-14,q=1.602176634e-19 // F/cm、C
export function abrupt(p:Params,t:number){
  const na=p.na!,nd=p.nd!,last=p.bias!,f=clamp(t/6)
  const v=f===1?last:(last+.8)*f-.8,bias=Math.abs(v)<1e-15?0:v
  const builtIn=thermal*Math.log(na*nd*1e32/ni**2),barrier=builtIn-bias
  // W² = coefficient × (Vbi − Va)，W 以 μm 计。n 侧在右，内建电场指向 −x。
  const coefficient=2*epsilon/q*(1/na+1/nd)*1e-8
  const width=Math.sqrt(coefficient*barrier),xp=width*nd/(na+nd),xn=width*na/(na+nd)
  const peak=-20*barrier/width // kV/cm
  const field=(x:number)=>x<=-xp||x>=xn?0:peak*(x<0?1+x/xp:1-x/xn)
  const biasAtN=(length:number)=>builtIn-(Math.max(0,length)*(na+nd)/na)**2/coefficient
  return {na,nd,bias,builtIn,barrier,width,xp,xn,peak,field,biasAtN,
    fixed:na*xp,ratio:Math.exp(bias/thermal),flow:Math.sign(bias)}
}
// 按最宽的反偏帧给两侧留边，播放时不换尺。先猜与边界拖动也用同一物理长度。
export function halfSpan(p:Params){
  const {xp,xn}=abrupt(p,0),reach=Math.max(xp,xn)
  return [.5,.75,1,1.5].find(half=>reach<=.93*half)??2
}
function note(p:Params,t:number,zh:boolean){
  const a=abrupt(p,t)
  if(!a.flow)return zh?'零偏时仍有内建电场。对每种载流子，扩散和漂移相互抵消，净电流为零。':
    'At zero bias the built-in field remains. Drift and diffusion balance for each carrier, so net current is zero.'
  const msg=a.flow>0?(zh?'正偏使势垒降低，耗尽区收窄。净电流从 p 到 n。':'Forward bias lowers the barrier and narrows the depletion region. Net current runs from p to n.'):
    (zh?'反偏使势垒升高，耗尽区加宽。微小反向电流从 n 到 p。':'Reverse bias raises the barrier and widens the depletion region. A small current runs from n to p.')
  return msg+(zh?`两侧电荷量相等，xn/xp = NA/ND = ${fmt(a.na/a.nd)}。`:` Equal charge magnitudes give xn/xp = NA/ND = ${fmt(a.na/a.nd)}.`)
}

export const pnfield=lab({
  title:['PN 结的耗尽区与电场','PN junction depletion field'],
  cue:/耗尽(?:层|区|宽度)|空间电荷区|(?:PN|p[- ]n|硅结|二极管).{0,18}(?:势垒|内建|漂移|扩散|电场|结宽|载流子)|(?:扩散|漂移).{0,14}(?:漂移|扩散|PN结)|(?:pn|p[- ]n|junction|diode).{0,24}(?:depletion|built.in|electric field|barrier|drift|diffusion)|depletion (?:width|region|layer)|drift.{0,12}diffusion/i,
  why:['两侧电荷一样多，耗尽区就一样宽吗？','Does equal charge on each side mean equal depletion widths?'],
  controls:[ctl('bias','末端偏压 Vp − Vn','Final bias Vp − Vn',-.8,.4,.4,.02,'V'),
    ctl('na','p 侧 NA','p side NA',.1,10,4,.1,'×10¹⁶ cm⁻³'),
    ctl('nd','n 侧 ND','n side ND',.1,10,1,.1,'×10¹⁶ cm⁻³')],
  duration:6,primary:'bias',compare:['nd',4,1],
  fields:[['xn','n 侧宽度 xn','n width xn','μm',4],['xp','p 侧宽度 xp','p width xp','μm',4],
    ['width','总宽 W','Total W','μm',4],['barrier','势垒电压','Barrier','V',5],
    ['field','结面电场 E(0)','Field E(0)','kV/cm',3],['flow','净电流','Net current'],
    ['builtIn','内建电势差','Built-in potential','V',5],['fixed','每侧离子面密度','Ion count per area on each side','×10¹² cm⁻²',5],
    ['ratio','正反向通量比','Forward/reverse flux ratio','',4],['bias','外加偏压','Applied bias','V',4]],
  inline:['xn','xp','width','barrier','field','flow','bias'],
  data:(p,t)=>{
    const a=abrupt(p,t)
    return [a.xn,a.xp,a.width,a.barrier,a.peak,a.flow===0?'0':a.flow>0?'p → n':'n → p',a.builtIn,a.fixed,Number(a.ratio.toPrecision(4)),a.bias]
  },
  marks:(p,end)=>{
    const at=(v:number)=>(v+.8)/(p.bias!+.8)*end
    return [stop('start','反偏 −0.8 V','Reverse −0.8 V',0),
      ...(p.bias!>-.6?[stop('reverse','反偏 −0.6 V','Reverse −0.6 V',at(-.6))]:[]),
      ...(p.bias!>0?[stop('zero','零偏','Zero bias',at(0))]:[]),
      ...(p.bias!>.2?[stop('forward','正偏 0.2 V','Forward 0.2 V',at(.2))]:[]),
      stop('end','终点','End',end)]
  },
  frame:(p,t)=>`Vp − Vn = ${fmt(abrupt(p,t).bias)} V`,
  forecast:{direct:true,at:'end',label:'n 侧宽度 xn',en:'n width xn',unit:'μm',digits:4,
    scale:p=>({min:0,max:halfSpan(p),step:.005,start:halfSpan(p)/2}),read:(p,t)=>abrupt(p,t).xn,explain:note},
  given:(p,zh)=>(zh?'硅突变结，左 p 右 n。':'Abrupt junction, p left and n right. ')+
    `NA = ${p.na} ×10¹⁶, ND = ${p.nd} ×10¹⁶ cm⁻³. Vp − Vn = ${p.bias} V.`,
  hint:['横拖 n 侧边界或偏压标记。点 NA、ND 改掺杂，比较两侧宽度。','Drag the n edge or bias marker sideways. Tap NA or ND to change doping and compare widths.'],
  caption:['负号和正号标出耗尽区内固定离子。箭头表示粒子运动方向，长度不表示流量。电场三角形面积换算单位后给出势垒电压。','Signs mark exposed fixed ions. Arrows show particle directions with schematic lengths. The area under the field magnitude gives the barrier voltage.'],
  assume:['300 K 硅突变结，ni = 10¹⁰ cm⁻³，相对介电常数 11.7。耗尽近似，低注入，外加电压落在结区。忽略复合、串联电阻与击穿。以 p 到 n 为正电流方向。','Abrupt Si at 300 K, ni = 10¹⁰ cm⁻³, relative permittivity 11.7. Low injection and depletion approximation. Bias drops across the junction. No junction recombination, series resistance or breakdown. Positive current runs from p to n.'],
  math:[tex`V_{bi}=V_T\ln(N_A N_D/n_i^2)`,tex`N_A x_p=N_D x_n`,
    tex`W^2=\frac{2\varepsilon_s}{q}(\frac1{N_A}+\frac1{N_D})(V_{bi}-V_a)`,
    tex`E(0)=-2(V_{bi}-V_a)/W`],
  note,feedback:note,
  still:p=>p.bias===-.8?'Bias stays at −0.8 V. Increase the final bias to sweep.':undefined,
  source:'MIT 6.012 Lectures 4–6 · C. Hu, Modern Semiconductor Devices, ch. 4',
})
