import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,stop,tex} from './lab-kit.js'
const sinc=(v:number)=>Math.abs(v)<1e-6?1-v*v/6:Number.isInteger(v/Math.PI)?0:Math.sin(v)/v
export function buildLight(p:Params,t:number){
  const L=p.length!,q=p.mismatch!,z=L*t/6,coherence=q?Math.PI/Math.abs(q):null
  const at=(x:number)=>{
    const angle=q*x/2,s=x/L*sinc(angle)
    return {re:s*Math.cos(angle),im:s*Math.sin(angle),relative:100*s*s}
  }
  return {L,q,z,coherence,at,now:at(z),wavelength:p.wave!/2}
}
export const optics:Collection={
  doubling:lab({
    cue:/^(?:讲讲)?倍频(?:怎么回事)?$|非线性光学|光学倍频|倍频晶体|倍频效应|二次谐波(?:产生|生成)|二倍频|相位匹配|second.harmonic generation|nonlinear optics|optical frequency doubling|phase matching/i,
    title:['非线性光学、倍频与相位匹配','Nonlinear optics and second-harmonic generation'],
    why:['前半段晶体已经产生倍频光，后半段再加同样长，出口一定更亮吗？','The first half generates a second harmonic. Does another equal length have to brighten the output?'],
    controls:[domain(ctl('length','晶体长度 L','Length L',.1,5,2,.1,'mm'),1e-6,1e4,'positive crystal length'),
      domain(ctl('mismatch','波矢失配 Δk','Mismatch Δk',-6,6,Math.PI,.1,'rad/mm'),-1e6,1e6),
      domain(ctl('wave','入射真空波长','Input vacuum wavelength',400,2000,1064,5,'nm'),1,1e7,'positive input vacuum wavelength in nm')],
    duration:6,compare:['mismatch',0,Math.PI],
    fields:[['relative','相对完全匹配强度','Relative intensity','%',6],['z','传播距离','Propagation','mm',6],
      ['lambda','倍频真空波长','Doubled wavelength','nm',6],['length','相干长度','Coherence length','mm',6]],
    data:(p,t,zh)=>{const a=buildLight(p,t)
      return [a.now.relative,a.z,a.wavelength,a.coherence??(zh?'无失配':'Matched')]},
    inline:['relative','z','lambda'],
    marks:p=>{
      const {coherence:c,L}=buildLight(p,6)
      return [stop('start','入射','Input',0),...(c&&c<L?[stop('peak','首次相长峰','First crest',6*c/L)]:[]),
        ...(c&&2*c<L?[stop('null','首次相消','First zero',12*c/L)]:[]),stop('end','出口','Exit',6)]
    },
    forecast:{at:'end',label:'出口相对强度',en:'Relative exit intensity',unit:'%',direct:true,
      scale:()=>({min:0,max:100,start:50,step:.1}),read:(p,t)=>buildLight(p,t).now.relative,
      explain:(p,_t,zh)=>p.mismatch?(zh?'各段发出的场要按相位相加。方向不同会互相抵消。':'Contributions add as fields with phase. Different directions can cancel.'):
        (zh?'相位匹配，各段同向叠加，出口达到这把尺的 100%。':'All slices add in phase. The matched output sets 100% on this scale.')},
    given:(p,zh)=>'L = '+p.length+' mm, Δk = '+(p.mismatch===Math.PI?'π':p.mismatch)+' rad/mm, λ = '+p.wave+' nm. '+(zh?'同长度完全匹配时的出口强度记作 100%。':'100% is the matched intensity at the same length.'),
    hint:['先估出口强度，再拖传播距离。切换相位匹配，对照复振幅路径和强度如何一起变化。','Mark the exit intensity and scrub the distance. Toggle matching to compare the complex amplitude and intensity.'],
    note:(_p,_t,zh)=>zh?'倍频让真空波长减半。强度看所有薄层发出的场先相加再取模平方。转满一圈时贡献可以完全抵消。':'Frequency doubles and vacuum wavelength halves. Add the fields before squaring their magnitude. One complete turn can cancel them.',
    assume:['二阶非线性、平面波、基频泵浦不耗尽，无损耗。Δk 独立给定。强度用同长度相位匹配结果归一，百分数不是光能转换效率。','Lossless quadratic medium, undepleted plane-wave pump. Δk specified independently. Normalize to matched output at L, not conversion efficiency.'],
    caption:['左图是场的复振幅，右图是相对强度。振荡很快时画包络并保留当前点。','Complex field left, relative intensity right. Fast fringes use an envelope and exact current point.'],
    math:[tex`\lambda_{2\omega}=\lambda_\omega/2`,tex`A(z)=\frac zL e^{iu}\operatorname{sinc}u,\quad u=\Delta k z/2`,tex`I/I_{\rm match}(L)=|A(z)|^2`],
    source:'UCF CREOL, quasi-phase matching and second harmonic generation',
  }),
}
