import { domain, gravity } from './controls.js'
import type { Params, PhysicsSpec } from './types.js'

export function push(p: Params, t: number) {
  const mass = p.mass!, g = p.gravity ?? gravity.initial, applied = p.force!
  // 简化为最大静摩擦系数和动摩擦系数相同。初态静止。
  const normal = mass * g
  const friction = Math.min(normal * p.friction!, applied)
  const a = (applied - friction) / mass
  return { normal, friction, a, x: a * t * t / 2, v: a * t, applied }
}

export function balance(p: Params, t: number) {
  // 两端质点固定在无质量杆上，角度向右下为正。用短步长积分 θ'' = k cos θ。
  const g = p.gravity ?? gravity.initial
  const left = p.left! * p.arm! * g, right = p.right! * 2 * g
  const k = (right - left) / (p.left! * p.arm! ** 2 + p.right! * 4)
  let angle = 0, speed = 0
  const dt = t / 80
  for (let i = 0; i < 80; i++) {
    speed += k * Math.cos(angle) * dt / 2
    angle += speed * dt
    speed += k * Math.cos(angle) * dt / 2
  }
  return { left: left * Math.cos(angle), right: right * Math.cos(angle), angle, k }
}

export function orbit(p: Params) {
  const radius = 6371 + p.height!
  const speed = Math.sqrt(398600.44 / radius)
  return { radius, speed, period: 2 * Math.PI * radius / speed, a: speed ** 2 / radius * 1000 }
}

export function emission(p: Params) {
  const hc = 1239.841984 // eV·nm
  const photon = hc / p.wavelength!
  const energy = photon - p.work!
  // 阈值两侧不能把 3.0996 和 3.1 都报成 3.1，再说前者更小。
  const digits = Math.abs(energy) < 0.005 ? 6 : 2
  return { photon, cutoff: hc / p.work!, energy, digits }
}

export const extra: Record<string, PhysicsSpec> = {
  force: {
    predictAt: 'end', title: '水平推力与摩擦力', en: 'Force & friction',
    controls: [
      domain({ key: 'force', crossing: p => p.friction! * p.mass! * p.gravity!, label: '推力', en: 'Push', min: 0, max: 200, step: 0.5, initial: 16, unit: 'N' }, 0, 10000, 'nonnegative horizontal push from rest'),
      domain({ key: 'mass', label: '质量', en: 'Mass', min: 0.05, max: 20, step: 0.5, initial: 2, unit: 'kg' }, 0.01, 1000, 'positive mass in kg'),
      domain({ key: 'friction', label: '摩擦系数', en: 'Friction', min: 0, max: 1, step: 0.05, initial: 0.4, unit: '' }, 0, 2, 'use a nonnegative coefficient for both static and sliding friction'), gravity,
    ],
    duration: () => 3,
    sample(p, t, zh) {
      const { a, applied, friction, v } = push(p, t)
      return {
        metrics: [{ label: '合力', en: 'Net force', value: applied - friction, unit: 'N' }, { label: '加速度', en: 'Acceleration', value: a, unit: 'm/s²' }, { label: '速度', en: 'Velocity', value: v, unit: 'm/s' }],
        formula: 'F − f = ma',
        note: zh ? '从静止开始。把推力调到 μmg 以下，看静摩擦力怎样跟着变。这里取 μₛ = μₖ。' : 'Starts at rest. Below μmg, static friction matches the push. Here μₛ = μₖ.',
      }
    },
  },
  lever: {
    title: '杠杆平衡', en: 'Lever & torque',
    controls: [
      domain({ key: 'left', label: '左端质量', en: 'Left mass', min: 0.05, max: 20, step: 0.5, initial: 4, unit: 'kg' }, 0.01, 1000, 'positive mass in kg'),
      domain({ key: 'arm', label: '左杆长', en: 'Left length', min: 0.5, max: 3, step: 0.1, initial: 1.5, unit: 'm' }, 0.1, 10, 'positive length measured from the fulcrum'),
      domain({ key: 'right', label: '右端质量', en: 'Right mass', min: 0.05, max: 20, step: 0.5, initial: 2, unit: 'kg' }, 0.01, 1000, 'positive mass in kg'), gravity,
    ],
    duration(p) { return Math.min(1.5, Math.sqrt(0.56 / Math.abs(balance(p, 0).k))) },
    speed: 0.22,
    sample(p, t, zh) {
      const { left, right } = balance(p, t)
      return {
        metrics: [{ label: '左力矩', en: 'Left torque', value: left, unit: 'N·m' }, { label: '右力矩', en: 'Right torque', value: right, unit: 'N·m' }, { label: '合力矩大小', en: 'Net magnitude', value: Math.abs(right - left), unit: 'N·m' }],
        formula: 'τ = mg × r cos θ',
        note: zh ? '轻杆从水平静止释放。重力竖直，力臂取到支点的水平距离。两边力矩大小相等时杆不转。' : 'A light rod released from rest. For vertical weights use horizontal distances. Equal opposing torques balance.',
      }
    },
  },
  orbit: {
    title: '卫星圆轨道', en: 'Circular orbit',
    controls: [domain({ key: 'height', label: '距地表高度', en: 'Altitude', min: 200, max: 40000, step: 100, initial: 2000, unit: 'km' }, 100, 100000, 'a circular Earth orbit above the lower atmosphere, neglecting drag')],
    duration: (p) => orbit(p).period, loop: true, speed: 1200,
    sample(p, zh) {
      const { speed, period, a } = orbit(p)
      return {
        metrics: [{ label: '轨道速率', en: 'Speed', value: speed, unit: 'km/s' }, { label: '向心加速度', en: 'Acceleration', value: a, unit: 'm/s²' }, { label: '周期', en: 'Period', value: period / 60, unit: 'min' }],
        formula: 'v = √(GM/r)    T = 2πr/v',
        note: zh ? '地心到卫星的距离 r = 6371 km + 高度。调高轨道，绕一圈会更久。卫星图标已放大，忽略空气阻力。' : 'Radius = 6371 km + altitude. A higher circular orbit takes longer. The satellite icon is enlarged. Air drag is ignored.',
      }
    },
  },
  photoelectric: {
    illustrative: true,
    title: '光电效应', en: 'Photoelectric effect',
    controls: [
      domain({ key: 'wavelength', label: '波长', en: 'Wavelength', min: 200, max: 800, step: 5, initial: 400, unit: 'nm' }, 100, 1500, 'UV to near-infrared, single-photon approximation'),
      domain({ key: 'work', label: '逸出功', en: 'Work function', min: 1, max: 5, step: 0.1, initial: 2.3, unit: 'eV' }, 0.5, 8, 'positive work function in eV'),
      { key: 'flux', label: '相对光子通量', en: 'Relative flux', min: 1, max: 4, step: 1, initial: 2, unit: '×' },
    ],
    duration: () => 4, loop: true,
    sample(p, zh) {
      const { energy, photon, cutoff, digits } = emission(p)
      return {
        metrics: [{ label: '光子能量', en: 'Photon energy', value: photon, unit: 'eV', digits }, { label: '截止波长', en: 'Cutoff', value: cutoff, unit: 'nm', digits: digits === 6 ? 4 : 1 }, { label: '最大动能', en: 'Max. energy', value: energy >= 0 ? energy : '—', unit: 'eV' }],
        formula: 'E = hc/λ    E ≥ W → Kₘₐₓ = E − W',
        note: zh ? '单光子模型，运动只示意。把波长调到截止值以上，光子再多也打不出电子。' : 'Single-photon model. Motion schematic. Beyond the cutoff wavelength more photons cannot eject electrons.',
      }
    },
  },
}
