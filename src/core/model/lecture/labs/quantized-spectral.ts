import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'

export const bohrGHz=13.9962449171
export function zeemanLine(p:Params,t:number){
  const B=p.field!*t/6000,split=B*bohrGHz,center=299792458/p.wavelength!,cos2=Math.cos(p.view!*Math.PI/180)**2
  const lines=[-1,0,1].map(m=>{
    const offset=split*m,f=center+offset,weight=m?(1+cos2)/4:(1-cos2)/2
    return {m,offset,f,weight,wavelength:f>0?299792458/f:null}
  })
  const profile=(ν:number)=>lines.reduce((v,l)=>v+l.weight*Math.exp(-.5*((ν-l.offset)/p.width!)**2),0)
  const invalid=split>=center
  return {B,split,center,lines,profile,invalid,active:lines[p.line!]!}
}
export function seriesLine(p:Params,t:number){
  const m=p.lower!,n=p.upper!,invalid=n<=m,u=invalid?n:m+1+Math.round((n-m-1)*t/6)
  const fraction=(i:number)=>1-(m/i)**2
  const limit=1e9*m*m/1.096776e7
  return {m,n,u,invalid,fraction,limit,lambda:invalid?null:limit/fraction(u)}
}
export const lines:Collection={
  zeeman:lab({
    cue:/氢原子(?:光谱|能级|跃迁)|巴耳末|里德伯公式|Balmer series|hydrogen (?:spectrum|spectra|transitions)|塞曼|泽曼|能级跃迁|原子(?:的)?(?:能级|发射光谱|光谱)|离散光谱|谱线分裂|Zeeman|atomic (?:spectra|spectrum|transitions|energy levels)|spectral splitting/i,
    title:['原子光谱与正常塞曼效应','Atomic spectrum and normal Zeeman effect'],
    why:['磁场从 0 一点点调高。原子会发出两条能级之间的任意颜色吗？','As the magnetic field grows, can an atom emit any color between its levels?'],
    controls:[pick('kind','光谱模型','Spectrum',[['正常塞曼','Zeeman'],['氢原子','Hydrogen']]),
      domain(ctl('upper','氢最高 n','Upper cutoff n',2,12,6,1,'',true),2,10000),
      domain(ctl('lower','氢下能级','Hydrogen lower n',1,5,2,1,'',true),1,9999),
      domain(ctl('field','最终磁感应强度','Final field',0,5000,1000,100,'mT'),0,1e7),
      domain(ctl('wavelength','零场波长','Zero-field wavelength',380,800,600,5,'nm'),.001,1e8),
      domain(ctl('width','仪器响应标准差','Response width σ',.1,30,3,.1,'GHz'),1e-6,1e9),
      ctl('view','视线与磁场夹角','Viewing angle',0,90,90,1,'°'),pick('line','上态磁量子数','Upper m',[['−1','−1'],['0','0'],['+1','+1']],2)],
    constraints:(p,zh)=>!p.kind&&zeemanLine(p,6).invalid?[zh?'最终频移不小于零场频率。减小磁场或缩短零场波长。':'The final shift reaches the zero-field frequency. Reduce the field or the zero-field wavelength.']:
      p.kind&&p.upper!<=p.lower!?[zh?'氢原子发光时从高能级跳到低能级。把上能级调高。':'Emission requires upper > lower.']:[],
    duration:6,primary:'view',compare:p=>p.kind?p.upper===2?{...p,upper:3}:{...p,lower:p.lower===1?2:1}:{...p,view:p.view===0?90:0},
    inline:['wave','share'],
    fields:[['split','相邻谱线间距','Frequency spacing','GHz',7],['shift','所选线频移','Selected shift','GHz',6],
      ['wave','所选跃迁波长','Transition wavelength','nm',7],['share','该方向相对权重','Intensity fraction','%',6]],
    data:(p,t,zh)=>{
      if(p.kind)return ['—','—',seriesLine(p,t).lambda??(zh?'需要上高下低':'Need upper > lower'),'—']
      const a=zeemanLine(p,t);return a.invalid?[zh?'两能级已相交，模型停用':'Level crossing, model stopped','—','—','—']:
      [a.split,a.active.offset,a.active.wavelength!,100*a.active.weight]},
    marks:p=>{
      if(p.kind)return [stop('start','第一条线','First line',0),stop('end','给定上能级','Upper cutoff',6)]
      const f=2000*p.width!/(bohrGHz*p.field!)
      return [stop('start','零场','No field',0),...(f>0&&f<1?[stop('gap','线距 2σ','Spacing 2σ',6*f)]:[]),stop('end','目标磁场','Final field',6)]},
    frame:(p,t)=>p.kind?seriesLine(p,t).u+' → '+p.lower:digits(zeemanLine(p,t).B,5)+' T',
    hint:['点选上能级的 m。氢原子模式下点上能级。拖谱线间距，再把观察方向转到磁场轴上。','Select m or tap a hydrogen level. Drag the spacing and observe along the field.'],
    note:(p,t,zh)=>{
      if(p.kind)return seriesLine(p,t).invalid?(zh?'上能级必须高于下能级。':'Require upper > lower.'):(zh?'横轴按频率排。越往高处，相邻能级差越小，谱线也越密。':'Horizontal positions are frequencies. Higher levels get closer, so do the lines.')
      const a=zeemanLine(p,t)
      if(a.invalid)return zh?'频移达到零场频率，原来的跃迁设定已不成立。':'The shift reaches the base frequency, invalidating this transition.'
      return !p.view?(zh?'沿场看不到 π 线。中间那条跃迁仍允许，只是这个方向的辐射为 0。':'No π line along the field. The transition remains allowed but has zero radiation in this direction.'):
        (zh?'每条线的中心由两个能级之差决定。仪器会把离散的线展宽，挤在一起就难分开。':'Energy differences set the line centers. Instrumental broadening can merge distinct lines.')},
    assume:['氢取非相对论里德伯公式，真空波长。另取正常塞曼效应，单重态 L = 1 → 0，三上态等布居。忽略精细结构与高阶场效应，仪器取高斯响应。','Hydrogen uses nonrelativistic Rydberg vacuum wavelengths. Separate normal Zeeman effect, singlet L = 1 to 0 with equal upper populations. Ignore fine structure and higher orders. Gaussian instrument.'],
    caption:['氢按跃迁依次列出。磁场中裂距放大，频率轴只画相对零场的偏移，曲线为相对强度。','Hydrogen steps through lines. Enlarged magnetic shifts. Frequency offset from zero field. Relative intensity.'],
    math:[tex`1/\lambda=R_H(1/m^2-1/n^2),\quad n>m`,tex`\Delta E=m\mu_B B,\quad \nu_m=c/\lambda_0+m\mu_BB/h`,
      tex`w_0=\sin^2\theta/2,\quad w_{\pm1}=(1+\cos^2\theta)/4`,
      tex`\mu_B/h=13.9962449171\ {\rm GHz/T}`],
    source:'NIST CODATA 2022 · Bohr magneton in Hz/T · University of Toledo, Zeeman Effect · UC Davis Balmer Series',
  }),
}
