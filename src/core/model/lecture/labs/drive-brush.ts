import {cosD,symmetric} from './drive-angles.js'
import {ctl,fmt,lab,type Params,pick,stop,tex} from './lab-kit.js'

// 从电刷侧看，B 指向右。P 边电流朝观察者时，Iℓ × B 向上。
// 电源限流，外力以 1 r/s 扫角。换向片在绝缘缝正中瞬时开路。
export function brushAt(p:Params,t:number){
  const angle=360*t,cos=cosD(angle),side=p.mode===0?Math.sign(cos):1
  const current=p.amps!*side||0,force=p.turns!*.1*(p.field!/1000)*current||0
  const x=p.radius!*cos,torque=2*x*force
  return {angle,current,force,x,torque:torque||0,open:side===0}
}
export const brushScale=(p:Params)=>symmetric(brushAt(p,0).torque,10)

function explain(p:Params,t:number,zh:boolean){
  const a=brushAt(p,t),x=fmt(a.x),f=fmt(a.force),y=fmt(a.torque)
  if(a.open)return zh?'电刷正对绝缘缝，理想线圈瞬时断流。此刻两条边也都在竖直中线上，力臂为零。':
    'The brush is over the insulating gap. The ideal loop opens for an instant. Both sides also lie on the vertical axis, so the lever arm vanishes.'
  if(a.x===0)return zh?'直连时电流仍在，但两条力的作用线都穿过轴心。力臂为零，转矩为零。':
    'The current is still on. Both lines of force pass through the shaft, so the moment arms and torque are zero.'
  if(a.force===0)return zh?'电流或磁场为零，导线不受磁力，两个力矩都为零。':
    'Current or field is zero. Neither side feels a magnetic force or contributes torque.'
  return zh?`P 边横坐标 ${x} mm，竖直力 ${f} N。Q 边的位置和力都相反，两边力矩相加得 ${y} mN·m。`:
    `Side P has x = ${x} mm and vertical force ${f} N. Both signs reverse at Q. The moments add to ${y} mN·m.`
}

export const commutator=lab({
  title:['直流电机的电刷换向','DC motor brush commutation'],
  cue:/^(?:有刷)?直流(?:电动机|电机|马达)(?:原理|怎么转|为什么会转|工作原理)?$|电刷换向|直流(?:电动机|电机|机|马达).{0,16}(?:电刷|换向|转矩|一直转|连续(?:转|旋转)|怎么(?:旋转|工作)|转动原理)|(?:电刷|换向器|换向片|分裂环).{0,15}(?:线圈|直流|转矩|电机)|(?:DC motor|brush(?:ed)?|split[- ]ring).{0,16}commutat|commutator.{0,16}(?:motor|brush|torque)|brushed DC motor|\bDC motor.{0,12}(?:working principle|keeps? (?:turning|spinning))|commutator work/i,
  why:['同一根导线转到轴的另一边，线圈会不会反过来拧？','Does the torque reverse after half a turn?'],
  controls:[pick('mode','接线','Connection',[['电刷换向','Split ring'],['滑环直连','Slip rings']]),
    ctl('amps','电流大小','Current magnitude',0,4,2,.1,'A'),ctl('field','磁感应强度 B','Flux density B',0,1000,500,50,'mT'),
    ctl('radius','线圈半径 r','Loop radius r',30,60,50,1,'mm'),ctl('turns','匝数 N','Turns N',1,20,10,1,'',true)],
  duration:1,speed:.14,compare:['mode',0,1],
  fields:[['torque','合转矩','Net torque','mN·m',5],['angle','机械角','Mechanical angle','°',4],
    ['current','P 边电流，出纸面为正','P current, out positive','A',5],
    ['force','P 边竖直力','Vertical force at P','N',5],['x','P 边横坐标','Horizontal position of P','mm',5]],
  inline:['torque','angle','current','force','x'],
  data:(p,t)=>{const a=brushAt(p,t);return [a.torque,a.angle,a.current,a.force,a.x]},
  marks:()=>[stop('start','P 在右','P at right',0),stop('before','越线前','Before crossing',1/6),
    stop('neutral','P 在上','P at top',.25),stop('after','越线后','After crossing',1/3),
    stop('half','P 在左','P at left',.5),stop('lower','P 在下','P at bottom',.75),stop('turn','整圈','Full turn',1)],
  frame:(_,t)=>'θ = '+fmt(360*t,2)+'°',
  hint:['拖 P 边转过 90°，也可横拖曲线上的点。再点接线名称，只换接线，比较同一位置的力。','Drag P past 90°, or scrub along the curve. Tap a connection to compare forces at the same angle.'],
  given:(p,zh)=>zh?`${p.turns} 匝，r = ${fmt(p.radius!)} mm，每边长 100 mm。B = ${fmt(p.field!/1000)} T 向右，电流 ${fmt(p.amps!)} A。${p.mode?'滑环直连':'电刷换向'}，起点 P 在右，逆时针为正。`:
    `${p.turns} turns, radius ${fmt(p.radius!)} mm, active length 100 mm. B = ${fmt(p.field!/1000)} T right, current ${fmt(p.amps!)} A. ${p.mode?'Slip rings':'Split ring'}. P starts on the right. CCW is positive.`,
  note:explain,feedback:explain,
  assume:['单线圈、两极、匀强横向磁场。外力带动每秒一圈，给定电流，忽略电感、刷宽和摩擦。电刷恰对绝缘缝时瞬时开路。滑环直连保持线圈接线不变。只求电磁转矩。','Two poles, one coil in a uniform transverse field. External drive at 1 rev/s, prescribed current, no inductance, brush width or friction. Instant open circuit at each split. Slip rings keep the same coil connections. Electromagnetic torque only.'],
  caption:['从电刷端看。点为电流朝外，叉为朝里，箭头指受力方向。两条边各长 100 mm。轴由外力带动，逆时针为正。','Brush-end view. A dot means current out, a cross means in. Arrows show force direction. Each active side is 100 mm long. External drive, CCW positive.'],
  math:[tex`F_{P,y}=NB\ell I_P,\quad x_P=r\cos\theta`,tex`T_z=x_P F_{P,y}+x_Q F_{Q,y}=2x_P F_{P,y}`],
  forecast:{at:'half',direct:true,label:'半圈后的合转矩',en:'Net torque at half a turn',unit:'mN·m',
    scale:brushScale,read:(p,t)=>brushAt(p,t).torque,explain},
  source:'MIT 6.685 Electric Machines, notes 6 sec. 1.3 · OpenStax Physics 20.2, torque on a loop.',
})
