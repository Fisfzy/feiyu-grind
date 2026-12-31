import { domain, gravity as gControl } from './controls.js'
import type { Control, Params, PhysicsSpec } from './types.js'

const fluidControl = (): Control => ({ key: 'fluid', label: '液体密度', en: 'Fluid density', min: 500, max: 13600, step: 50, initial: 1000, unit: 'kg/m³',
  slider: { min: 500, max: 1600 },
  limit: 'one uniform liquid in the supported range up to mercury' })

// Wide tank, fixed free surface. The block stays upright; the porous stop lets
// water reach the underside even when the block rests on the bottom.
export const tank = { height: 0.10, start: 0.10, bottom: 0.23 }
// 完全浸没时浮力、重力不变，只有阻力随速度变。对线性阻力的逐格递推求和，
// 密度差特别小、要上浮好几分钟时也不用从头循环数万格。离开液面后再逐格算。
interface Motion { depth: number; speed: number; settled: boolean; time: number }
export const startDepth = (p: Params): number => p.centre === undefined ? tank.start : -p.centre / 100

/** 物块可从液面附近松手，此时排液量会在第一帧就变。完全进入液体时可能仍有向下的速度。 */
function enter(rho: number, liquid: number, g: number, t: number, start: number): Motion {
  const tau = rho / (10 * liquid)
  const hz = Math.max(240, Math.ceil(4 / tau))
  const equilibrium = tank.height * (rho / liquid - .5)
  let depth = start, speed = 0
  for (let i = 0; i / hz < Math.min(36, t); i++) {
    const step = Math.min(1 / hz, t - i / hz)
    const wet = Math.max(0, depth / tank.height + .5)
    speed += step * (g * (1 - liquid * wet / rho) - speed / tau)
    depth += step * speed
    const elapsed = i / hz + step
    if (depth >= tank.height / 2 || (rho > liquid && depth >= tank.height / 2 - 1e-12)) {
      const rest = submerged(rho, liquid, g, Math.max(0, t - elapsed), depth, speed)
      return { ...rest, time: elapsed + rest.time }
    }
    if (rho <= liquid && Math.abs(depth - equilibrium) < 1e-8 && Math.abs(speed) < 1e-7) {
      return { depth: equilibrium, speed: 0, settled: true, time: elapsed }
    }
  }
  return { depth, speed, settled: false, time: t }
}

/** 全浸后速度 v = u + (v₀ − u) exp(−t/τ)。解出触底或反向的时刻，密度差再小也不用逐帧找。 */
function submerged(rho: number, liquid: number, g: number, t: number, start: number, v0: number): Motion {
  const tau = rho / (10 * liquid), u = (rho - liquid) / liquid * g / 10
  const floor = tank.bottom - tank.height / 2
  const at = (time: number): Motion => ({ time, settled: false,
    depth: start + u * time - (v0 - u) * tau * Math.expm1(-time / tau),
    speed: u + (v0 - u) * Math.exp(-time / tau) })
  const turn = u < 0 ? tau * Math.log1p(-v0 / u) : u === 0 ? 24 * tau : (floor - start) / u + 2 * tau
  if (at(turn).depth >= floor) {
    let a = 0, b = turn
    for (let i = 0; i < 96; i++) {
      const mid = (a + b) / 2
      if (at(mid).depth < floor) a = mid
      else b = mid
    }
    return t < b ? at(t) : { time: b, depth: floor, speed: 0, settled: true }
  }
  if (t < turn) return at(t)
  if (u === 0) return { time: turn, depth: start + tau * v0, speed: 0, settled: true }
  const rest = floatMotion(rho, liquid, g, t - turn, at(turn).depth)
  return { ...rest, time: turn + rest.time }
}

function floatMotion(rho: number, liquid: number, g: number, t: number, start: number): Motion {
  const { height, bottom } = tank
  if (start < height / 2) return enter(rho, liquid, g, t, start)
  const onGrate = bottom - height / 2
  if (rho === liquid) return { depth: start, speed: 0, settled: true, time: 0 }
  const sinking = rho > liquid
  const boundary = sinking ? onGrate : height / 2
  const terminal = (rho - liquid) / liquid * g / 10
  const tau = rho / (10 * liquid)
  const hz = Math.max(240, Math.ceil(4 / tau)), dt = 1 / hz
  const logStep = Math.log1p(-dt / tau)
  const progress = (n: number) => -Math.expm1(n * logStep)
  const travel = (n: number) => n / hz - (tau - dt) * progress(n)
  const span = (boundary - start) / terminal
  // 首次露出液面（或接触网架）的那一格。即使密度只差一个浮点间隔也有界。
  let low = Math.floor(span * hz), high = Math.ceil((span + tau) * hz)
  for (let i = 0; i < 20 && high - low > 1; i++) {
    const mid = Math.floor((low + high) / 2)
    if (travel(mid) < span) low = mid
    else high = mid
  }
  const crossing = high / hz
  const tick = t < crossing ? Math.floor(t * hz) : high
  let depth = start + terminal * travel(tick), speed = terminal * progress(tick)
  if (t < crossing) {
    const remainder = t - tick / hz
    speed += (terminal - speed) * remainder / tau
    depth += remainder * speed
    const settled = sinking && depth >= onGrate
    return { depth: settled ? onGrate : depth, speed: settled ? 0 : speed, settled, time: t }
  }
  if (sinking) return { depth: onGrate, speed: 0, settled: true, time: crossing }
  const equilibrium = height * (rho / liquid - 0.5)
  const atRest = () => Math.abs(depth - equilibrium) < 1e-8 && Math.abs(speed) < 1e-7
  if (atRest()) return { depth: equilibrium, speed: 0, settled: true, time: crossing }
  // 用相对出水时刻的时间，避免超长的完全浸没阶段吞掉小步长。
  // 可选重力下最慢的衰减时间常数不超过 0.625 s，给 48 倍余量。
  // 仍未收敛就报告无可用终态，绝不把超时当成静止。
  const elapsed = Math.min(30, Math.max(0, t - crossing))
  for (let i = 0; i / hz < elapsed; i++) {
    const step = Math.min(dt, elapsed - i / hz)
    const wet = Math.min(1, Math.max(0, depth / height + 0.5))
    speed += step * (g * (rho - liquid * wet) / rho - speed / tau)
    depth += step * speed
    if (atRest()) {
      return { depth: equilibrium, speed: 0, settled: true, time: crossing + i / hz + step }
    }
  }
  return { depth, speed, settled: false, time: t }
}

/** 保留早期的 0.25 s 观察点，其余只演到位置、速度都收敛或碰到支架。
 * 旧课显式指定 5 s 时仍可继续看静止帧，见 checkModel。 */
export function buoyancyDuration(p: Params): number {
  const s = floatMotion(p.density ?? 600, p.fluid ?? 1000, p.gravity ?? gControl.initial, Infinity, startDepth(p))
  return s.settled ? Math.max(.25, s.time, Math.ceil((s.time + .01) * 100) / 100) : NaN
}

export function buoyancyAt(p: Params, t: number) {
  const density = p.density ?? 600, liquid = p.fluid ?? 1000
  const gravity = p.gravity ?? gControl.initial, litres = p.volume ?? 1
  const { depth, speed, settled } = floatMotion(density, liquid, gravity, Math.max(0, t), startDepth(p))
  const weight = density * gravity * litres / 1000
  const fullLift = liquid * gravity * litres / 1000
  const resting = density > liquid && depth === tank.bottom - tank.height / 2
  const ratio = Math.max(0, Math.min(1, depth / tank.height + 0.5))
  const displaced = litres * ratio
  const lift = fullLift * ratio
  const support = resting ? Math.max(0, weight - lift) : 0
  const resistance = 10 * liquid * litres / 1000 * speed
  return { density, liquid, gravity, fullLift, litres, depth, speed, ratio, displaced, weight, lift, support, resistance, resting, settled }
}

// Gauge pressure relative to the open surface. The probe is gently lowered
// to the selected depth without altering the otherwise still column.
const atmosphere = 101.325 // kPa
const loweringTime = 3
export function pressureAt(p: Params, t: number) {
  const liquid = p.fluid ?? 1000
  const gravity = p.gravity ?? gControl.initial
  const u = Math.max(0, Math.min(1, t / loweringTime))
  const depth = (p.depth ?? 3) * u * u * (3 - 2 * u)
  const gauge = liquid * gravity * depth / 1000 // kPa
  return { liquid, gravity, depth, gauge, absolute: atmosphere + gauge }
}

// Two well-stirred portions of water separated by a conducting wall. The
// total heat capacity is conserved. No mass crosses the wall; no heat loss.
const specificHeat = 4180 // J/(kg K)
const conductance = 20 // W/K
export function heatAt(p: Params, t: number) {
  const mass = p.mass ?? 200
  const hot = p.hot ?? 80
  const cold = p.cold ?? 20
  const c1 = mass / 1000 * specificHeat
  const c2 = 0.2 * specificHeat
  const equilibrium = (c1 * hot + c2 * cold) / (c1 + c2)
  const tau = c1 * c2 / (conductance * (c1 + c2))
  const difference = (hot - cold) * Math.exp(-Math.max(t, 0) / tau)
  const left = equilibrium + difference * c2 / (c1 + c2)
  const right = equilibrium - difference * c1 / (c1 + c2)
  const heat = Math.max(0, c2 * (right - cold) / 1000)
  return { mass, hot, cold, left, right, equilibrium, difference, tau, heat }
}

// SI gas constant in kPa L/(mol K). The moving dots only illustrate agitation.
export function gasAt(p: Params) {
  const volume = p.volume ?? 5
  const temperature = p.temperature ?? 300
  const moles = p.moles ?? 0.2
  const nRT = moles * 8.314462618 * temperature
  return { volume, temperature, moles, nRT, absolute: nRT / volume, rate: Math.sqrt(temperature / 300) }
}

// Approximate heating curve of pure water at one atmosphere. Heat capacities
// in J/(kg K), specific latent heats in J/kg. Ignore vessel heat capacity,
// losses, evaporation below 100 °C and any subsequent heating of the vapour.
const iceHeat = 2100, fusion = 334_000, vaporization = 2_256_000
export function phaseAt(p: Params, t: number) {
  const mass = p.mass ?? 200 // g
  const kg = mass / 1000, power = p.power ?? 1000 // W
  const melt = kg * (20 * iceHeat) / power
  const thawed = kg * (20 * iceHeat + fusion) / power
  const boil = kg * (20 * iceHeat + fusion + 100 * specificHeat) / power
  const end = kg * (20 * iceHeat + fusion + 100 * specificHeat + vaporization) / power
  const elapsed = Math.max(0, Math.min(t, end))
  const progress = (a: number, b: number) => Math.max(0, Math.min((elapsed - a) / (b - a), 1))
  const stage = elapsed < melt ? 'ice' : elapsed < thawed ? 'melting'
    : elapsed < boil ? 'water' : elapsed < end ? 'boiling' : 'vapour'
  const temperature = elapsed < melt ? -20 * (1 - elapsed / melt) : 100 * progress(thawed, boil)
  const melted = mass * progress(melt, thawed)
  const vapour = mass * progress(boil, end)
  const ice = mass - melted, liquid = melted - vapour
  return { melt, thawed, boil, end, elapsed, stage, temperature, ice, liquid, vapour, heat: power * elapsed / 1000 }
}

export const fluids: Record<string, PhysicsSpec> = {
  phase: {
    predictAt: 'melting', title: '冰的熔化与水的沸腾', en: 'Melting and boiling',
    controls: [
      domain({ key: 'mass', label: '冰的质量', en: 'Ice mass', min: 100, max: 500, step: 50, initial: 200, unit: 'g' }, 1, 10000, 'positive water mass in g'),
      domain({ key: 'power', label: '加热功率', en: 'Heating power', min: 200, max: 2000, step: 100, initial: 1000, unit: 'W' }, 1, 10000, 'constant positive heating power'),
    ],
    duration: p => phaseAt(p, 0).end, speed: 90,
    sample: (p, t, zh) => {
      const s = phaseAt(p, t)
      return {
        metrics: [
          { label: '温度', en: 'Temperature', value: s.temperature, unit: '°C' },
          { label: '液态水质量', en: 'Liquid mass', value: s.liquid, unit: 'g' },
          { label: '总吸热量', en: 'Heat input', value: s.heat, unit: 'kJ' },
        ],
        formula: zh ? 'Q总 = Pt   每段 ΔQ = mcΔT 或 LΔm' : 'Q = Pt   ΔQ = mcΔT or LΔm per stage',
        note: zh ? '纯水，1 个标准大气压。忽略容器吸热、散热和沸腾前的蒸发。两段平台上热量都用于改变物态，最后一滴水汽化时停止。'
          : 'Pure water at 1 atm. Ignore losses, vessel heating and evaporation before boiling. Heat changes phase on both plateaus. Stop at the last drop.',
      }
    },
  },
  buoyancy: {
    title: '浮力与浮沉', en: 'Buoyancy',
    predictAt: 'end', focuses: ['lift', 'weight', 'displaced', 'balance', 'support', 'depth'],
    controls: [
      { key: 'density', label: '物体密度', en: 'Block density', min: 100, max: 22500, step: 50, initial: 600, unit: 'kg/m³',
        slider: { min: 100, max: 1600 }, crossing: p => p.fluid!,
        limit: 'a positive bulk density in the solid-block range' },
      fluidControl(),
      domain({ key: 'volume', label: '物体体积', en: 'Block volume', min: 0.05, max: 10, step: 0.25, initial: 1, unit: 'L' }, 0.01, 100, 'positive displaced volume in litres'), gControl,
      { key: 'centre', label: '松手高度（液面为 0）', en: 'Release height above surface', min: -18, max: 5, initial: -10, step: .1, unit: 'cm',
        limit: 'the 10 cm block must clear the grate and touch the liquid on release' },
    ],
    duration: buoyancyDuration, speed: 0.65,
    sample: (p, t, zh) => {
      const s = buoyancyAt(p, t)
      const percent = Math.round(1000 * s.density / s.liquid) / 10
      const note = s.density > s.liquid
        ? zh ? '完全浸没时，重力仍大于浮力。沉底后，网架的支持力补足差额。' : 'Even fully submerged, weight wins. The grate supports the difference on contact.'
        : s.density === s.liquid
          ? zh ? '密度相同。完全浸没时浮力等于重力。若松手时还有一部分露在外面，物块会先往下走。' : 'Equal densities: buoyancy balances weight anywhere fully submerged. Released partly above the surface, it first moves down.'
          : zh ? '露出液面的部分越多，排液越少。漂浮时浮力等于重力，约 ' + percent + '% 的体积浸在液体里。' : 'As the block emerges buoyancy falls to match its weight. About ' + percent + '% stays submerged at rest.'
      return {
        metrics: [
          { label: '排液体积', en: 'Displaced', value: s.displaced, unit: 'L', digits: 3 },
          { label: '浮力', en: 'Buoyancy', value: s.lift, unit: 'N' },
          { label: '重力', en: 'Weight', value: s.weight, unit: 'N' },
          { label: '中心高度（液面为 0）', en: 'Centre above surface', value: -100 * s.depth, unit: 'cm' },
          s.resting ? { label: '支持力', en: 'Support', value: s.support, unit: 'N' }
            : { label: '阻力（向上为正）', en: 'Drag (up positive)', value: s.resistance, unit: 'N' },
        ],
        formula: (zh ? 'F浮 = ρ液 g V排' : 'Fᵦ = ρ g Vdisplaced') + '   g = ' + s.gravity + ' m/s²',
        note,
      }
    },
  },
  pressure: {
    predictAt: 'target', title: '液体压强', en: 'Hydrostatic pressure',
    controls: [
      domain({ key: 'depth', label: '目标深度', en: 'Target depth', min: 0, max: 10, step: 0.5, initial: 3, unit: 'm' }, 0, 1000, 'nonnegative depth in a uniform, incompressible liquid'),
      fluidControl(), gControl,
    ],
    duration: () => loweringTime,
    sample: (p, t, zh) => {
      const s = pressureAt(p, t)
      return {
        metrics: [
          { label: '当前深度', en: 'Depth', value: s.depth, unit: 'm' },
          { label: '表压', en: 'Gauge', value: s.gauge, unit: 'kPa' },
          { label: '绝对压强', en: 'Absolute', value: s.absolute, unit: 'kPa', digits: 3 },
        ],
        formula: 'p − p₀ = ρ g h   g = ' + s.gravity + ' m/s²   p₀ = ' + atmosphere + ' kPa',
        note: zh ? '液面处表压为 0。每深 1 m，表压增加 ' + (s.liquid * s.gravity / 1000).toFixed(2) + ' kPa。绝对压强还要加上大气压。'
          : 'Gauge pressure starts at zero and gains ' + (s.liquid * s.gravity / 1000).toFixed(2) + ' kPa per metre. Add atmospheric pressure for absolute pressure.',
      }
    },
  },
  heat: {
    predictAt: 'equilibrium', title: '热传递与热平衡', en: 'Thermal equilibrium',
    controls: [
      domain({ key: 'hot', label: '热水初温', en: 'Hot start', min: 50, max: 95, step: 5, initial: 80, unit: '°C' }, 0, 100, 'liquid water at one atmosphere without phase change'),
      domain({ key: 'cold', label: '冷水初温', en: 'Cold start', min: 5, max: 45, step: 5, initial: 20, unit: '°C' }, 0, 100, 'liquid water at one atmosphere without phase change'),
      domain({ key: 'mass', label: '热水质量', en: 'Hot mass', min: 100, max: 300, step: 25, initial: 200, unit: 'g' }, 1, 10000, 'positive water mass in g'),
    ],
    duration: p => 13 * heatAt(p, 0).tau, speed: 24,
    sample: (p, t, zh) => {
      const s = heatAt(p, t)
      return {
        metrics: [
          { label: '左侧水温', en: 'Left', value: s.left, unit: '°C' },
          { label: '右侧水温', en: 'Right', value: s.right, unit: '°C' },
          { label: '已传热量', en: 'Transferred', value: s.heat, unit: 'kJ' },
        ],
        formula: zh ? 'Q = m热 c ΔT降 = m冷 c ΔT升' : 'Q = m₁c (T₁(0) − T₁) = m₂c (T₂ − T₂(0))',
        note: zh ? '外壁绝热，两侧的水不混合。温差越小，传热越慢。水量多的一侧温度变化小。'
          : 'Insulated walls, no mixing. Heat transfer slows down. The larger mass changes temperature less.',
      }
    },
  },
  gas: {
    illustrative: true,
    title: '理想气体状态方程', en: 'Ideal gas law',
    controls: [
      domain({ key: 'temperature', label: '热力学温度', en: 'Temperature', min: 200, max: 600, step: 20, initial: 300, unit: 'K' }, 1, 2000, 'positive absolute temperature in kelvin for an ideal gas'),
      domain({ key: 'volume', label: '气体体积', en: 'Volume', min: 3, max: 8, step: 0.5, initial: 5, unit: 'L' }, 0.01, 1000, 'positive gas volume in litres'),
      domain({ key: 'moles', label: '气体的物质的量', en: 'Gas amount', min: 0.1, max: 2, step: 0.1, initial: 0.2, unit: 'mol' }, 0.001, 100, 'positive amount of ideal gas'),
    ],
    duration: p => 9 / gasAt(p).rate, loop: true,
    sample: (p, _t, zh) => {
      const s = gasAt(p)
      return {
        metrics: [
          { label: '绝对压强', en: 'Pressure', value: s.absolute, unit: 'kPa' },
          { label: '体积', en: 'Volume', value: s.volume, unit: 'L' },
          { label: '温度', en: 'Temperature', value: s.temperature, unit: 'K' },
        ],
        formula: 'pV = nRT',
        note: zh ? `封住 ${s.moles} mol 气体。温度不变时，体积减半，绝对压强加倍。粒子运动为示意。`
          : `Sealed ${s.moles} mol. At fixed temperature, halving volume doubles absolute pressure. Particle motion is illustrative.`,
      }
    },
  },
}
