/**
 * 换你来讲（费曼学习法）：讲给没学过的人听，看哪里讲不清，回去补，再用更简单的话讲一遍。
 * 这里只整理事实：哪几个字讲对了、哪几个字没讲对、漏了什么。不打分，也不替学习者说懂没懂。
 */
import type { Circled, Heard, HeardBack, Lecture, LineMark, Retell } from './types.js'

/** 一遍最多讲这么多段，一段最多这么长。一段是指着同一处说的话。讲给没学过的人听，本来就该短。 */
export const TELL_LINES = 12
export const TELL_LENGTH = 400
/** 留着最近这几遍。 */
export const KEEP_ROUNDS = 6

/** 刚讲完、导师还没听完的那一遍。 */
export function openRetell({ retells = [] }: Lecture): Retell | undefined {
  const last = retells.at(-1)
  return last && !last.back ? last : undefined
}
export type HeardRetell = Retell & { readonly back: HeardBack }
/** 导师听完的最近一遍。`before`：只看这一遍之前的。 */
export function lastHeard({ retells = [], locale }: Lecture, before = Infinity): HeardRetell | undefined {
  const last = retells.findLast((one): one is HeardRetell => one.back !== undefined && one.no < before)
  // 旧课可能只标了一个名词，感想却说整段都对。屏幕与朗读取同一份提示，原记录不改。
  if (!last || !countHeard(last).unreviewed?.length) return last
  const say = locale === 'zh' ? '还有部分原话未核对。你可以再讲一遍。' : 'Some of your words were not reviewed. You can explain them again.'
  return { ...last, back: { ...last.back, say } }
}

/** 还没讲清的一处：讲错的、讲得含糊的（`what` 是学习者的原话），和漏掉的。 */
export interface Gap { readonly id: string; readonly heard: Exclude<Heard, 'right'> | 'missed'; readonly what: string; readonly note: string; readonly shown?: Circled | undefined }
export function gapsOf({ no, lines, back }: Retell): Gap[] {
  if (!back) return []
  return [
    ...back.marks.flatMap(({ line, quote, heard, note = '', shown }, i): Gap[] => {
      const told = lines[line - 1]
      return heard === 'right' || !told ? [] : [{ id: `r${no}-${i}`, heard, what: quote ?? told.text, note, shown: shown ?? told.circled }]
    }),
    ...back.missed.map(({ what, note, shown }, i): Gap => ({ id: `r${no}-m${i}`, heard: 'missed', what, note, shown })),
  ]
}

export interface Piece { readonly text: string; readonly mark?: LineMark | undefined }
/** 一句话按标注切开：哪几个字是对的、哪几个字没讲对。整句的标注管剩下的字。 */
export function piecesOf(text: string, marks: readonly LineMark[]): Piece[] {
  const whole = marks.find(({ quote }) => quote === undefined)
  const cuts = marks.flatMap((mark) => { const at = mark.quote === undefined ? -1 : text.indexOf(mark.quote); return at < 0 ? [] : [{ at, end: at + mark.quote!.length, mark }] }).sort((a, b) => a.at - b.at)
  const out: Piece[] = []
  let from = 0
  for (const { at, end, mark } of cuts) {
    if (at < from) continue
    if (at > from) out.push({ text: text.slice(from, at), mark: whole })
    out.push({ text: text.slice(at, end), mark })
    from = end
  }
  if (from < text.length) out.push({ text: text.slice(from), mark: whole })
  return out
}

/** 写的话里用到了哪几个难词。 */
export const hardIn = (text: string, hard: readonly string[]): string[] => hard.filter((word) => text.toLowerCase().includes(word.toLowerCase()))

/** 整行漏标、或只肯定了其中几个字。错处本来就应精确圈出，不能因此要求把其余每个字都判对。 */
export function needsReview(pieces: readonly Piece[]): boolean {
  if (pieces.some(({ mark }) => mark && mark.heard !== 'right')) return false
  return pieces.some(({ mark, text }) => !mark && /[\p{L}\p{N}\p{Sm}]/u.test(text))
}

/** left 含待核对的行。它们没有判错，不进 gaps、暂停处或错题。 */
export function countHeard(retell: Retell): { right: number; left: number; unreviewed?: number[] } {
  if (!retell.back) return { right: 0, left: 0 }
  const { marks } = retell.back
  const unreviewed = retell.lines.flatMap(({ text }, i) => {
    const mine = marks.filter(mark => mark.line === i + 1)
    return !mine.length || needsReview(piecesOf(text, mine)) ? [i + 1] : []
  })
  const right = marks.filter(mark => mark.heard === 'right' && !unreviewed.includes(mark.line)).length
  return { right, left: gapsOf(retell).length + unreviewed.length, ...(unreviewed.length ? { unreviewed } : {}) }
}
