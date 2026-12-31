/** 只核对明确标注的普通光学表。不给未声明的坐标系、未知单位或旧课猜符号。 */
import { imageOf } from './physics/waves.js'

const clean = (s = '') => s.normalize('NFKC').replace(/[−–]/g, '-').replace(/[\s$_{}()]/g, '')
interface Reading { value: number; rounding: number }

/** 只认数、简单分数和 π 的倍数。占位符、近似说明和未完成的格留到填好再核。 */
function number(cell?: string): Reading | undefined {
  const text = clean(cell).replace(/\\pi/g, 'π')
  if (/^[+−-]?∞$/.test(text)) return { value: Infinity, rounding: 0 }
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\*?(π|pi)|\/(\d+))?$/i.exec(text)
  if (!match) return
  const [, amount, pi, divisor] = match
  const value = Number(amount) * (pi ? Math.PI : 1) / Number(divisor ?? 1)
  if (!Number.isFinite(value)) return
  const precision = amount!.split('.')[1]?.length ?? 0
  return { value, rounding: divisor || pi ? 0 : 0.5 * 10 ** -precision }
}

function disagrees(value: Reading | undefined, expected: number) {
  if (!value || value.value === expected) return false
  if (!Number.isFinite(value.value) || !Number.isFinite(expected)) return true
  const error = Math.abs(expected - value.value)
  const noise = 16 * Number.EPSILON * Math.max(1, Math.abs(expected), Math.abs(value.value))
  return error > noise && error > Math.min(value.rounding, Math.abs(expected) * 0.05) + noise
}

function issue(formula: string, expected: number): string {
  const shown = Number.isFinite(expected) ? Number(expected.toPrecision(10)) : '∞ (no finite image)'
  return `check ${formula} = ${shown}. Keep the stated origin, signs and units`
}

function handoff([d, v1, u2, f2, v2, x, m1, total]: (Reading | undefined)[]): string | undefined {
  if (!d || !v1 || !Number.isFinite(d.value)) return
  if (disagrees(u2, v1.value === Infinity ? Infinity : d.value - v1.value)) {
    return v1.value === Infinity ? 'the second lens receives parallel rays' : issue('u2 = d − v1', d.value - v1.value)
  }
  if (!u2 || !f2 || !Number.isFinite(f2.value)) return
  if (f2.value === 0) return 'a thin lens must have a nonzero focal length'
  const parallel = !Number.isFinite(u2.value)
  const image = parallel ? { v: f2.value } : imageOf({ distance: u2.value, focal: f2.value })
  const v = image?.v ?? Infinity
  if (disagrees(v2, v)) return issue(parallel ? 'v2 = f2' : 'v2 = f2*u2/(u2−f2)', v)
  if (disagrees(x, d.value + v)) return issue('x = d + v2', d.value + v)
  if (!image && total && Number.isFinite(total.value)) return 'parallel output has no finite image magnification'
  if (image && 'm' in image && m1 && Number.isFinite(m1.value) && disagrees(total, m1.value * image.m))
    return issue('M = m1*m2', m1.value * image.m)
  return undefined
}

function area([base, diameter, opening, ratio]: (Reading | undefined)[]): string | undefined {
  if (!diameter || !Number.isFinite(diameter.value)) return
  if (diameter.value < 0 || (base && base.value <= 0)) return 'use a nonnegative diameter D and a positive reference diameter D0'
  const area = Math.PI * diameter.value ** 2 / 4
  if (disagrees(opening, area)) return issue('A = πD²/4', area)
  if (base && Number.isFinite(base.value) && disagrees(ratio, (diameter.value / base.value) ** 2))
    return issue('A/A0 = (D/D0)²', (diameter.value / base.value) ** 2)
  return undefined
}

export function opticalIssue(label: string | undefined, rows: string[][]): string | undefined {
  const title = clean(label)
  const pair = /x1=0[,;]x2=d/i.test(title)
  if (!pair && !/圆孔|circularaperture/i.test(title)) return
  const heads = rows[0]!.map(clean)
  const lengths = pair ? ['d', 'v1', 'u2', 'f2', 'v2', 'x'] : ['D0', 'D']
  // 所有物像距离都要用同一单位。面积用相应平方单位，比值和放大率无量纲。
  for (const unit of ['mm', 'cm', 'm', '']) {
    const columns = [...lengths.map(key => key + unit), ...(pair ? ['m1', 'M'] : ['A' + (unit ? unit + '2' : ''), 'A/A0'])]
    const names = heads.map(h => h.replace(/\/(?=(?:mm|cm|m)2?$)/, ''))
    const indices = columns.map(c => names.indexOf(c))
    if (indices.some((i, j) => i < 0 || names.lastIndexOf(columns[j]!) !== i)) continue
    for (let i = 1; i < rows.length; i++) {
      const values = indices.map(index => number(rows[i]![index]))
      const problem = pair ? handoff(values) : area(values)
      if (problem) return `row ${i}: ${problem}`
    }
    return
  }
  return undefined
}
