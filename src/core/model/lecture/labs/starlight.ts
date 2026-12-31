import {digits,domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {carriers} from './starlight-carriers.js'
import {spiral,tracks} from './starlight-data.js'

// 在相邻样本的 log T 和 log L 之间按年龄插值。log R 也线性，所以能直接解出穿越指定半径的年龄。
export const masses=[1,1.2,1.5,1.7]
const startAge=200
const logR=(row:number[])=>row[2]!/2+2*(Math.log10(5772)-row[1]!)
export function reached(p:Params,r:number){
  const arr=tracks[p.track!]!,target=Math.log10(r)
  const i=arr.findIndex(b=>b[0]!>=startAge&&logR(b)>=target)
  if(i<1)return null
  const a=arr[i-1]!,b=arr[i]!,f=(target-logR(a))/(logR(b)-logR(a))
  return (a[0]!+(b[0]!-a[0]!)*f-startAge)/1000
}
export function starAt(p:Params,t:number){
  const arr=tracks[p.track!]!,mass=masses[p.track!]!,age=Math.min(startAge+t*1000,arr.at(-1)![0]!)
  const j=Math.max(1,arr.findIndex(row=>row[0]!>=age)),a=arr[j-1]!,b=arr[j]!
  const part=(age-a[0]!)/(b[0]!-a[0]!),at=(k:number)=>a[k]!+(b[k]!-a[k]!)*part
  const logT=at(1),logL=at(2),T=10**logT,L=10**logL,R=Math.sqrt(L)*(5772/T)**2
  return {age:age/1000,mass,arr,logT,logL,T,L,R,requirement:mass/L}
}
export const endTrack=(p:Params)=>reached(p,8)!
const estimate=(p:Params)=>10*starAt(p,0).requirement
// 数据平面使用原表随机误差和带符号的气体项。球对称对数势只作额外的一个假说。
export function galaxy(p:Params,i:number){
  const v=spiral[i]!,R=v[0]!,data=v[1]!,sigma=v[2]!,gas=v[3]!,disk=v[4]!
  const fixed=spiral[25]!,kepler=fixed[1]!*Math.sqrt(fixed[0]!/R)
  const b2=gas*Math.abs(gas)+p.ratio!*disk**2
  const halo=p.flat!*R/Math.hypot(R,p.core!),v2=b2+halo**2
  return {R,data,sigma,gas,disk,kepler,baryon:b2<0?null:Math.sqrt(b2),halo,total:v2<0?null:Math.sqrt(v2)}
}
export const rowAt=(t:number)=>Math.round(42*t/8)
const galaxies=():[string,string][]=>[...'ABCDE'].map(v=>[v,v])
  // eslint-disable-next-line no-loss-of-precision -- reference physical constant literal kept verbatim
const ageMs=3.0856775814913673e19/(365.25*86400*1e9)
// 以收到光时为 a=1。把不同共动坐标当作原点，星系间距和波长仍按同一比率伸长。
export function universe(p:Params,t:number){
  const f=t/8,z=p.red!,scale=Math.exp(Math.log1p(z)*(f-1)),factor=Math.expm1(Math.log1p(z)*f)
  const observer=p.origin!,target=p.source!,coord=(i:number)=>p.spacing!*(i-observer)*scale
  const distance=coord(target),speed=distance*p.hubble!
  return {coord,scale,distance,speed,wave:p.wave!*(1+factor),factor,elapsed:ageMs*Math.log1p(z)*f/p.hubble!}
}
export const models:Collection={
  ...carriers,
  hrtrack:lab({
    cue:/赫罗图|赫罗星图|赫茨普龙.{0,5}罗素图|恒星(?:的)?(?:演化|寿命|主序|质量与寿命)|主序星|红巨星|Hertzsprung.Russell|H.?R diagram|stellar (?:life|evolution|track)|main.sequence (?:star|lifetime)|red giant/i,
    title:['赫罗图与恒星演化','Hertzsprung–Russell diagram and stellar evolution'],
    why:['质量更大，燃料更多。质量为太阳 1.7 倍的恒星，会比太阳更晚膨胀成巨星吗？','A heavier star has more fuel. Does a 1.7 solar-mass star become a giant later?'],
    controls:[pick('track','初始质量（太阳质量）','Initial mass (solar)',[['1','1'],['1.2','1.2'],['1.5','1.5'],['1.7','1.7']])],
    duration:endTrack,compare:['track',3,0],
    fields:[['age','模型星龄','Model age','Gyr',6],['temperature','有效温度','Temperature','K',5],['luminosity','光度','Luminosity','L☉',5],
      ['radius','半径','Radius','R☉',5],['life','早期光度粗估主序寿命','Early-light lifetime estimate','Gyr',5]],
    data:(p,t)=>{const a=starAt(p,t);return [a.age,a.T,a.L,a.R,estimate(p)]},
    inline:['age','temperature','luminosity','radius','life'],
    marks:(p,end)=>[stop('start','2 亿年','200 Myr',0),stop('one','10 亿年','1 Gyr',.8),stop('giant','半径到 3 倍太阳','3 solar radii',reached(p,3)!),stop('end','半径到 8 倍太阳','8 solar radii',end)],
    frame:(p,t)=>digits(starAt(p,t).age,5)+' Gyr',
    hint:['点初始质量，沿下方星龄尺拖动。温度向左升高。比较同样长到 3 倍太阳半径各花多少年。','Pick a mass and drag the age rail. Hotter is left. Compare ages at three solar radii.'],
    note:(p,t,zh)=>t>=endTrack(p)-1e-9?(zh?'这条轨迹只取到半径为太阳的 8 倍。对比时到这里便停住。':'This excerpt stops at eight solar radii, even when the other track continues.'):
      (zh?'大质量星的光度上升得比燃料量快。粗估寿命用 2 亿年时的光度。半径到 3 倍是另一个可比较的路标。':'Luminosity rises faster than fuel supply. The estimate uses light at 200 Myr. The three-radius milestone is a separate comparison.'),
    assume:['Dartmouth 恒星模型，同一成分文件，4 条质量轨迹。按年龄插值温度与光度的对数。粗估只比较燃料与早期辐射率，未计算主序终点。','Four Dartmouth model tracks of a common composition. Linear interpolation in age for log T and log L. Rough fuel estimate only. No inferred core hydrogen exhaustion date.'],
    caption:['模型轨迹节选。横轴温度向左升高，纵轴光度取对数。圆半径表示相对太阳的大小。','Model excerpts. Temperature rises left, luminosity uses log scale. Disk radius relative to the Sun.'],
    math:[tex`R/R_\odot=\sqrt{L/L_\odot}(5772\,{\rm K}/T)^2`,tex`t_{\rm est}\simeq 10\,{\rm Gyr}\,(M/M_\odot)/(L_{0.2}/L_\odot)`],
    source:'Dotter et al. · Dartmouth Stellar Evolution Database, fehp00afep0 bvri · IAU B3 · Ohio State Lecture 14',
  }),
  rotationdata:lab({
    cue:/星系(?:的)?(?:旋转|转动|自转|转速|转动曲线)|旋转曲线.{0,5}暗物质|暗物质(?:晕|证据|与星系|$)|暗物质怎么回事|NGC\s*3198|galax(?:y|ies) rotation|galactic rotation|dark matter(?: halo| evidence| please|$)/i,
    title:['星系旋转曲线与暗物质','Galaxy rotation curve and dark matter halo'],
    why:['NGC 3198 外圈半径快到原来的 4 倍。像绕太阳的行星那样，速度会降到一半吗？','NGC 3198 reaches nearly four times the radius. Does its speed halve, like planets around a central mass?'],
    controls:[domain(ctl('ratio','星盘质光比','Disk mass to light',.1,1.2,.5,.05,'M☉/L☉'),0,50),
      domain(ctl('flat','晕的远端速度','Halo asymptote',0,250,0,5,'km/s'),0,10000),
      domain(ctl('core','晕核心尺度','Halo core',1,15,5,.5,'kpc'),.0001,1e4)],
    duration:8,compare:['flat',135,0],
    fields:[['observed','观测圆速度','Observed speed','km/s',5],['random','观测随机误差','Random error','km/s',4],
      ['radius','距星系中心','Radius','kpc',5],['point','点质量外推','Kepler reference','km/s',5],
      ['visible','气体加星盘','Disk and gas','km/s',6],['model','模型合计','Combined model','km/s',6]],
    data:(p,t)=>{const q=galaxy(p,rowAt(t));return [q.data,q.sigma,q.R,q.R>=11.04?q.kepler:'—',q.baryon??'—',q.total??'—']},
    inline:['observed','random','radius','point','visible','model'],
    marks:()=>[stop('start','最内点','First site',0),stop('reference','11.04 kpc','11.04 kpc',8*25/42),stop('outer','30.08 kpc','30.08 kpc',8*35/42),stop('end','最外点','Outer point',8)],
    frame:(_,t)=>spiral[rowAt(t)]![0]+' kpc',
    forecast:{at:'end',label:'最外点观测速度',en:'Observed outer speed',unit:'km/s',direct:true,scale:()=>({min:0,max:260,start:120,step:1}),
      read:(p,t)=>galaxy(p,rowAt(t)).data,
      explain:(_,__,zh)=>zh?'外圈观测速度近乎不变。若只由固定中心质量吸引，这一段本该按半径平方根的倒数下降。':'Outer speeds stay nearly flat. A fixed central mass would give inverse-square-root falloff.'},
    given:(_,zh)=>zh?'NGC 3198，在 11.04 kpc 处测到 155 km/s。最外点在 44.08 kpc。':'NGC 3198 has 155 km/s at 11.04 kpc. The last site lies at 44.08 kpc.',
    hint:['沿横轴拖到观测点。给星盘和气体加上一团延伸到外圈的暗物质晕，对比外圈和内圈。','Scrub along measured radii. Add an extended halo to the disk and gas. Compare inner and outer residuals.'],
    note:(p,t,zh)=>galaxy(p,rowAt(t)).total===null?(zh?'此处模型净引力向外，不能给出圆轨道速度。':'This model gives outward net force here, so there is no circular speed.'):
      p.flat?(zh?'加晕后看整条曲线。贴近一个点不足以确定质量分布，也不能排除别的模型。':'Check the whole curve. Matching one point cannot determine the mass distribution or exclude alternatives.'):
      (zh?'星盘和气体贡献按平方相加。用默认质光比时，外侧实测点明显更高。':'Disk and gas contributions add in squared speed. The outer data sit above this model for the reference disk.'),
    assume:['SPARC 表 2，距离 13.8 Mpc，误差仅为表列随机项。点质量线锚在 11.04 kpc。另加球对称对数势作对照，参数由人选，未拟合。','SPARC table 2 at 13.8 Mpc. Random errors only. Kepler curve anchored at 11.04 kpc. Optional spherical logarithmic halo with chosen parameters, no fit.'],
    caption:['横向半径 kpc，纵向速度 km/s，误差棒按表列随机误差。','Horizontal kpc, vertical km/s. Bars show random uncertainties.'],
    math:[tex`v_K=155\sqrt{11.04/R},\quad R\ {\rm in\ kpc}`,tex`v_b^2=v_g|v_g|+\Upsilon v_d^2`,tex`v^2=v_b^2+v_\infty^2 R^2/(R^2+r_c^2)`],
    source:'Lelli, McGaugh & Schombert 2016, SPARC Table 2, 43 rows for NGC 3198 · spherical log halo',
  }),
  expanding:lab({
    cue:/宇宙(?:的)?(?:均匀)?膨胀|膨胀(?:和|与|、)(?:宇宙学)?红移|宇宙学红移|宇宙红移|^红移$|讲讲红移怎么回事|^redshift$|explain redshift please|哈勃(?:定律|流|常数)|共动坐标|expanding universe|cosmological redshift|cosmic expansion|Hubble(?:.s)? (?:law|flow|constant)/i,
    title:['宇宙膨胀与宇宙学红移','Cosmic expansion and cosmological redshift'],
    why:['从每个星系看，别的星系都在远离。换一个观测点，会找到爆炸的中心吗？','Other galaxies recede from every galaxy. Can changing observer reveal a center?'],
    controls:[pick('origin','观察星系','Observer',galaxies(),2),pick('source','目标星系','Target',galaxies(),4),
      domain(ctl('red','光在途中累积的红移','Photon redshift',0,5,1,.1),0,1e5),
      domain(ctl('wave','发射波长','Emitted wavelength',350,850,500,10,'nm'),1e-9,1e13),
      domain(ctl('spacing','末帧相邻间距','Final separation',1,100,10,1,'Mpc'),1e-8,1e6),
      domain(ctl('hubble','恒定膨胀率','Constant H',20,120,70,1,'km/s/Mpc'),1e-6,1e8)],
    duration:8,compare:['origin',0,2],
    fields:[['lambda','随膨胀变化的波长','Wavelength','nm',6],['redshift','累积红移','Redshift','',5],
      ['separation','目标带符号距离','Signed separation','Mpc',6],['speed','带符号退行速度','Signed recession','km/s',6],
      ['age','经过时间','Elapsed time','Gyr',6]],
    data:(p,t)=>{const a=universe(p,t);return [a.wave,a.factor,a.distance,a.speed,a.elapsed]},
    inline:['lambda','redshift','separation','speed'],
    marks:p=>[stop('start','发光','Emission',0),...(p.red!>1?[stop('twice','波长加倍','Double wavelength',8*Math.LN2/Math.log1p(p.red!))]:[]),stop('end','收光','Reception',8)],
    frame:(p,t)=>'a = '+digits(universe(p,t).scale,5),
    hint:['点另一个星系当原点。看距离和速度一起变。下方跟踪同一束光的相邻波峰。','Tap another origin. Compare signed distances and speeds. Below, follow the spacing of light crests.'],
    note:(p,_t,zh)=>p.origin===p.source?(zh?'目标就是原点，距离和退行速度都为 0。下图的光独立取样。':'The target is the origin, with zero separation and recession speed. Light below is independent.'):
      (zh?'各处的共动间距都乘同一比例。从哪个星系量起都得到同一个斜率 H。':'Every comoving pair stretches by the same factor. All observers infer the same slope H.'),
    assume:['空间平坦，H 为正常数的教学宇宙。上图取 5 个随流星系，忽略局部束缚与本动。下图独立给定光的发射与接收时刻。退行速度为固有距离的变化率。','Flat constant-H model. Five comoving galaxies, no bound systems or peculiar motion. Separate light example over the same times. Recession is the rate of change of proper distance.'],
    caption:['上图向右为正。波长单独放大，横向距离与波长不同尺。','Right is positive. Wavelength magnified on a separate scale.'],
    math:[tex`D=a\Delta\chi,\quad\dot D=HD,\quad a\propto e^{Ht}`,tex`1+z=\lambda/\lambda_e=a/a_e`],
    source:'NED Extragalactic Redshifts · Yale Astro 610, homogeneous expansion',
  }),
}
