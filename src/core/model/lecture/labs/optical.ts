import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {relative} from './optical-frames.js'
const wave=domain(ctl('wavelength','波长','Wavelength',380,800,500,10,'nm'),.001,1e9,'positive wavelength in nm')
const angle=(x:number)=>domain(ctl('degree','探测角','Detector angle',-10,10,x,.01,'°'),-90,90,'forward hemisphere only')
const width=(k:string,cn:string,en:string,v:number)=>domain(ctl(k,cn,en,.1,3*v,v,.1,'µm'),.00001,1e7,'positive slit dimension in µm')
const scan=(p:Params,t:number)=>Math.sin(p.degree!*Math.PI/180)*t/4
const norm=(x:number)=>Math.min(1,Math.max(-1,x))
const deg=(s:number)=>Math.asin(norm(s))*180/Math.PI
const show=(v:number)=>Number(v.toPrecision(6)).toString()
const osc=(x:number)=>Math.abs(x-Math.round(x))<1e-13?0:Math.sin(Math.PI*x)
const sinc=(x:number)=>Math.abs(x)<1e-8?1:osc(x)/(Math.PI*x)
// P05. 每条缝独自给同一点的强度是 1，不能拿各自不同的峰值来重新归一化。
export function pairSlit(p:Params,s:number){
  const delta=p.spacing!*1000*s,cycles=delta/p.wavelength!,phase=(cycles-Math.round(cycles))*2*Math.PI
  const I=p.block?1:4*osc(cycles+.5)**2
  return {s,degree:deg(s),I,phase,cycles,delta,offset:Math.abs(s)<1?p.depth!*1000*s/Math.sqrt(1-s*s):null}
}
export const doubleAt=(p:Params,t:number)=>pairSlit(p,scan(p,t))
// P06. 先算单缝包络，再乘 N 个相干缝的归一化因子。分母恰好为零时取连续极限。
export function interferenceAt(p:Params,s:number){
  const n=p.count!,pitch=p.width!+p.gap!,u=p.width!*1000*s/p.wavelength!,v=pitch*1000*s/p.wavelength!
  const r=v-Math.round(v),envelope=sinc(u)**2
  const gain=n===1||Math.abs(r)*n<1e-9?1:Math.min(1,(sinc(n*r)/sinc(r))**2)
  const first=p.wavelength!/(1000*p.width!),principal=p.wavelength!/(1000*pitch)
  return {n,pitch,s,degree:deg(s),u,v,envelope,gain,I:gain*envelope,first,principal,dark:first>1?null:deg(first)}
}
export const singleAt=(p:Params,t:number)=>interferenceAt(p,scan(p,t))
function stops(p:Params,targets:[string,string,string,number][]){
  const s=Math.abs(scan(p,4))
  return [stop('zero','正中','Center',0),...targets.filter(v=>v[3]<s-1e-13).sort((a,b)=>a[3]-b[3])
    .map(([id,zh,en,v])=>stop(id,zh,en,4*v/s)),stop('probe','探测点','Detector',4)]
}
const axis=(key:string,zh:string,en:string,n:number)=>domain(ctl(key,zh,en,-180,180,n,1,'°'),-1e8,1e8,'axis in degrees, repeated every 180 degrees')
const cos2=(degree:number)=>Math.abs(degree%180)===90?0:Math.cos((degree%180)*Math.PI/180)**2
export function polar(p:Params,t:number){
  const a=p.middle!,b=p.last!,insert=!!p.insert,i=insert?cos2(a):1,j=cos2(b-(insert?a:0))
  const out=i*j
  return {a,b,insert,i,j,out,direct:cos2(b),now:t<1?1:t<2?i:out,stage:Math.floor(t)}
}
const polNote=(p:Params,t:number,zh:boolean)=>{
  const a=polar(p,t)
  if(!a.insert)return zh?'只有末片在筛选。换成 90° 时，入射偏振方向在它的透光轴上投影为 0。':'Only the analyzer acts. At 90° the incident polarization projects to zero on its axis.'
  if(a.out>a.direct+1e-12)return zh?'中间片先削弱光，也改变了偏振方向。剩下的光在末片轴上有更大的投影。':'The middle sheet reduces the intensity but changes polarization, leaving a larger projection onto the final axis.'
  return zh?'每过一片只保留沿透光轴的分量。这组角度下，插片没有让末端变亮。':'Each sheet transmits only the component along its axis. Here the extra sheet does not brighten the output.'
}
export const models:Collection={
  twoslit:lab({
    inline:['intensity','delay'],
    title:['双缝干涉与光程差','Double-slit interference'],
    cue:/双缝|杨氏干涉|光程差|double[- ]slit|young.?s slits?/i,
    why:['两条亮度相同的缝，遮掉 1 条，原来的亮纹和暗纹都会变成一半亮吗？','Block one of two equally lit slits. Do bright and dark fringes both become half as bright?'],
    controls:[wave,width('spacing','缝中心距','Slit spacing',100),angle(deg(.005)),
      domain(ctl('depth','屏距','Screen distance',.2,5,2,.1,'m'),.0001,1e8,'positive distance to a flat screen in the far field'),
      pick('block','遮挡','Mask',[['两缝开','Both open'],['挡一条','Block one']])],
    duration:4,compare:['block',1,0],
    fields:[['intensity','相对光强','Relative intensity'],['delay','光程差','Path difference','nm'],['order','相差波长数','Path difference / λ'],
      ['theta','角度','Angle','°'],['offset','屏上偏移','Screen offset','mm']],
    data:(p,t,zh)=>{const a=doubleAt(p,t);return [show(a.I),show(a.delta),show(a.cycles),show(a.degree),a.offset===null?(zh?'未落屏':'Off screen'):show(a.offset)]},
    marks:p=>stops(p,[['dark','差半个波长','Half-wave path difference',p.wavelength!/(2000*p.spacing!)] ]),
    frame:(p,t)=>'θ = '+show(doubleAt(p,t).degree)+'°',
    hint:['拖动光强曲线上的点，点一下遮掉一条缝。留意亮纹和暗纹各自怎么变。','Drag the intensity marker and block one slit. Check a bright and a dark location.'],
    note:(p,_t,zh)=>p.block?(zh?'只有一束光，原来靠两束抵消的暗纹也亮起来。':'Only one beam remains. Dark fringes produced by cancellation light up.'):
      zh?'先加振幅，再平方。振幅相加成 2 倍时，光强是单缝的 4 倍。':'Add the amplitudes before squaring. Twice the amplitude gives four times the intensity of one slit.',
    assume:['两条理想窄缝，同相等振幅、单色相干远场，忽略各自的衍射包络。单缝光强定为 1。屏距只把角度换成平面位置。','Two coherent, equal, monochromatic narrow slits in phase in the far field. Ignore each diffraction envelope. One slit gives unit intensity. Screen distance converts angle to position.'],
    caption:['横轴是出射角的正弦，条纹按同一强度标尺着色。进度沿屏扫描。','Axis shows sine of angle. Strip uses one fixed intensity scale. Playback scans the screen.'],
    math:[tex`\Delta=d\sin\theta,\quad y=L\tan\theta`,tex`I_{12}/I_1=4\cos^2(\pi\Delta/\lambda)`],
    source:'OpenStax University Physics 3, 3.2–3.3 · Interference',
  }),
  grating:lab({
    inline:['intensity','envelope'],
    title:['单缝衍射与光栅','Single-slit diffraction and gratings'],
    cue:/单缝衍射|单缝暗纹|衍射光栅|光栅衍射|夫琅禾费衍射|光栅(?!化)|single[- ]slit|diffraction gratings?/i,
    why:['把缝收窄一半，正中的亮斑也跟着窄一半吗？','If you halve the slit width, does the central bright band get half as wide?'],
    controls:[wave,width('width','缝宽','Slit width',10),
      domain(ctl('gap','相邻缝间不透光宽度','Opaque gap',0,40,10,.5,'µm'),0,1e7,'nonnegative opaque width between clear slits'),
      domain(ctl('count','缝数','Slits',1,16,1,1,'',true),1,1e6,'positive whole count of equal coherent openings'),
      angle(deg(.1))],
    duration:4,compare:p=>({...p,width:p.width!>=.00002?p.width!/2:p.width!*2}),primary:'width',
    fields:[['intensity','相对光强','Relative intensity'],['min','包络首暗角','First envelope minimum','°'],
      ['theta','角度','Angle','°'],['spacing','光栅周期','Pitch','µm'],['array','阵列因子','Array factor'],['envelope','单缝包络','Single-slit envelope']],
    data:(p,t,zh)=>{const a=singleAt(p,t);return [show(a.I),a.dark===null?(zh?'无首暗纹':'None'):show(a.dark),show(a.degree),show(a.pitch),show(a.gain),show(a.envelope)]},
    marks:p=>{const a=singleAt(p,0)
      return stops(p,[['dark','包络首暗纹','Envelope minimum',a.first],...(a.n>1?[['peak','1 级方向','Order 1',a.principal] as [string,string,string,number]]:[])])},
    frame:(p,t)=>'θ = '+show(singleAt(p,t).degree)+'°',
    hint:['点缝数，或拖光强曲线上的点。虚线是单缝包络，光栅亮峰也受它限制。','Choose a slit count or drag the detector. The dashed single-slit envelope limits the grating peaks.'],
    note:(p,t,zh)=>singleAt(p,t).dark===null?(zh?'缝宽小于波长，整个前半球都到不了第 1 条单缝暗纹。':'The slit is narrower than a wavelength. No first single-slit minimum exists in the forward hemisphere.'):
      p.count===1?zh?'缝越窄，要转过更大的角度，两边的光程差才够 1 个波长。':'A narrower slit needs a larger angle for one wavelength of path difference across it.':
        zh?'相邻缝同相的方向也可能正好落在单缝暗纹上。这里会缺级。':'An in-phase array direction can coincide with a single-slit zero. That order disappears.',
    assume:['夫琅禾费远场，正入射，等宽等距，光栅周期等于缝宽加不透光间隙。每组用自身中央强度归一，只比较宽度与相对轮廓。','Fraunhofer limit. Normal incidence. Identical equally spaced slits. Pitch equals width plus opaque gap. Compare shapes relative to each central intensity.'],
    caption:['横轴为 sin θ。虚线为单缝包络，密条纹局部放大。','Horizontal axis is sin θ. Dashed envelope from one slit. Dense fringes use a local zoom.'],
    math:[tex`u=\pi a\sin\theta/\lambda,\quad v=\pi d\sin\theta/\lambda`,tex`I/I(0)=(\sin u/u)^2[\sin(Nv)/(N\sin v)]^2`],
    source:'OpenStax University Physics 3, 4.2–4.4 · Single-slit minima and grating orders',
  }),
  malus:lab({
    inline:['middle','final'],
    title:['偏振片与马吕斯定律','Polarizers and Malus’s law'],
    cue:/^(?:光的偏振|偏振光?|polari[sz]ation of light)$|偏振片|偏光片|马吕斯定律|马吕斯法则|polariz(?:ing sheets?|ers?)|polaris(?:ing sheets?|ers?)|malus.{0,3} law/i,
    why:['两片偏振片正交，透光为 0。中间再放一片，还可能透出光吗？','Crossed polarizers pass no light. Can inserting another one in between make light emerge?'],
    controls:[axis('middle','中间轴方向','Middle axis',45),axis('last','末片轴方向','Last axis',90),
      pick('insert','中间片','Middle sheet',[['抽出','Remove'],['插入','Insert']],1)],
    duration:2,compare:['insert',0,1],
    fields:[['intensity','此处光强','Intensity here','%',5],['middle','到达末片前','Before final sheet','%',5],['final','最终光强','Final intensity','%',5],['bare','抽出中间片后','Without middle sheet','%',5]],
    data:(p,t)=>{const a=polar(p,t);return [a.now,a.i,a.out,a.direct].map(x=>100*x)},
    marks:()=>[stop('first','第 1 片后','After first',0),stop('via','到末片前','Before last',1),stop('end','通过末片','After last',2)],
    frame:(_,t,zh)=>(zh?['入射','到末片前','出射']:['Input','Before last','Output'])[Math.floor(t)]!,
    forecast:{direct:true,at:'end',label:'末片后的光强',en:'Light after last sheet',unit:'%',
      scale:()=>({min:0,max:100,step:1,start:0}),read:p=>100*polar(p,2).out,explain:polNote},
    given:(p,zh)=>(zh?'第 1 片后 100%':'100% after first')+' · 0° → '+(p.insert?p.middle+'° → ':'')+p.last+'°',
    hint:['拖中间的轴，试试 0°、45° 和 90°。读数相对第 1 片之后。','Drag the middle axis to 0°, 45° and 90°. Use intensity after the first sheet as reference.'],
    note:polNote,feedback:polNote,
    assume:['理想线偏振片，第 1 片后水平线偏振光强算 100%。轴向从右向上为正，角度以 180° 为周期。','Ideal linear polarizers. Horizontal input after the first sheet is 100%. Counterclockwise axes with a 180° period.'],
    caption:['圆内直线是透光轴。进度从第 1 片走到末片，横条表示光强。','Diameters are transmission axes. Playback follows the sheets. Bars show relative intensity.'],
    math:[tex`I_{j+1}=I_j\cos^2(\theta_{j+1}-\theta_j)`],
    source:'OpenStax University Physics 3, 1.7 · Polarization and Malus’s law',
  }),
  ...relative,
}
