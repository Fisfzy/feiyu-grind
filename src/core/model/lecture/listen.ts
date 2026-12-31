/** 导师听学习者讲完一遍以后交回来的标注：每一句都标到了没有、抄的字对不对得上、指的地方是不是真在板上。 */
import { z } from 'zod'

import type { Unit } from './ink.js'
import { findSnippet, parseInk, plainMath, unitsOf } from './ink.js'
import { TELL_LINES } from './retell.js'
import type { Action, Circled, HeardBack, LectureView, LeftOut, LineMark, Retell } from './types.js'
import { stepKey } from './types.js'

const Show = z.strictObject({ target: z.string().trim().min(1).max(40), snippet: z.string().trim().min(1).max(120).optional(), x: z.number().optional() })
type Show = z.infer<typeof Show>
export const ListenArgsSchema = z.strictObject({
  marks: z.array(z.strictObject({
    line: z.number().int().min(1).max(TELL_LINES), quote: z.string().trim().min(1).max(200).optional(), heard: z.enum(['right', 'wrong', 'unclear']),
    note: z.string().trim().min(1).max(160).optional(), show: Show.optional(),
  })).min(1).max(TELL_LINES * 3),
  missed: z.array(z.strictObject({ what: z.string().trim().min(1).max(60), note: z.string().trim().min(1).max(160), show: Show.optional() })).max(2).optional(),
  hard: z.array(z.string().trim().min(1).max(40)).max(3).optional(),
  why: z.string().trim().min(1).max(120).optional(),
  say: z.string().trim().min(1).max(240),
})
export type ListenArgs = z.infer<typeof ListenArgsSchema>

const flat = (units: readonly Unit[]): string => units.map((unit) => (unit.kind === 'char' ? unit.ch : plainMath(unit.tex))).join('').replace(/\s+/g, ' ').trim()
const short = (text: string): string => (text.length > 40 ? `${text.slice(0, 39)}…` : text)
/** 整样东西。字按字圈，图圈整块地方。 */
const WHOLE = 'r0,0,1,1'
const ALL_WORDS = 'u0-9999'
const same = (label: string, snippet: string): boolean => plainMath(label).toLowerCase().includes(plainMath(snippet).toLowerCase())

/** 图里写着这几个字的那一块，编号和画图时写在它身上的一样（`client/lecture/circle/read.ts`）。 */
function labelled(action: Action, snippet: string): string | undefined {
  const at = <T>(list: readonly T[], has: (one: T) => boolean): number | undefined => { const i = list.findIndex(has); return i < 0 ? undefined : i }
  if (action.type === 'diagram') { const node = action.nodes.find(({ label }) => same(label, snippet)); return node && `sn${node.id}` }
  if (action.type === 'bars') { const i = at(action.items, ({ label }) => same(label, snippet)); return i === undefined ? undefined : `sb${i}` }
  if (action.type === 'timeline') { const i = at(action.events, ({ when, what }) => same(when, snippet) || same(what, snippet)); return i === undefined ? undefined : `sv${i}` }
  if (action.type === 'brace') { const i = at(action.items, ({ label, note = '' }) => same(label, snippet) || same(note, snippet)); return i === undefined ? undefined : `sv${i}` }
  if (action.type !== 'table') return undefined
  const head = (action.style ?? 'table') === 'table' ? 1 : 0
  for (const [r, row] of action.rows.entries()) {
    const c = at(row, (text) => same(text, snippet))
    if (c !== undefined) return r < head ? `sh${c}` : `sd${r - head}-${c}`
  }
  return undefined
}

/** 导师说的那一处在板上的哪里。说得不对就给一句怎么改。 */
export function placeOf({ lecture, segments }: LectureView, { target, snippet, x }: Show): Circled | string {
  for (const { id, steps, dropped } of segments) {
    if (dropped) continue
    for (const [i, { do: action }] of steps.entries()) {
      if (!action || !('id' in action) || action.id !== target) continue
      const at = stepKey(id, i)
      const zh = lecture.locale === 'zh'
      const quote = (text: string): string => (zh ? `「${short(text)}」` : `“${short(text)}”`)
      if (action.type === 'write') {
        const units = unitsOf(parseInk(action.text))
        if (snippet === undefined) return { at, spots: [ALL_WORDS], words: quote(flat(units)) }
        const found = findSnippet(units, snippet)
        return found ? { at, spots: [`u${found.from}-${found.to}`], words: quote(snippet) } : `snippet "${snippet}" is not in "${target}"; copy it exactly from: ${JSON.stringify(action.text)}`
      }
      const name = 'label' in action && action.label ? plainMath(action.label) : ''
      if (action.type === 'plot' && x !== undefined) {
        const { xMin, xMax } = action
        if (x < xMin || x > xMax) return `x ${x} is outside "${target}", which goes from ${xMin} to ${xMax}`
        const half = (xMax - xMin) * 0.045
        const [a, b] = [Math.max(xMin, x - half), Math.min(xMax, x + half)]
        return { at, spots: [`x0:${a.toFixed(3)}:${b.toFixed(3)}`], words: zh ? `曲线上，横轴 ${x} 附近` : `the curve near x = ${x}` }
      }
      const part = snippet === undefined ? undefined : labelled(action, snippet)
      return part ? { at, spots: [part], words: quote(snippet!) } : { at, spots: [WHOLE], words: name ? quote(name) : zh ? '这张图' : 'this picture' }
    }
  }
  return `"${target}" is not on the board`
}

/** 模型抄原话时常会少个标点、多个空格。找得到就用学习者原来的那几个字。 */
export function quoteIn(text: string, quote: string): string | undefined {
  const tidy = quote.replace(/^[\s"'“”‘’「」『』]+|[\s"'“”‘’「」『』。．.，,；;！!？?]+$/g, '')
  return [quote, tidy].find((one) => one !== '' && text.includes(one))
}

/**
 * 对一遍，写成要存的样子。`problems` 里是每一处怎么改；`keep` 是第三次了，尽量收下，丢掉对不上的。
 */
export function heardBack({ marks, missed = [], hard = [], why, say }: ListenArgs, view: LectureView, { lines }: Pick<Retell, 'lines'>): { readonly back: HeardBack; readonly problems: string[] } {
  const problems: string[] = []
  const place = (show: Show | undefined, where: string): Circled | undefined => {
    const found = show && placeOf(view, show)
    if (typeof found !== 'string') return found
    problems.push(`${where}: ${found}`)
    return undefined
  }
  const taken = new Map<number, [number, number][]>()
  const kept = marks.flatMap(({ line, quote, heard, note, show }, i): LineMark[] => {
    const where = `mark ${i + 1}`
    const told = lines[line - 1]
    if (!told) { problems.push(`${where}: there is no line ${line}; the learner said ${lines.length}`); return [] }
    const own = quote === undefined ? told.text : quoteIn(told.text, quote)
    if (own === undefined) { problems.push(`${where}: "${quote}" is not in line ${line}; copy it exactly from: ${JSON.stringify(told.text)}`); return [] }
    const [from, to] = [told.text.indexOf(own), told.text.indexOf(own) + own.length]
    const ranges = taken.get(line) ?? []
    if (ranges.some(([a, b]) => from < b && to > a)) { problems.push(`${where}: these words of line ${line} already have a mark; mark every word at most once`); return [] }
    taken.set(line, [...ranges, [from, to]])
    const shown = place(show, where)
    if (heard === 'right') return [{ line, heard, ...(own === told.text ? {} : { quote: own }), ...(note ? { note } : {}) }]
    if (!note) problems.push(`${where}: a "${heard}" mark needs a note that says what is really the case`)
    if (!show && !told.circled) problems.push(`${where}: say where on the board to look, with "show"`)
    return [{ line, heard, ...(own === told.text ? {} : { quote: own }), ...(note ? { note } : {}), ...(shown ? { shown } : {}) }]
  })
  lines.forEach((_, i) => { if (!taken.has(i + 1)) problems.push(`line ${i + 1} has no mark; every line needs one`) })
  const left = missed.map(({ what, note, show }, i): LeftOut => {
    const shown = place(show, `missed ${i + 1}`)
    if (!show) problems.push(`missed ${i + 1}: say where on the board to look, with "show"`)
    return { what, note, ...(shown ? { shown } : {}) }
  })
  const words = [...new Set(hard)].filter((word) => {
    const used = lines.some(({ text }) => text.toLowerCase().includes(word.toLowerCase()))
    if (!used) problems.push(`"${word}" in "hard" is not in the learner's own lines`)
    return used
  })
  return { back: { marks: kept, missed: left, hard: words, ...(why ? { why } : {}), say }, problems }
}
