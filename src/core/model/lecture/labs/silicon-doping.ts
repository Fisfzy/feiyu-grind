import {clamp,ctl,fmt,lab,type Params,stop,tex} from './lab-kit.js'
import {density,ni,thermal} from './silicon-material.js'

const unit=1e13
// 在 ΔEF/kT 上等间隔取平衡样本，让接近补偿的窄区也可回看。不是掺杂动力学。
const position=(net:number)=>Math.asinh(net*unit/(2*ni))
export function doped(p:Params,t:number){
  const donor=p.donor!,last=p.acceptor!,f=clamp(t/6)
  const a=position(donor),b=position(donor-last)
  const scan=a+(b-a)*f
  const delta=f===0||last===0?donor*unit:f===1?(donor-last)*unit:Math.abs(scan)<1e-14?0:2*ni*Math.sinh(scan)
  const acceptor=f===1?last:clamp(donor-delta/unit,0,last)
  // n-p=ND-NA，np=ni²。先求多数载流子，避免两个相近大数相减造成消减误差。
  const majority=(Math.abs(delta)+Math.hypot(delta,2*ni))/2,minority=ni**2/majority
  const n=delta>=0?majority:minority,h=delta>=0?minority:majority
  return {donor,acceptor,delta,n,h,ef:thermal*Math.log(n/ni)}
}
function state(net:number,zh:boolean){
  return net===0?(zh?'等量补偿':'Balanced'):net>0?(zh?'n 型':'n-type'):(zh?'p 型':'p-type')
}
function explain(p:Params,t:number,zh:boolean){
  const {n,h,delta,ef,donor}=doped(p,t)
  if(delta===0)return (donor?(zh?'两类离子数量相等。':'The two ion densities match. '):(zh?'没有掺杂。':'No dopants. '))+
    (zh?'热激发仍产生电子和空穴，各有 10¹⁰ cm⁻³。费米能级回到 Ei。':'Thermal excitation still gives 10¹⁰ cm⁻³ of each carrier. The Fermi level is at Ei.')
  return zh?`${delta>0?'施主多，电子占多数':'受主多，空穴占多数'}。n ≈ ${density(n)}，p ≈ ${density(h)} cm⁻³。费米能级比 Ei ${ef>0?'高':'低'} ${fmt(Math.abs(ef),4)} eV。`:
    `${delta>0?'Excess donors favor electrons':'Excess acceptors favor holes'}. n ≈ ${density(n)}, p ≈ ${density(h)} cm⁻³. The Fermi level is ${fmt(Math.abs(ef),4)} eV ${ef>0?'above':'below'} Ei.`
}

export const doping=lab({
  title:['硅掺杂与费米能级','Silicon doping and the Fermi level'],
  cue:/(?:[np]\s*型.{0,9})?(?:[np]\s*型)\s*(?:半导体|硅)|[np][- ]type (?:doping|silicon|semiconductors?)|掺杂.{0,10}(?:费米能级|多数载流子)|硅.{0,10}掺杂|半导体.{0,12}(?:掺杂|费米能级|多数载流子)|(?:施主|受主).{0,18}(?:施主|受主|补偿|能级|掺杂)|补偿掺杂|费米能级.{0,12}(?:硅|掺杂|半导体)|(?:silicon|semiconductor).{0,18}(?:doping|fermi level)|(?:doped|compensated|intrinsic) (?:silicon|semiconductor)|donor.{0,20}acceptor/i,
  why:['施主和受主相互补偿，载流子就没了吗？','Does compensation remove every mobile carrier?'],
  controls:[ctl('donor','施主 ND','Donors ND',0,10,4,.1,'×10¹³ cm⁻³'),ctl('acceptor','受主终值 NA','Final acceptors NA',0,10,8,.1,'×10¹³ cm⁻³')],
  duration:6,primary:'acceptor',compare:p=>({...p,acceptor:p.acceptor!==p.donor?p.donor!:p.donor===0?4:0}),
  fields:[['ef','EF − Ei','EF − Ei','eV',3],['n','电子浓度 n','Electrons n','cm⁻³',3],['holes','空穴浓度 p','Holes p','cm⁻³',3],
    ['net','ND − NA','ND − NA','cm⁻³',3],['type','导电类型','Type'],['na','受主浓度','Acceptors','cm⁻³',4],
    ['nd','施主浓度','Donors','cm⁻³',4],['gap','禁带宽度','Band gap','eV',2]],
  inline:['ef','n','holes','net','type','na','nd'],
  data:(p,t,zh)=>{
    const a=doped(p,t)
    return [a.ef,density(a.n),density(a.h),density(a.delta),a.delta===0&&!a.donor?(zh?'本征':'Intrinsic'):state(a.delta,zh),
      density(a.acceptor*unit,6),density(a.donor*unit),1.12]
  },
  marks:(p,end)=>{
    const d=p.donor!,max=p.acceptor!,s=position(d),range=s-position(d-max)
    const time=(delta:number)=>end*(s-position(delta))/range
    return [stop('start','未加受主','No acceptors',0),
      ...(d>.01&&d-max<.01-1e-14?[stop('nSide','补偿前','Before balance',time(.01))]:[]),
      ...(d>0&&max>d?[stop('balance','等量补偿','Balance',time(0))]:[]),
      ...(max-d>.01+1e-14&&d>0?[stop('pSide','补偿后','After balance',time(-.01))]:[]),
      stop('end','终点','End',end)]
  },
  frame:(p,t)=>`NA = ${fmt(doped(p,t).acceptor,5)} ×10¹³ cm⁻³`,
  forecast:{direct:true,at:'end',label:'EF − Ei',en:'EF − Ei',unit:'eV',digits:3,
    scale:()=>({min:-.56,max:.56,start:0,step:.01}),read:(p,t)=>doped(p,t).ef,explain},
  given:(p,zh)=>(zh?'均匀硅，300 K。':'Uniform Si, 300 K. ')+
    `ND = ${p.donor} ×10¹³, NA = ${p.acceptor} ×10¹³, ni = 10¹⁰ cm⁻³. Ei = 0 eV.`,
  hint:['横拖两排离子的端点。点 ND = NA，让受主和施主一样多。','Drag either row horizontally. Tap ND = NA to match the acceptors to the donors.'],
  caption:['每格代表 10¹³ cm⁻³，晶格只示意掺杂量。右图的浓度按对数刻度读。','Each site represents 10¹³ cm⁻³ of dopant. Read carrier densities on the logarithmic scale at right.'],
  assume:['均匀硅，300 K 热平衡，浅杂质完全电离，非简并。取 ni = 10¹⁰ cm⁻³，Ei 近似在 1.12 eV 禁带中央。逐个比较平衡样本，接近等量处放慢。','Uniform nondegenerate silicon at 300 K in equilibrium with fully ionized shallow dopants. Use ni = 10¹⁰ cm⁻³ and Ei at midgap (gap 1.12 eV). The sweep samples equilibrium states more finely near balance.'],
  math:[tex`n-p=N_D-N_A,\quad np=n_i^2`,tex`E_F-E_i=kT\ln(n/n_i)`],
  note:explain,feedback:explain,
  still:p=>!p.acceptor?'Acceptor density stays at zero. Increase NA to compare samples.':undefined,
  source:'MIT 6.012 Lecture 1, compensated silicon · C. Hu, Modern Semiconductor Devices, ch. 1.8–1.9',
})
