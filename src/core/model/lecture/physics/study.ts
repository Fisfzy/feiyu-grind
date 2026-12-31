import { subjects } from '../labs/catalog.js'
import { buoyancyAt } from './fluids.js'
import { physicsGuide } from './guide.js'
import { projectileAt, springAt } from './mechanics.js'
import type { Study } from './types.js'

/** 讲课、课后自查、离线实验册共用一份说明。单位和上下限就在每个模型的 controls 里。 */
export const studies: Record<string, Study> = {
  ...physicsGuide,
  ...Object.fromEntries(Object.entries(subjects).map(([k,v])=>[k,v.study])),
  buoyancy: {
    why: '往下多压一点，浮力就一直变大吗？', whyEn: 'Does pushing deeper always increase buoyancy?',
    tex: ['F_b=\\rho_\\ell gV_{\\rm sub}', 'F_g=mg', 'F_d=-10\\rho_\\ell Vv'],
    assumption: '宽槽，物块高 10 cm，直立不翻，网架透水。体积用 m³，阻力按速度估算，系数 10 s⁻¹。物块宽度示意，忽略水花。',
    assumptionEn: 'Wide tank, upright block 10 cm tall, permeable stop. Volume in m³. Linear drag with rate 10 s⁻¹. Block width schematic. No splashes.',
    source: 'OpenStax · University Physics I §14.4, §15.5',
    primary: 'density', compare: p => ({ ...p, density: p.density === 600 ? 900 : 600 }),
    traces: [{ key: 'lift', label: '浮力', en: 'Buoyancy', unit: 'N', tone: 'blue', read: (p, t) => buoyancyAt(p, t).lift }],
  },
  projectile: {
    why: '球在最高点停住了吗？', whyEn: 'Does the entire velocity vanish at the top?',
    tex: ['x=v_0t\\cos\\theta', 'y=h+v_0t\\sin\\theta-\\tfrac12 gt^2', 'v_y=v_0\\sin\\theta-gt'],
    assumption: '地面水平，重力不变，忽略空气阻力。球心代表质点，刚触地就停止推算。速度箭头共用比例。',
    assumptionEn: 'Level ground, uniform gravity, no drag. A point mass, up to first contact. Both velocity arrows use the same scale.',
    source: 'OpenStax · University Physics I §4.3',
    primary: 'angle', overlay: true, compare: p => ({ ...p, angle: p.angle === 30 ? 60 : 30 }),
    traces: [{ key: 'vx', label: '水平速度', en: 'Horizontal', unit: 'm/s', tone: 'blue', read: (p, t) => projectileAt(p, t).vx },
      { key: 'vy', label: '竖直速度', en: 'Vertical', unit: 'm/s', tone: 'warm', read: (p, t) => projectileAt(p, t).vy }],
  },
  spring: {
    why: '弹力消失时，木块也会停吗？', whyEn: 'Does zero force mean the block stops?',
    tex: ['\\omega=\\sqrt{k/m}', 'x=A\\cos(\\omega t)', 'v=-A\\omega\\sin(\\omega t)', 'F=-kx'],
    assumption: '水平、无摩擦、弹簧质量忽略。从右端静止松手，向右为正。向左拉从半个周期处开始。',
    assumptionEn: 'Frictionless horizontal track, massless ideal spring. Right is positive. Pull left to start half a cycle later.',
    source: 'OpenStax · University Physics I §15.1–15.2',
    primary: 'amplitude', compare: p => ({ ...p, amplitude: p.amplitude === .4 ? .8 : .4 }),
    traces: [
      { key: 'x', label: '位移', en: 'Position', unit: 'm', tone: 'green', read: (p, t) => springAt(p, t).x },
      { key: 'v', label: '速度', en: 'Velocity', unit: 'm/s', tone: 'blue', read: (p, t) => springAt(p, t).v },
      { key: 'force', label: '弹力', en: 'Force', unit: 'N', tone: 'warm', read: (p, t) => springAt(p, t).force },
    ],
  },
}
