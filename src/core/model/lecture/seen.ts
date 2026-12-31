/**
 * 这一段里，学习者眼前有没有东西看。字、式子和名词卡不算，画的、摆的、比的、资料上剪下来的都算。
 *
 * 看得出「没有」，看不出「该不该有」，所以只问导师一句，不替它决定：它觉得一句话就明白，原样再送一次就行。
 */
import type { Element } from './check.js'
import { moments } from './physics/moments.js'
import { modelOf, settings, stopTime, tuned } from './physics/registry.js'
import type { LessonCard, PhysicsAction, Segment, SegmentKind, Step } from './types.js'

export const SIGHTS: ReadonlySet<string> = new Set<Element['type']>(['diagram', 'plot', 'plane', 'table', 'bars', 'timeline', 'picture', 'molecule', 'circuit', 'schematic', 'ray', 'physics', 'scene', 'page', 'exam', 'clip', 'versus', 'brace'])
/** 两三句话的一小段，不用问。 */
const SHORT = 4
/** 学习者手上还有这么久的课没听，这时请导师重写一遍，他不会多等。 */
export const CALM_MS = 90_000

type Goal = NonNullable<LessonCard['see']>[number]
type Part = Pick<Segment, 'steps'> & Partial<Pick<Segment, 'dropped' | 'title' | 'kind'>>
interface Evidence { kind: string; id: string; content: string[]; model?: PhysicsAction }

/** 同一张图可以来回演。每次 tune 都用那时的条件求时刻，不把后一组条件倒填回去。 */
function evidence(parts: readonly Part[]): Evidence[] {
  const items: Evidence[] = []
  const live = new Map<string, Evidence>()
  for (const part of parts) {
    if (part.dropped) continue
    const current = part.kind === 'answer' ? new Map(live) : live
    for (const { do: a } of part.steps) {
      if (!a) continue
      let item: Evidence | undefined
      if (a.type === 'tune') {
        const prior = current.get(a.target)?.model
        if (prior) item = { kind: 'physics', id: a.target, content: [], model: tuned(prior, a) }
      } else if (a.type === 'fill') {
        const old = current.get(a.target)
        if (old?.kind === 'table') item = { ...old, content: [...old.content, ...a.values] }
      } else if ('id' in a && SIGHTS.has(a.type)) {
        const content = 'label' in a && a.label ? [a.label] : []
        if (a.type === 'table') content.push(...a.rows.flat(), ...a.rows.map(row => row.join('')))
        if (part.title) content.push(part.title)
        item = { kind: a.type, id: a.id, content, ...(a.type === 'physics' ? { model: a } : {}) }
      }
      if (item) { items.push(item); current.set(item.id, item) }
    }
  }
  return items
}

/** 旧卡没有事件键。网络课中“发完”“到第一个比特”“到齐”对应三个不同的实验停点。 */
function stops(goal: Goal): (string | number)[] {
  if (goal.at !== undefined) return [goal.at]
  if (goal.with !== 'roundtrip') return []
  const what = goal.what
  const keys: string[] = []
  if (/发(?:送)?完|包尾离开|最后.{0,4}(?:比特|位).{0,4}发出|last bit sent|finish(?:es|ed)? sending/i.test(what)) keys.push('sent')
  if (/包头到|首(?:位|比特)|第\s*(?:一|1)\s*(?:位|比特)|first bit/i.test(what)) keys.push('bit')
  if (/整包|全部(?:抵达|到达)|(?:收|到)齐|请求.{0,3}(?:收完|收全)|开始回复|(?:whole|entire) (?:packet|request)|reply starts/i.test(what)) keys.push('reply')
  if (/回复.{0,3}(?:收完|到齐)|收完回复|reply complete/i.test(what)) keys.push('end')
  return keys
}

function reached(a: PhysicsAction, goal: number | string): boolean {
  const spec = modelOf(a.model)
  if (!spec) return a.at === goal
  const p = settings(spec, a)
  const time = stopTime(a, p, spec)
  const target = typeof goal === 'number' ? goal : moments(a.model, p, spec.duration(p)).find(m => m.key === goal)?.t
  return target !== undefined && Number.isFinite(time) && Math.abs(time - target) <= 8 * Number.EPSILON * Math.max(time, target)
}

const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
function related(item: Evidence, what: string): boolean {
  const key = plain(what)
  return item.content.some(s => {
    const word = plain(s)
    return !!key && (word.includes(key) || (word.length >= 3 && key.includes(word)))
  })
}

/** 有明确目标先按编号和时刻核验。只有同一种工具，不能证明两件不同的事都展示过。 */
export function unshown(card: LessonCard | undefined, parts: readonly Part[], isModel: (name: string) => boolean): Goal[] {
  const goals = card?.see ?? []
  if (!goals.length) return []
  const items = evidence(parts)
  return goals.filter(goal => {
    if (!SIGHTS.has(goal.with) && !isModel(goal.with)) return false
    const same = items.filter(item => (item.kind === goal.with || item.model?.model === goal.with) && (!goal.id || goal.id === item.id))
    if (!same.length) return true
    const events = stops(goal)
    if (events.length) return !same.some(first => events.every(event => same.some(item => item.id === first.id && item.model && reached(item.model, event))))
    if (goal.id) return false
    if (goal.with === 'table' || goals.some(other => other !== goal && other.with === goal.with)) return !same.some(item => related(item, goal.what))
    return false
  })
}

export interface PartLook { readonly kind: SegmentKind; readonly steps: readonly Step[]; readonly last?: boolean | undefined; readonly onBoard: ReadonlyMap<string, Element> }

/** 有东西看就是 undefined；没有，就告诉导师板上现成的有哪几样。 */
export function unseen({ kind, steps, last = false, onBoard }: PartLook): string | undefined {
  if (kind !== 'lesson' || last || steps.length < SHORT) return undefined
  const sees = steps.some(({ do: action }) => action !== undefined && SIGHTS.has('target' in action ? onBoard.get(action.target)?.type ?? '' : action.type))
  if (sees) return undefined
  const ready = [...onBoard.values()].filter(({ type }) => SIGHTS.has(type)).map(({ id, type }) => `${id} (${type})`)
  return `the learner has only words and formulas in front of them in this whole part. Go through it as they would: where something moves, grows, is compared, or cannot be imagined yet, let them see it at that line${ready.length > 0 ? `, by going on with something from an earlier part (${ready.join(', ')}) or by drawing something new` : ''}`
}
