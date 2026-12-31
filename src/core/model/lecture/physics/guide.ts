/** 同一题只换一个条件。默认另一组只在学生点「对比」且讲稿没给上一组时用。 */
import { balance,push } from './extra.js'
import { heatAt, phaseAt, pressureAt } from './fluids.js'
import { collisionAt, inclineAt, motionAt, motionSpan, pendulumAt, pulleyAt } from './mechanics.js'
import type { Study, Trace } from './types.js'
import { induction, longitudinal,superpose, transverse } from './waves.js'

function lesson(why: string, whyEn: string, primary: string, a: number, b: number, tex: string[], assumption: string,
  assumptionEn: string, section: string, traces?: Trace[]): Study {
  return { oneReading: true, why, whyEn, primary, compare: p => ({ ...p, [primary]: p[primary] === a ? b : a }),
    tex, assumption, assumptionEn, source: 'OpenStax · ' + section, ...(traces ? { traces } : {}) }
}
function line(key: string, label: string, en: string, unit: string, tone: Trace['tone'], read: Trace['read'], digits = 2): Trace {
  return { key, label, en, unit, tone, read, digits }
}
export const quantities: Record<string, string[]> = {
  pressure:['depth','gauge','absolute'], heat:['hot','cold','energy'], phase:['temperature','water','energy'],
  gas:['pressure','volume','temperature'], motion:['x','v','distance'], incline:['a','friction','normal'], collision:['v1','v2','momentum'],
  pendulum:['angle','speed','period'], circular:['speed','a','force'], pulley:['x','a','tension'], force:['net','a','v'],
  lever:['left','right','net'], orbit:['speed','a','period'], photoelectric:['photon','cutoff','kinetic'],
  induction:['flux','emf','current'], wave:['wavelength','period','shift'], sound:['wavelength','period','speed','shift'],
  interference:['amplitude','shift'], lens:['image','magnification'], field:['field','force'], magnetic:['radius','period','force'],
}
const f = String.raw
export const physicsGuide: Record<string, Study> = {
  heat: {
    ...lesson('冷热水各取一杯，最后一定是两温度的平均数吗？', 'Will the two temperatures simply average?', 'mass', 300, 100,
      [f`T_*=\frac{m_1T_1+m_2T_2}{m_1+m_2}`, f`\Delta T(t)=\Delta T_0 e^{-t/\tau}`],
      '隔板导热，不混合，不向外散热。冷水 200 g，比热 4180 J/(kg·K)，热导 20 W/K。',
      'Insulated pair. Heat crosses a partition, no mixing. Cold side 200 g. Specific heat 4180 J/(kg·K), conductance 20 W/K.',
      'University Physics II §1', [
        line('hot','左杯','Left','°C','warm',(p,t) => heatAt(p,t).left),
        line('cold','右杯','Right','°C','blue',(p,t) => heatAt(p,t).right),
      ]),
    forecast: { label: '平衡温度', en: 'Final temperature', unit: '°C',
      scale: p => ({ min: 0, max: 100, step: .1, start: p.cold! }), read: p => heatAt(p,0).equilibrium,
      explain: (p,_,zh) => p.hot === p.cold
        ? zh ? '两边一开始同温，没有热量净传递。' : 'The temperatures start equal, so there is no net heat transfer.'
        : p.mass === 200
        ? zh ? '两边都是 200 g，热水降几度，冷水就升几度。' : 'Both have 200 g of water, so one warms as much as the other cools.'
        : zh ? '水多的一杯每变 1 °C 要交换更多热量，温度变化就小。' : 'The larger sample needs more heat per degree, so its temperature changes less.' },
  },
  pressure: {
    ...lesson('下潜到 2 倍深度，绝对压强也翻倍吗？','Does doubling depth double absolute pressure?', 'depth', 6, 3,
      [f`p_g=\rho gh`,f`p=p_0+p_g`], '液面通大气，液体静止、密度恒定。只算静水压，探头只是用来选取深度。',
      'Open surface, constant density, still liquid. The moving probe selects depth only.', 'University Physics I §14', [
        line('gauge','表压','Gauge','kPa','blue',(p,t)=>pressureAt(p,t).gauge),
      ]),
    forecast: { label: '到目标深度时的表压', en: 'Gauge pressure at target depth', unit: 'kPa',
      scale: p => ({ min: 0, max: Math.ceil(1.1 * Math.max(10,p.depth!) * p.fluid! * p.gravity! / 10000) * 10, step: p.depth! > 100 ? 1 : .1, start: 0 }),
      read: (p,t) => pressureAt(p,t).gauge,
      explain: (_,__,zh) => zh ? '表压从液面算起，只算上方液柱的重量，没有把大气压加进去。' : 'Gauge pressure counts only the column above the probe. It starts at zero at the surface.' },
  },
  phase: {
    ...lesson('一直加热，温度也一直升吗？','Does constant heating always raise temperature?', 'power', 500, 1500,
      [f`Q=Pt`,f`Q=mc\Delta T\quad\text{or}\quad Q=mL`],
      '标准气压，纯冰从 −20 °C 开始。恒功率全部用来加热，水蒸气离开。质量包括已逸出的蒸气。',
      'Pure ice at −20 °C, 1 atm. All input power goes into heating. Mass includes escaped steam.', 'University Physics II §1'),
    forecast: { label: '冰熔化一半时的温度', en: 'Temperature when half melted', unit: '°C',
      scale: () => ({ min: -20, max: 100, step: 1, start: -20 }), read: (p,t)=>phaseAt(p,t).temperature,
      explain: (_,__,zh) => zh ? '还有冰和水共存，送进去的热量用于熔化冰。' : 'Ice and water coexist. The energy goes into melting more ice.' },
  },
  gas: lesson('压缩到一半，压强怎么变？','Does squeezing a gas halve its pressure?', 'volume', 4, 8,
    [f`pV=nRT`,f`v_{\rm rms}\propto\sqrt T`], '定量理想气体，K、L、kPa。粒子数与运动示意，只比较平衡态。',
    'Fixed amount of ideal gas, K, L, kPa. Equilibrium states only. Particle counts and motion illustrative.', 'University Physics II §2'),
  motion: {
    ...lesson('回到出发点，路程也回到 0 吗？','Is distance zero on returning to the start?', 'acceleration', 0, 2,
      [f`x=v_0t+\tfrac12 at^2`,f`v=v_0+at`,f`s=\int_0^t |v|\,dt`],
      '向右为正，加速度不变。刹车题算到速度为 0 即止，之后的虚线表示继续施加同样的加速度。','Right positive, constant acceleration. For braking stop at zero velocity. The dashed continuation assumes unchanged acceleration.',
      'University Physics I §3', [line('v','速度','Velocity','m/s','blue',(p,t)=>motionAt(p,t).v)]),
    forecast: { label: '时间轴末端的位置', en: 'Position at the end of the time axis', unit: 'm',
      scale: p => {
        const end = motionSpan(p)
        const span = Math.max(10, 10*Math.ceil((end*Math.abs(p.speed!) + end*end*Math.abs(p.acceleration!)/2 + 2)/10))
        return { min:-span, max:span, start:0, step:.1 }
      }, read: (p,t)=>motionAt(p,t).x,
      explain: (p,t,zh) => {
        const { turn } = motionAt(p,t)
        return turn>0 && turn<t ? zh ? '小车中途掉头了，向左和向右走的两段要相减。' : 'The cart turned. Its two legs have opposite signs.'
          : zh ? '把头尾速度取平均再乘时间，向左的速度记负数。' : 'Multiply the mean of the endpoint velocities by time. Left is negative.'
      } },
  },
  force: {
    ...lesson('推得动和推不动时，摩擦力都等于 μN 吗？','Is friction always μN?', 'friction', 0, .5,
      [f`f=\min(F,\mu mg)`, f`a=(F-f)/m`,f`v=at`],
      '水平面，从静止推。最大静摩擦系数与动摩擦系数相同。长距离会缩放。',
      'Horizontal, initially at rest. Equal static and kinetic coefficients. Distance scaled to fit.', 'University Physics I §6', [
        line('v','速度','Velocity','m/s','blue',(p,t)=>push(p,t).v),
      ]),
    forecast: { label: '3 s 后的速度', en: 'Velocity at 3 s', unit: 'm/s',
      scale: p => {
        const max = Math.max(5,Math.ceil(3.6 * p.force! / p.mass!))
        return { min: 0, max, step:max > 1000 ? 1 : .1, start: 0 }
      }, read: (p,t)=>push(p,t).v, explain: (p,t,zh) => push(p,t).a>0
        ? zh ? '先从推力中扣掉滑动摩擦力，剩下的力才让箱子加速。' : 'Only the push left after sliding friction accelerates the box.'
        : zh ? '推力没超过最大静摩擦力，箱子从静止开始就没动。' : 'The push did not exceed the static limit. The box stays at rest.' },
  },
  incline: lesson('沿坡滑下，质量大就一定更快吗？','Must a heavier block slide faster?', 'mass', 10, .2,
    [f`N=mg\cos\theta`,f`a=g\max(0,\sin\theta-\mu\cos\theta)`], '斜面长 5 m，静止释放，静摩擦上限和滑动摩擦用同一个系数，忽略空气阻力。',
    '5 m slope. Released from rest. Equal static and kinetic coefficients. No air drag.', 'University Physics I §6', [
      line('v','沿坡速度','Downhill','m/s','blue',(p,t)=>inclineAt(p,t).v),
    ]),
  collision: {
    ...lesson('动量守恒，动能也一定守恒吗？','Does momentum conservation imply kinetic energy conservation?', 'restitution', 1, 0,
      [f`m_Au=m_Av_A+m_Bv_B`, f`v_B-v_A=eu`], '沿直线瞬间碰撞，乙车起初静止。忽略外力冲量，车身大小示意。',
      'Instant 1-D impact. B starts at rest. Negligible external impulse. Cart sizes schematic.', 'University Physics I §9'),
    forecast: { label: '碰后甲车速度（向右为正）', en: 'Velocity of A after impact, right positive', unit: 'm/s',
      scale: p => ({ min:-Math.max(6,p.speed!), max:Math.max(6,p.speed!), step:p.speed! > 10 ? .1 : .05, start:0 }), read: (p,t)=>collisionAt(p,t).v1,
      explain: (p,t,zh) => {
        const {v1} = collisionAt(p,t)
        return zh ? `乙车向右带走动量，甲车${Math.abs(v1)<1e-10?'刚好停下':v1<0?'向左弹回':'继续向右走'}。两车的总动量没变。`
          : `B takes momentum to the right. A ${Math.abs(v1)<1e-10?'stops':v1<0?'rebounds':'continues right'}. Total momentum stays fixed.`
      } },
  },
  pendulum: lesson('经过最低点时，摆球会停吗？','Does the bob stop at the bottom?', 'length', .6, 2.4,
    [f`\ddot\theta=-\frac gL\sin\theta`,f`v^2=2gL(\cos\theta-\cos\theta_0)`],
    '轻绳、质点、无阻力。角度从竖直方向量，按实际摆幅求周期。','Massless string, point bob, no drag. Angle from vertical. Period uses the actual amplitude.',
    'University Physics I §15', [line('v','速率','Speed','m/s','blue',(p,t)=>Math.abs(pendulumAt(p,t).v))]),
  circular: lesson('速率不变，怎么还有加速度？','Can constant speed coexist with acceleration?', 'speed', 2, 4,
    [f`a=v^2/r`,f`T=2\pi r/v`], '匀速圆周运动。速度切向，加速度向心，箭头分量纲标示。',
    'Uniform circular motion. Tangential velocity and inward acceleration have different units.', 'University Physics I §4'),
  pulley: lesson('两边用同一根绳，张力等于哪一边的重量？','Does tension equal either weight?', 'mass2', 2, 3,
    [f`a_A=g\frac{m_A-m_B}{m_A+m_B}`,f`T=m_A(g-a_A)`], '轻绳不伸长，轻滑轮无摩擦。A 向下为正，砝码尺寸示意。',
    'Massless inextensible string, ideal pulley. A positive down. Weight sizes schematic.', 'University Physics I §5–6', [
      line('x','A 向下位移','A downward','m','blue',(p,t)=>pulleyAt(p,t).x),
    ]),
  lever: lesson('质量更大的那端一定下沉吗？','Must the heavier end go down?', 'arm', .5, 3,
    [f`\tau=mgr\cos\theta`,f`I\ddot\theta=\tau_R-\tau_L`], '水平松手，杆无质量，右端固定 2 m。用重力到支点的垂直距离作力臂。',
    'Released level, massless beam, right arm 2 m. Moment arm is the perpendicular distance to the line of force.', 'University Physics I §10, §12', [
      line('net','向右下的净力矩','Clockwise torque','N·m','warm',(p,t)=>{ const b=balance(p,t); return b.right-b.left }),
    ]),
  orbit: lesson('轨道越高，卫星就得跑得越快吗？','Are higher circular orbits faster?', 'height', 400, 20000,
    [f`v=\sqrt{GM/r}`,f`T=2\pi r/v`], '圆轨道。地球半径 6371 km，GM 取 398600.44 km³/s²。卫星放大，忽略其他天体。',
    'Circular orbit, Earth radius 6371 km, GM 398600.44 km³/s². Satellite enlarged. Other bodies omitted.', 'University Physics I §13 · JPL'),
  wave: lesson('绳结会跟着波峰跑吗？','Does the knot travel with a crest?', 'frequency', 2, 1,
    [f`y=A\sin(2\pi ft-2\pi x/\lambda)`,f`\lambda=v/f`], '右行简谐横波。跟踪原在 2 m 处的同一个绳结，竖直位移用 cm。','Right-moving sinusoidal transverse wave. Follow the same knot at 2 m. Vertical scale in cm.',
    'University Physics I §16', [line('shift','绳结位移','Knot','cm','warm',(p,t)=>transverse(p,t).y(2))]),
  sound: lesson('空气质点会从声源一路跑到耳边吗？','Does the same air travel all the way to your ear?', 'frequency', 250, 750,
    [f`\lambda=c/f`,f`s=A\sin(2\pi f(t-x/c))`], '约 20 °C 的空气，声速 343 m/s。微米级振动放大、放慢，跟踪质点的平衡位置不动。',
    'Air near 20 °C. Speed 343 m/s. Micrometre displacement magnified, time slowed. Each particle has a fixed mean position.', 'University Physics I §17',
    [line('shift','红点位移','At 1 m','μm','warm',(p,t)=>longitudinal(p,t).shift(1))]),
  interference: {
    ...lesson('波峰遇到波谷一定会完全抵消吗？','Does every crest meeting a trough cancel it?', 'phase', 180, 0,
      [f`y=y_1+y_2`,f`A^2=A_1^2+A_2^2+2A_1 A_2\cos\phi`],
      '两列正弦波都向右，频率 0.5 Hz，波长 4 m。在 2 m 处把同一时刻的位移相加。','Two rightward sinusoids at 0.5 Hz, wavelength 4 m. Add simultaneous displacements at 2 m.',
      'University Physics I §16', [line('one','波 1','Wave 1','cm','blue',(p,t)=>superpose(p,t).first(2)),
        line('two','波 2','Wave 2','cm','warm',(p,t)=>superpose(p,t).second(2)),
        line('sum','叠加后','Sum','cm','green',(p,t)=>superpose(p,t).sum(2))]),
    forecast: { label: '合波振幅', en: 'Resultant amplitude', unit: 'cm', scale:p=>({min:0,max:2*Math.max(3,p.a!,p.b!),step:.01,start:0}),
      read: (p,t)=>superpose(p,t).amplitude,
      explain: (p,_,zh) => p.phase === 180
        ? zh ? '相位相反，合振幅是两个振幅的差的绝对值。' : 'Opposite phases leave the absolute difference of the amplitudes.'
        : zh ? '先把同一时刻的位移相加，再找合波离中线最远的距离。' : 'Add simultaneous displacements, then look for the greatest distance from the midline.' },
  },
  induction: lesson('磁通量最大那一刻，电流也最大吗？','Does peak flux mean peak current?', 'frequency', 0, .5,
    [f`\Phi=AB_0\cos(2\pi ft)`,f`\mathcal{E}=-d\Phi/dt`,f`I=\mathcal{E}/R`], '单匝线圈，面积 0.01 m²，电阻 10 Ω，磁场垂直线圈平面，忽略自感。','One 0.01 m² loop, 10 Ω. Field normal to the loop. No self-induction.',
    'University Physics II §13', [line('flux','磁通量','Flux','mWb','blue',(p,t)=>induction(p,t).flux,3),
      line('emf','感应电动势','EMF','mV','warm',(p,t)=>induction(p,t).emf,3)]),
  magnetic: lesson('磁力一直推着质子，速率会增大吗？','Does a magnetic force speed up a proton?', 'field', -1, 1,
    [f`\mathbf F=q\mathbf v\times\mathbf B`,f`r=mv/(q|B|)\quad(B\ne 0)`],
    '初速度垂直均匀磁场，忽略其他作用。B 为 0 时走直线。速度用 km/s，磁场用 mT，运动放慢。',
    'Uniform field normal to the velocity, no other forces. Straight at B = 0. km/s and mT. Slowed down.', 'University Physics II §11'),
  field: lesson('试探电荷换号，电场也反过来吗？','Does reversing a test charge reverse the field?', 'probe', -1, 1,
    [f`E_r=kQ/r^2`,f`\mathbf F=q\mathbf E`], '真空点电荷，试探电荷不改变源电荷位置。箭头只作示意，图中不模拟粒子运动。',
    'Point charges in vacuum. Source held fixed. Schematic arrows, no particle dynamics.', 'University Physics II §5'),
  lens: lesson('把物体移到焦点以内，还能在屏上找到清晰的像吗？','Can a screen catch an image inside the focal length?', 'distance', 5, 30,
    [f`\frac1f=\frac1u+\frac1v`,f`m=-v/u`], '薄凸透镜，近轴光线。长度用 cm，光路逐段画出，时间不代表光速。物在焦点时出射光平行。',
    'Thin converging lens, paraxial rays. Distances in cm. Drawing sequence only, not light travel time. Parallel exit rays at the focus.', 'University Physics III §2'),
  photoelectric: lesson('频率不够高时，把灯调亮就能打出电子吗？','Can brighter subthreshold light eject electrons?', 'flux', 4, 1,
    [f`E=hc/\lambda`,f`K_{\max}=E-W\quad(E\ge W)`], '单光子近似，波长用 nm，能量用 eV。光子数表示相对通量，路径、时间、粒子大小示意。',
    'One-photon regime. Wavelength in nm, energy in eV. Counts indicate relative flux. Paths, timing and sizes schematic.', 'University Physics III §6'),
}

const notes: Record<string, [string,string]> = {
  wave:['横轴按波长缩放，竖直位移放大','Horizontal view fits the wavelength. Displacement enlarged.'],
  interference:['三条曲线共用同一位移刻度','Shared displacement scale for all three curves'],
  phase:['时间与容器按条件缩放，气泡大小为示意','Time and vessel scaled to fit. Bubbles schematic'],
  gas:['粒子数和运动示意','Particle count and motion schematic'],
  heat:['时间和水杯宽度为示意，水量看克数','Time and widths are schematic. Compare masses in grams.'],
  force:['距离随题设缩放','Distance scale fits the example'],
  motion:['车身放大，轨道随题设缩放','Cart enlarged. Track scaled to fit.'],
  collision:['车身放大，记录碰撞前后','Carts enlarged. Impact is instantaneous.'],
  pulley:['砝码大小示意','Weight sizes schematic'],
  pendulum:['摆球放大，摆长按图缩放','Bob enlarged. Length scaled to fit.'],
  circular:['半径随题目缩放，速度与加速度分开看','Velocity and acceleration have different units.'],
  sound:['质点位移放大，慢放','Displacement magnified. Slow motion.'],
  magnetic:['轨道按比例缩放，质子放大，箭头标方向','Orbit scaled. Proton enlarged. Arrows show directions.'],
  field:['试探电荷固定，箭头只标方向','Fixed charges. Arrows show directions.'],
  lens:['分步画光路，光速不按时间条计算','Ray construction only. Time does not measure light travel.'],
}
for (const [name,[sketch,sketchEn]] of Object.entries(notes)) Object.assign(physicsGuide[name]!,{sketch,sketchEn})
