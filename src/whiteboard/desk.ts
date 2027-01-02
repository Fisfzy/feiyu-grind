/**
 * 换学习者来讲时，摆在他面前的几样东西：这节课的几张图，和几个数据。对着它们讲，不用背。
 *
 * - 图照板上的先后摆，最多四张。多了就挑导师讲得最细的：后来在它身上动得最多的那几张。
 * - 数据是从板书里原样剪下来的一小截，比如「茶 90 度」。总结和要点不摆，那是要学习者自己讲出来的。
 * - 指着数据说的，和指着板书上那几个字说的，记法一样，收起来以后圈还在板书上。
 */
import type { Unit } from '@/core/model/lecture/ink'
import { parseInk, plainMath } from '@/core/model/lecture/ink'

import type { Group, Item } from './fold'
import { idOf } from './fold'

export const MOST_PICTURES = 4
export const MOST_FACTS = 6
const PICTURES: ReadonlySet<string> = new Set<Item['kind']>(['diagram', 'plot', 'plane', 'table', 'bars', 'timeline', 'picture', 'molecule', 'circuit', 'schematic', 'ray', 'physics', 'scene', 'chalk'])

/** 一个数据：`from`、`to` 是它在那张便签里的第几个字到第几个字。 */
export interface Fact { readonly beat: number; readonly at: string; readonly from: number; readonly to: number; readonly units: readonly Unit[] }
export interface Desk { readonly pictures: readonly Item[]; readonly facts: readonly Fact[] }

/** 导师在它身上花了多少步：画它算一步，后来每动一下再算一步。 */
function effort(item: Item): number {
  const more = Object.entries(item).filter(([key]) => ['sends', 'sets', 'points', 'curves', 'areas', 'moves', 'changes', 'grows'].includes(key)).reduce((sum, [, list]) => sum + (list as readonly unknown[]).length, 0)
  return 1 + more
}

const plain = (units: readonly Unit[]): string => units.map((unit) => (unit.kind === 'char' ? unit.ch : plainMath(unit.tex))).join('')
const STOP = /[，。；！？,;!?\n]/
const SPACE = /^[\s·•\-—:：、]$/
const DIGIT = /\d/
/** 有数、说得出是什么的数、又够短的，才算一个数据。「第 3 步」「2)」是编号，「所以……」是结论，都不算。 */
const CONCLUSION = /^(所以|因此|于是|也就是|可见|so\b|therefore|thus|hence)/i
function isFact(text: string): boolean {
  const own = text.trim()
  return own.length >= 3 && own.length <= 22 && DIGIT.test(own) && !CONCLUSION.test(own) && !/第\s*\d|step\s*\d|^\d+[).、]/i.test(own) && own.replace(/[\d\s.,%=+\-*/×÷≈<>()（）]/g, '').length >= 1
}

function factsIn(item: Extract<Item, { kind: 'write' }>): Fact[] {
  const out: Fact[] = []
  let index = 0
  for (const block of parseInk(item.action.text)) {
    const first = index
    index += block.units.length
    if (block.kind === 'heading' || block.kind === 'code' || block.kind === 'math') continue
    let from = 0
    const close = (to: number): void => {
      let [a, b] = [from, to - 1]
      const blank = (i: number): boolean => { const unit = block.units[i]; return unit?.kind === 'char' && SPACE.test(unit.ch) }
      while (a <= b && blank(a)) a += 1
      while (b >= a && blank(b)) b -= 1
      const units = block.units.slice(a, b + 1)
      if (isFact(plain(units))) out.push({ beat: item.beat, at: item.at, from: first + a, to: first + b, units })
      from = to + 1
    }
    block.units.forEach((unit, i) => {
      if (unit.kind !== 'char' || !STOP.test(unit.ch)) return
      // 1,000 里的逗号不断开
      const near = (at: number): boolean => { const one = block.units[at]; return one?.kind === 'char' && DIGIT.test(one.ch) }
      if (unit.ch === ',' && near(i - 1) && near(i + 1)) return
      close(i)
    })
    close(block.units.length)
  }
  return out
}

/** 同一张图每讲到一段就接着往下画一份，这里只留画得最全的那份，按它第一次出现的地方摆、认。 */
function once(items: readonly Item[]): Item[] {
  const full = new Map<string, Item>()
  for (const item of items) { const id = idOf(item); const had = id === undefined ? undefined : full.get(id); if (id !== undefined && (!had || effort(item) >= effort(had))) full.set(id, item) }
  const seen = new Set<string>()
  return items.flatMap((item) => {
    const id = idOf(item)
    if (id === undefined) return [item]
    if (seen.has(id)) return []
    seen.add(id)
    return [{ ...full.get(id)!, beat: item.beat, at: item.at }]
  })
}

/** `keep`：板上这几处（`at`）的东西一定要摆上，比如上一遍没讲清的那张图。没什么可摆的就是空的，照旧用整块白板。 */
export function deskOf(groups: readonly Group[], keep: (at: string) => boolean = () => false): Desk | null {
  const every = groups.flatMap(({ items: list }) => list).filter(({ crossed }) => crossed === undefined)
  const kept = new Set(every.flatMap((item) => (keep(item.at) ? idOf(item) ?? [] : [])))
  const items = once(every)
  const all = items.filter(({ kind }) => PICTURES.has(kind))
  const rank = (item: Item): number => (kept.has(idOf(item) ?? '') ? 1000 : 0) + effort(item)
  const chosen = new Set([...all].sort((a, b) => rank(b) - rank(a) || a.beat - b.beat).slice(0, MOST_PICTURES))
  const seen = new Set<string>()
  const facts = items.flatMap((item) => (item.kind === 'write' && item.action.style !== 'key' ? factsIn(item) : [])).filter(({ units }) => {
    const text = plain(units).replace(/\s+/g, '')
    if (seen.has(text)) return false
    seen.add(text)
    return true
  }).slice(0, MOST_FACTS)
  return chosen.size > 0 || facts.length >= 2 ? { pictures: all.filter((item) => chosen.has(item)), facts } : null
}
