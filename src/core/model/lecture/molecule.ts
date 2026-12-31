/**
 * 三个原子的分子。键长（皮米）和夹角（度）是实验值，全部取自 NIST 的 CCCBDB（第 22 版），图按它画，导师改不了。
 * 只收平面上画得准的；甲烷、氨那种立体的画在纸上就走样了，不放进来。
 */
import type { Formula, Locale, MoleculeAction } from './types.js'

export type Atom = 'H' | 'C' | 'N' | 'O' | 'S'
export interface Molecule {
  readonly name: Readonly<Record<Locale, string>>
  /** 带下标的写法。 */
  readonly formula: string
  readonly center: Atom
  readonly outer: Atom
  readonly length: number
  readonly angle: number
  /** 1.5：两根键一样长，介于单键和双键之间。 */
  readonly order: 1 | 1.5 | 2
  /** 中间那个原子上没拿来成键的电子，一团一个数：2 是一对，1 是落单的一个。 */
  readonly spare: readonly (1 | 2)[]
  /** 电子更靠近谁，谁就偏负。 */
  readonly negative: 'center' | 'outer'
}

export const MOLECULES: Readonly<Record<Formula, Molecule>> = {
  H2O: { name: { zh: '水', en: 'Water' }, formula: 'H₂O', center: 'O', outer: 'H', length: 95.8, angle: 104.5, order: 1, spare: [2, 2], negative: 'center' },
  H2S: { name: { zh: '硫化氢', en: 'Hydrogen sulfide' }, formula: 'H₂S', center: 'S', outer: 'H', length: 133.6, angle: 92.1, order: 1, spare: [2, 2], negative: 'center' },
  CO2: { name: { zh: '二氧化碳', en: 'Carbon dioxide' }, formula: 'CO₂', center: 'C', outer: 'O', length: 116.2, angle: 180, order: 2, spare: [], negative: 'outer' },
  SO2: { name: { zh: '二氧化硫', en: 'Sulfur dioxide' }, formula: 'SO₂', center: 'S', outer: 'O', length: 143.2, angle: 119.5, order: 2, spare: [2], negative: 'outer' },
  NO2: { name: { zh: '二氧化氮', en: 'Nitrogen dioxide' }, formula: 'NO₂', center: 'N', outer: 'O', length: 119.3, angle: 134.1, order: 1.5, spare: [1], negative: 'outer' },
  O3: { name: { zh: '臭氧', en: 'Ozone' }, formula: 'O₃', center: 'O', outer: 'O', length: 127.8, angle: 116.8, order: 1.5, spare: [2], negative: 'outer' },
}
/** 共价半径，皮米。画的时候按比例缩小，只用来比谁大谁小。 */
export const RADII: Readonly<Record<Atom, number>> = { H: 31, C: 76, N: 71, O: 66, S: 105 }
export const ELEMENTS: Readonly<Record<Atom, Readonly<Record<Locale, string>>>> = {
  H: { zh: '氢', en: 'hydrogen' }, C: { zh: '碳', en: 'carbon' }, N: { zh: '氮', en: 'nitrogen' }, O: { zh: '氧', en: 'oxygen' }, S: { zh: '硫', en: 'sulfur' },
}

/** 两边原子各在哪个方向（度，0 朝右，90 朝下）。开口朝下摆。 */
export const placed = ({ angle }: Pick<Molecule, 'angle'>, middle = 90): readonly [number, number] => [middle + angle / 2, middle - angle / 2]
/** 两个方向之间张开多少度，0 到 180。 */
export function spread(a: number, b: number): number {
  const turn = Math.abs(((a - b) % 360) + 360) % 360
  return turn > 180 ? 360 - turn : turn
}
/** 张开的那一侧朝哪。摆成一条直线时两侧都行，挑朝下的。 */
export function middleOf(a: number, b: number): number {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- kept reference generic type assertion
  const [x, y] = [a, b].reduce(([sx, sy], one) => [sx + Math.cos((one * Math.PI) / 180), sy + Math.sin((one * Math.PI) / 180)], [0, 0]) as [number, number]
  if (Math.hypot(x, y) > 0.05) return (Math.atan2(y, x) * 180) / Math.PI
  const side = ((a + 90) % 360 + 360) % 360
  return side <= 180 ? side : side - 180
}

const trim = (value: number): string => String(Number(value.toFixed(1)))

/** 学习者摆的两个方向，和真的比。 */
export function sayMolecule({ formula }: MoleculeAction, [a = 0, b = 0]: readonly number[], locale: Locale): { readonly close: boolean; readonly text: string } {
  const { angle } = MOLECULES[formula]
  const drew = Math.round(spread(a, b))
  const zh = locale === 'zh'
  const real = trim(angle)
  if (Math.abs(drew - angle) <= 6) return { close: true, text: zh ? `你几乎摆中了：你摆的是 ${drew} 度，真的是 ${real} 度。` : `You nearly got it: yours is ${drew} degrees, and the real one is ${real}.` }
  if (angle === 180) return { close: false, text: zh ? `你摆成了弯的，夹角 ${drew} 度。其实它是一条直线。` : `You bent it to ${drew} degrees. It is really a straight line.` }
  if (drew >= 170) return { close: false, text: zh ? `你摆成了一条直线。其实它是弯的，夹角 ${real} 度。` : `You made it a straight line. It is really bent, at ${real} degrees.` }
  return { close: false, text: zh ? `你看出它是弯的了，只是${drew > angle ? '张得太开' : '夹得太紧'}：你摆的是 ${drew} 度，真的是 ${real} 度。` : `You saw that it is bent, but yours is too ${drew > angle ? 'wide' : 'narrow'}: ${drew} degrees, and the real one is ${real}.` }
}
