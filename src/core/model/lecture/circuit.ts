/**
 * 一节电池、一到三个灯泡。电流和亮度按欧姆定律算，不由导师说。
 * 简化的地方只有两处：灯泡的电阻当作不变，电池和电线不算电阻。图下面会写明。
 */
import type { CircuitAction, Locale, Wiring } from './types.js'

export interface CircuitState {
  readonly wiring: Wiring
  readonly volts: number
  /** 拧下来的灯，从 1 数起。 */
  readonly out: readonly number[]
  readonly closed: boolean
}
export interface Lamp {
  readonly amps: number
  /** 和「电池上只接它一个」比，有几成亮（按功率）。 */
  readonly share: number
}

export const circuitStart = ({ wiring, volts, out = [] }: CircuitAction): CircuitState => ({ wiring, volts, out, closed: true })

export function solve(ohms: readonly number[], { wiring, volts, out, closed }: CircuitState): { readonly lamps: readonly Lamp[]; readonly total: number } {
  const dark = { amps: 0, share: 0 }
  const isOut = (index: number): boolean => out.includes(index + 1)
  if (wiring === 'series') {
    const whole = ohms.reduce((sum, one) => sum + one, 0)
    // 只有一条路，断一处就全断
    if (!closed || ohms.some((_, i) => isOut(i))) return { lamps: ohms.map(() => dark), total: 0 }
    const amps = volts / whole
    return { lamps: ohms.map((one) => ({ amps, share: (one / whole) ** 2 })), total: amps }
  }
  const lamps = ohms.map((one, i) => (!closed || isOut(i) ? dark : { amps: volts / one, share: 1 }))
  return { lamps, total: lamps.reduce((sum, { amps }) => sum + amps, 0) }
}

/** 0 不亮，1 比单独接它一个时暗，2 一样亮。 */
export const levelOf = ({ share }: Pick<Lamp, 'share'>): 0 | 1 | 2 => (share <= 0 ? 0 : share < 0.97 ? 1 : 2)

/** 学习者给每个灯猜的亮度，和算出来的比。拧下来的不用猜。 */
export function sayCircuit(action: CircuitAction, guess: readonly number[], locale: Locale): { readonly close: boolean; readonly text: string } {
  const zh = locale === 'zh'
  const wrong = new Map<string, { drew: number; real: number; lamps: number[] }>()
  solve(action.ohms, circuitStart(action)).lamps.forEach((lamp, i) => {
    const [drew, real] = [guess[i] ?? 0, levelOf(lamp)]
    if (action.out?.includes(i + 1) || drew === real) return
    const same = wrong.get(`${drew}${real}`)
    if (same) same.lamps.push(i + 1)
    else wrong.set(`${drew}${real}`, { drew, real, lamps: [i + 1] })
  })
  if (wrong.size === 0) return { close: true, text: zh ? '你猜对了。' : 'You got it right.' }
  const text = [...wrong.values()].map(({ drew, real, lamps }) => {
    if (zh) return `你猜${lamps.map((one) => `灯 ${one} `).join('和')}会${['灭', '暗一些', '一样亮'][drew]!}，其实${['不亮', '比单独接一个时暗', '和单独接一个时一样亮'][real]!}。`
    const many = lamps.length > 1
    return `You guessed that ${many ? 'bulbs' : 'bulb'} ${lamps.join(' and ')} ${many ? 'are' : 'is'} ${['off', 'dimmer', 'just as bright'][drew]!}, but ${many ? 'they are' : 'it is'} really ${['off', 'dimmer than a single bulb on its own', 'as bright as a single bulb on its own'][real]!}.`
  }).join(zh ? '' : ' ')
  return { close: false, text }
}
