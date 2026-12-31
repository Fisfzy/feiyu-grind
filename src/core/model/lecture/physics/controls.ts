import type { Control, Params } from './types.js'

/** 只用于可以把近地面重力看成常量的题。卫星轨道另由 GM / r² 求。 */
export const gravity: Control = {
  key: 'gravity', label: '重力加速度', en: 'Gravity', unit: 'm/s²',
  min: 1.6, max: 25, step: 0.1, initial: 9.8,
  limit: 'positive downward gravity, constant over the height of the apparatus',
}

/** 题面上的 g 和早期讲稿里的 gravity 是同一个量。 */
export const keyOf = (key: string): string => key === 'g' ? 'gravity' : key === 'fieldT' ? 'field' : key
/** field 一直用 mT。原题用 T 时明写 fieldT，绝不按数值大小猜单位。 */
export const valueOf = (item: { key: string; value: number }): number =>
  item.key === 'fieldT' ? 1000 * item.value : item.value

/** 题目按外层 min/max 校验。保留原来便于用手拖的区间，不让量程决定模型能不能算。 */
export const domain = (c: Control, min: number, max: number, limit?: string): Control =>
  ({ ...c, min, max, slider: { min: c.min, max: c.max }, ...(limit ? { limit } : {}) })

const round = (x: number) => Number(x.toPrecision(12))

/** 同一次试验的尺子固定在题给值附近，不能一边拖，尺子的两端一边跟着走。 */
function localRuler(c: Control, given: number): Control {
  if (c.choices || !Number.isFinite(given)) return { ...c }
  const rail = c.slider ?? c
  const width = rail.max - rail.min
  const size = Math.abs(given)
  // 小的离散集合全部可选。题面在原来量级内时沿用旧刻度，包括 1030 kg/m³ 这样的非整格题。
  const local = given >= rail.min && given <= rail.max
  if (local && ((c.count && width <= 32) || (!c.slider && width / c.step <= 100)))
    return { ...c, min: rail.min, max: rail.max }
  const nearby = size === 0 || (size * 20 >= width && size >= 4 * c.step)
  if (local && nearby && c.slider && width / c.step <= 120 && Math.abs(given - (rail.max + rail.min) / 2) < width / 3)
    return { ...c, min: rail.min, max: rail.max }
  const half = local && nearby ? Math.min(width / 2, size || width / 2)
    : size * (c.min > 0 ? .6 : 1) || width / 2
  // 量级改变时取便于读数的 1、2 或 5 倍刻度，避免 360 期贷款一次只能调 1 元。
  const power = 10 ** Math.floor(Math.log10(half / 40))
  const unit = power * (half >= 200 * power ? 5 : half >= 80 * power ? 2 : 1)
  const step = local && nearby && half / c.step >= 4 && half / c.step <= 90 ? c.step
    : Math.max(c.count ? 1 : 1e-9, round(unit))
  const centre = step === c.step ? c.initial : 0
  const span = Math.max(4 * step, half)
  const min = Math.max(c.min, round(centre + Math.floor((given - span - centre) / step + 1e-8) * step))
  const max = Math.min(c.max, round(centre + Math.ceil((given + span - centre) / step - 1e-8) * step))
  // 原尺允许反向时保留相反数。否则从 −10 开始试，最右只能到 0，做不出正负对照。
  const mirror = rail.min < 0 && rail.max > 0 ? -given : given
  return { ...c, min: Math.max(c.min, Math.min(min, given, mirror)),
    max: Math.min(c.max, Math.max(max, given, mirror)), step, initial: centre }
}

/** 一道题要能在原条件附近调，也要能跨过会改变现象的点，如液体密度或焦距。 */
export function rulerFor(c: Control, given: number, conditions?: Params): Control {
  const r = localRuler(c, given)
  if (!c.crossing || !conditions) return r
  const point = c.crossing(conditions)
  if (!(point >= c.min && point <= c.max)) return r
  const margin = Math.max(2 * r.step, .4 * Math.abs(point))
  const below = Math.floor((point - margin - r.initial) / r.step + 1e-8)
  const above = Math.ceil((point + margin - r.initial) / r.step - 1e-8)
  return { ...r, notch: point,
    min: Math.max(c.min, Math.min(r.min, round(r.initial + below * r.step))),
    max: Math.min(c.max, Math.max(r.max, round(r.initial + above * r.step))),
  }
}

/** 不用统一保留五位小数，10⁻⁶ 和 1.01×10⁻⁶ 在轨迹实验里是不同的起点。 */
export function controlText(n: number, step: number): string {
  const value = Number(n.toPrecision(12))
  const rounded = Number(n.toFixed(5))
  return String(value !== 0 && (rounded === 0 || Math.abs(value - rounded) >= step / 2) ? value : rounded)
}

/** 只改屏幕播放速度，不改采样时间、课件的终点或圈选回执。 */
export function playbackRate(duration: number, preferred = 1): number {
  return Math.min(duration / 2.5, Math.max(preferred, duration / 10))
}

/** 正轴上限向上取整到便于分格的数。只用在画面，读数和回报始终按原值算。 */
export function niceTop(value: number): number {
  if (!(value > 0)) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  const unit = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(v => v * power >= value) ?? 10
  return round(unit * power)
}
export const digits = (v: number, significant = 3): string => {
  const n = Number(v.toPrecision(significant))
  return Math.abs(n) >= 1e5 || (n && Math.abs(n) < .001) ? n.toExponential().replace('e+', 'e') : String(n)
}
