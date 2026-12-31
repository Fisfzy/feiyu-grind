import {domain} from '../physics/controls.js'
import type {Collection} from './definitions.js'
import {ctl,lab,type Params,pick,stop,tex} from './lab-kit.js'
import {draws} from './statistics.js'

const wrap=(x:number)=>x-Math.floor(x)
export function rods(p:Params,t:number){
  const rand=draws(p.seed!),n=32
  const bars=Array.from({length:n},(_,i)=>{
    const angle=(1-p.align!)*Math.PI*((i*11%n+.5)/n-.5)+(p.reverse?Math.PI:0)
    return {angle,x:wrap(rand()+t*(rand()-.5)*.22),y:wrap(rand()+t*(rand()-.5)*.22)}
  })
  const c=bars.reduce((s,a)=>s+Math.cos(2*a.angle),0)/n,s=bars.reduce((q,a)=>q+Math.sin(2*a.angle),0)/n
  return {bars,S:p.align===0?0:Math.min(1,Math.hypot(c,s))}
}
export function softPath(p:Params,t:number){
  const rand=draws(p.seed!),chain=p.kind===1,steps=chain?p.length!:240
  // Stokes–Einstein. R in µm, viscosity in mPa s, D in µm²/s. 2D projection.
  const D=1.380649e-23*p.temperature!*1e12/(6*Math.PI*p.viscosity!*1e-3*p.radius!*1e-6)
  const path=[{x:0,y:0}]
  for(let j=0;j<steps;j++){
    const prev=path[j]!,theta=2*Math.PI*rand()
    const r=chain?1:Math.sqrt(-4*D*p.seconds!*Math.log(rand())/steps)
    path.push({x:prev.x+r*Math.cos(theta),y:prev.y+r*Math.sin(theta)})
  }
  const i=Math.min(steps,Math.floor(steps*t/6+1e-10)),end=path[i]!,time=i*p.seconds!/steps
  const distance=Math.hypot(end.x,end.y),rms=Math.sqrt(chain?i:4*D*time)
  const span=Math.max(.001,chain?Math.sqrt(steps):Math.sqrt(4*D*p.seconds!),...path.map(v=>Math.max(Math.abs(v.x),Math.abs(v.y))))
  return {spots:path.slice(0,i+1),end,time,distance,rms,D,i,span}
}

export const soft:Collection={
  softmatter:lab({
    cue:/软物质|液晶(?:分子|取向|相|有序|与)?|向列相|聚合物(?:链|构象|末端距|随机游走)|高分子链|胶体(?:粒子|颗粒|布朗运动|扩散)|^(?:讲讲)?(?:胶体|聚合物)(?:怎么回事)?$|soft matter|liquid crystal|nematic order|polymer chain|colloidal (?:diffusion|particle)|freely jointed chain/i,
    title:['软物质、液晶与高分子链','Soft matter, liquid crystals and polymer chains'],
    why:['分子在流动，方向就一定杂乱吗？把每根短棒都掉头，取向有序度会变吗？','Can flowing material keep orientational order? Does reversing every rod change it?'],
    controls:[pick('kind','样品','Sample',[['液晶','Nematic'],['聚合物链','Polymer'],['胶体','Colloid']]),
      ctl('align','取向集中程度','Alignment',0,1,.8,.05),
      pick('reverse','短棒','Rods',[['原方向','Original'],['都掉头','Reverse']]),
      domain(ctl('length','链段数','Segments',2,200,64,1,'',true),1,4096,'1 to 4096 independent unit segments'),
      domain(ctl('radius','胶体半径','Bead radius',.05,3,.5,.05,'µm'),.001,1000,'positive continuum particle radius'),
      domain(ctl('temperature','温度','Temperature',250,350,300,1,'K'),1,5000,'positive absolute temperature with a liquid solvent'),
      domain(ctl('viscosity','动力黏度','Dynamic viscosity',.1,5,1,.1,'mPa·s'),.001,1e5,'positive dynamic viscosity'),
      domain(ctl('seconds','观察时长','Duration',.1,10,2,.1,'s'),.001,1e5,'positive observation interval'),
      domain(ctl('seed','种子','Seed',1,200,17,1,'',true),0,4294967295)],
    duration:6,compare:p=>p.kind===0?{...p,align:p.align===0?.8:0}:p.kind===1?{...p,length:p.length===256?64:256}:{...p,radius:p.radius===2?.5:2},
    fields:[['order','二维取向序','Nematic S₂','',6],['segments','已接链段','Added segments','',0],['length','末端距 / 段长','End distance in bonds','',6],
      ['rms','均方根末端距 / 段长','RMS in bonds','',6],['diffusion','扩散系数','Diffusivity','µm²/s',6],
      ['time','经过时间','Elapsed','s',5],['displacement','本次位移大小','Single displacement','µm',6],['rms2','均方根位移','RMS displacement','µm',6]],
    data:(p,t)=>{
      if(!p.kind)return [rods(p,t).S,'—','—','—','—','—','—','—']
      const a=softPath(p,t)
      return p.kind===1?['—',a.i,a.distance,a.rms,'—','—','—','—']:['—','—','—','—',a.D,a.time,a.distance,a.rms]
    },
    inline:['order','segments','length','rms','diffusion','time','displacement','rms2'],
    marks:()=>[stop('start','起点','Start',0),stop('half','走一半','Halfway',3),stop('end','比较','Compare',6)],
    hint:['点选样品。让短棒掉头，比较链段数和末端距，或给同一条胶体轨迹换半径。','Switch samples. Reverse rods, compare chain length and span, or resize a diffusing bead with the same random draws.'],
    note:(p,_t,zh)=>!p.kind?(zh?'位置在变，取向仍可集中。短棒首尾等价，掉头 180° 后，2 倍角只多一整圈。':'Positions change while orientations can stay ordered. Reversal adds one full turn to twice the angle.'):
      p.kind===1?(zh?'链段一段段接长，末端可以绕回来。虚线圈半径是很多条独立链的均方根末端距。':'More segments can bring the end back. The dashed radius is the root-mean-square span across independent chains.'):
        (zh?'温度和黏度一样时，半径变为 4 倍，扩散系数变成 1/4，均方根位移只减半。':'At fixed temperature and viscosity, quadrupling radius quarters D and halves RMS displacement.'),
    assume:['二维无头短棒，位置作周期平移示意，角度均匀取样后收窄。平面自由连接链允许自交。胶体为稀溶液无滑移球，过阻尼，平面投影 240 步。固定种子。','2D apolar rods with illustrative periodic drift. Independent unit links, crossings allowed. Dilute no-slip bead in overdamped solution, 240 projected steps. Seeded.'],
    caption:['短棒小点只标同一端。路径虚线圈是均方根尺度，不是运动边界。','Dots identify one end of each rod. The dashed circle is RMS scale, not a boundary.'],
    math:[tex`S_2=|\langle e^{2i\theta}\rangle|`,tex`\langle R^2\rangle=Nb^2`,tex`D=k_BT/(6\pi\eta r),\quad\langle \rho^2\rangle=4Dt`],
    source:'2D nematic second angular moment · Oregon State freely jointed chain · MIT 20.430J, lecture 3, Stokes–Einstein relation',
  }),
}
