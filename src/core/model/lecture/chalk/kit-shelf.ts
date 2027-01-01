/**
 * 素材库：每一样都是「填上这道题的条件就能用」的半成品，按课程排。
 * 素材只写有哪几件零件、位置怎么由条件算；算和画都在 `kit-build.ts`、`kit-place.ts`，所以素材之间、素材和导师自己加的零件之间都能拼。
 */
import { ANALOG } from './kit-analog'
import { ASSAY } from './kit-assay'
import { ATOMS } from './kit-atoms'
import { BASICS } from './kit-basics'
import { BODY } from './kit-body'
import { CALCULUS } from './kit-calculus'
import { CELL } from './kit-cell'
import { CHANCE } from './kit-chance'
import { CODE } from './kit-code'
import { CONTROL } from './kit-control'
import { CURVES } from './kit-curves'
import { DIGITAL } from './kit-digital'
import { DISCRETE } from './kit-discrete'
import { DOSE } from './kit-dose'
import { DRAFT } from './kit-draft'
import { EARTH } from './kit-earth'
import { FIELD } from './kit-field'
import { FLOW } from './kit-flow'
import { FORCE } from './kit-force'
import { GATES } from './kit-gates'
import { GENES } from './kit-genes'
import { HEAT } from './kit-heat'
import { LEARN } from './kit-learn'
import { LIGHT } from './kit-light'
import { LINEAR } from './kit-linear'
import { MACHINE } from './kit-machine'
import { MATH } from './kit-math'
import { METAL } from './kit-metal'
import { MOVES } from './kit-moves'
import { NET } from './kit-net'
import { ORGANIC } from './kit-organic'
import { POWER } from './kit-power'
import { QUANTUM } from './kit-quantum'
import { REACT } from './kit-react'
import { RUNS } from './kit-runs'
import { SCRIPT } from './kit-script'
import { SIGNAL } from './kit-signal'
import { SKY } from './kit-sky'
import { STRUCT } from './kit-struct'
import { SYSTEM } from './kit-system'
import { TREES } from './kit-trees'
import type { Course, Material } from './kit-types'
import { WIRES } from './kit-wires'

let all: readonly Material[] | undefined
export const materials = (): readonly Material[] => (all ??= [...BASICS, ...MATH, ...CURVES, ...CALCULUS, ...CHANCE, ...FORCE, ...CODE, ...SYSTEM, ...NET, ...MOVES, ...MACHINE, ...TREES, ...RUNS, ...WIRES,
  ...LINEAR, ...DISCRETE, ...FIELD, ...LIGHT, ...ATOMS, ...REACT, ...ORGANIC, ...ASSAY, ...GENES, ...CELL, ...BODY, ...DOSE, ...SCRIPT, ...LEARN, ...ANALOG, ...DIGITAL, ...HEAT, ...QUANTUM, ...SIGNAL, ...CONTROL, ...POWER, ...DRAFT, ...STRUCT, ...FLOW, ...METAL, ...SKY, ...EARTH, ...GATES])
export const materialOf = (name: string): Material | undefined => materials().find((one) => one.name === name)

/** 一段话里说到了哪几样素材，按先后。 */
export function materialsIn(texts: readonly (string | undefined)[], most = 4): Material[] {
  const out: Material[] = []
  for (const text of texts) {
    if (!text) continue
    const found = materials().flatMap((one) => { const at = text.search(one.cue); return at < 0 ? [] : [{ one, at }] }).sort((a, b) => a.at - b.at)
    for (const { one } of found) if (!out.includes(one)) out.push(one)
    if (out.length >= most) break
  }
  return out.slice(0, most)
}

/** 每一步图上多出什么，照零件自己算出来：停在哪一步不会把结果先说出去，导师填的时候就看得见。 */
function stages({ parts, inputs, end }: Material): string {
  if (typeof end !== 'number' || end < 1) return ''
  const made = parts(Object.fromEntries(Object.entries(inputs).map(([key, { value }]) => [key, value])) as never, (_, en) => en)
  const at = (step: number): string => made.filter(({ show, kind }) => show === step && kind !== 'let').map(({ id, kind, text }) => (kind === 'read' ? 'the value of ' + String(text ?? id) : id)).slice(0, 6).join(', ')
  const steps = Array.from({ length: end }, (_, i) => [i + 1, at(i + 1)] as const).filter(([, what]) => what)
  return '. Steps 0 to ' + String(end) + (steps.length ? ' (' + steps.map(([step, what]) => String(step) + ' adds ' + what).join('; ') + ')' : '')
}

/** 一样素材怎么填，一行说完。 */
export function materialLine(material: Material): string {
  const { name, shows, inputs, end } = material
  const fields = Object.entries(inputs).map(([key, { value, opt, pick, is, unit }]) => {
    const sample = pick ? pick.join('|') : Array.isArray(value) ? '[' + value.slice(0, 3).join(',') + ',…]' : typeof value === 'number' ? 'number' : 'text'
    return key + (opt ? '?' : '') + ':' + sample + (is || unit ? ' (' + [is, unit].filter(Boolean).join(', ') + ')' : '')
  })
  return '- ' + name + ': ' + shows + '. ' + fields.join(', ') + (typeof end === 'number' ? stages(material) : end ? '. Goes step by step' : '')
}

/** 按课程排的目录，只写名字，常驻在讲课规则里。 */
export function shelfIndex(): string {
  const byCourse = new Map<Course, string[]>()
  for (const { course, name } of materials()) byCourse.set(course, [...(byCourse.get(course) ?? []), name])
  return [...byCourse].map(([course, names]) => course + ': ' + names.join(', ')).join('\n')
}
