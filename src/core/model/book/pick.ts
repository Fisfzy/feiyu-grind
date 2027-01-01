/** 勾目录：勾一章就是勾它下面的几节；勾好的章节算成要学的页。纯函数，两边都用。 */
import type { DraftBook } from './textbook.js'
import type { Book, Chapter, CourseBook, Span } from './types.js'
import { MAX_SPANS, mergeSpans, within } from './types.js'

/** 目录里的一章，带着它的几节。`at` 是它在目录里排第几。 */
export interface Branch { readonly at: number; readonly chapter: Chapter; readonly subs: readonly { readonly at: number; readonly chapter: Chapter }[] }
export function branchesOf(chapters: readonly Chapter[]): Branch[] {
  const out: { at: number; chapter: Chapter; subs: { at: number; chapter: Chapter }[] }[] = []
  chapters.forEach((chapter, at) => {
    const last = out.at(-1)
    if (chapter.level === 2 && last) last.subs.push({ at, chapter })
    else out.push({ at, chapter, subs: [] })
  })
  return out
}
/** 真正能勾的是最小的那些：有节的勾节，没有节的勾章。 */
const leavesOf = ({ at, subs }: Branch): number[] => (subs.length > 0 ? subs.map((sub) => sub.at) : [at])
export const allLeaves = (chapters: readonly Chapter[]): number[] => branchesOf(chapters).flatMap(leavesOf)

export type Ticked = 'all' | 'some' | 'none'
export function tickedOf(branch: Branch, chosen: ReadonlySet<number>): Ticked {
  const leaves = leavesOf(branch)
  const count = leaves.filter((at) => chosen.has(at)).length
  return count === 0 ? 'none' : count === leaves.length ? 'all' : 'some'
}
/** 点一下一章或一节：没勾满就勾满，勾满了就全去掉。 */
export function toggled(chapters: readonly Chapter[], chosen: readonly number[], at: number): number[] {
  const branch = branchesOf(chapters).find((one) => one.at === at)
  const leaves = branch ? leavesOf(branch) : [at]
  const now = new Set(chosen)
  const full = leaves.every((leaf) => now.has(leaf))
  for (const leaf of leaves) { if (full) now.delete(leaf); else now.add(leaf) }
  return [...now].sort((a, b) => a - b)
}
/** 勾满一整章，就从这一章的开头算起，章首那几句引言也在里面。 */
export function picksOf({ chapters }: Pick<Book, 'chapters'>, chosen: readonly number[]): Span[] {
  const now = new Set(chosen)
  return mergeSpans(branchesOf(chapters).flatMap((branch): Span[] => (tickedOf(branch, now) === 'all'
    ? [[branch.chapter.from, branch.chapter.to]]
    : branch.subs.filter(({ at }) => now.has(at)).map(({ chapter: { from, to } }): Span => [from, to]))))
}
/** 只勾了一章时，这一章叫什么。勾了几章，或者只勾了其中几节，就没有。 */
export function onlyChapter({ chapters }: Pick<Book, 'chapters'>, chosen: readonly number[]): string | undefined {
  const now = new Set(chosen)
  const some = branchesOf(chapters).filter((branch) => tickedOf(branch, now) !== 'none')
  if (some.length !== 1 || branchesOf(chapters).length < 2) return undefined
  const [branch] = some as [Branch]
  const subs = branch.subs.filter(({ at }) => now.has(at))
  return tickedOf(branch, now) === 'some' && subs.length === 1 ? subs[0]!.chapter.title : branch.chapter.title
}

/** 导师读不出勾选的页时，还原点排课时的选项，学生可以换章或在原地认字。 */
export function draftOf({ id, chapters, picks }: CourseBook): DraftBook {
  const chosen = allLeaves(chapters).filter((i) => within(picks, chapters[i]!.from, chapters[i]!.to))
  const exact = JSON.stringify(picksOf({ chapters }, chosen)) === JSON.stringify(mergeSpans(picks))
  const [first, ...more] = mergeSpans(picks)
  return { id, chosen, range: first!, ...(exact ? {} : { byPage: true, ...(more.length > 0 ? { more: more.slice(0, MAX_SPANS) } : {}) }) }
}
