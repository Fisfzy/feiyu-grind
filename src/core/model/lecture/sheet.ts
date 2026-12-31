/**
 * 课后笔记：这一节的术语（中文、英文、定义、公式）、学会了什么、哪里容易错。
 *
 * - 先用导师随最后一段交来的那一份；没交的，从板上的术语卡和备课卡里凑，凑不出就没有。
 * - 只收说出口过的词。不带 zod，白板、小抄和存成文件的课都用这一份。
 */
import { cardOf, mentions, unsaid } from './talk.js'
import type { LessonSheet, Segment } from './types.js'

type Word = LessonSheet['words'][number]
const bare = (text: string): string => text.replace(/[（(].*$/, '').replace(/\s+/g, '').toLowerCase()
/** 「折扣因子」和「折扣因子（discount factor）」是同一个词；前面叫「词元 token」、后来改叫「token」的，也是同一个。 */
const same = (a: Pick<Word, 'word' | 'en'>, b: Pick<Word, 'word' | 'en'>): boolean => bare(a.word) === bare(b.word) || (a.en !== undefined && bare(a.en) === bare(b.word)) || (b.en !== undefined && bare(b.en) === bare(a.word))

/** `segments`：听到过的那几段。`points`：排课时说好要学的几点，导师没写学会了什么就用它。 */
export function sheetOf(segments: readonly Segment[], points: readonly string[] = []): LessonSheet | undefined {
  const alive = segments.filter(({ dropped }) => !dropped)
  const steps = alive.flatMap((segment) => segment.steps)
  const crossed = new Set(steps.flatMap(({ do: action }) => (action?.type === 'cross' ? [action.target] : [])))
  const sent = alive.findLast(({ sheet }) => sheet)?.sheet
  const card = cardOf(segments)
  const missing = card ? unsaid(card, alive) : []
  const words: Word[] = []
  const add = ({ word, en, def, tex }: Word): void => {
    const at = words.findIndex((one) => same(one, { word, en }))
    const was = words[at]
    const [name, formula] = [was?.en ?? en, was?.tex ?? tex]
    const next = { ...(was ?? { word, def }), ...(name ? { en: name } : {}), ...(formula ? { tex: formula } : {}) }
    if (was) words[at] = next
    else words.push(next)
  }
  sent?.words.forEach(add)
  for (const { do: action } of steps) if (action?.type === 'term' && !crossed.has(action.id)) add(action)
  // 备课卡上的词，导师的笔记里漏了的才补：一句大白话，总比没有好
  for (const { word, en, plain, def } of card?.words ?? []) if (!missing.includes(word)) add({ word, def: def ?? plain, ...(en ? { en } : {}) })
  const learned = sent?.learned ?? [...points]
  if (words.length === 0 && learned.length === 0) return undefined
  return { words, learned, ...(sent?.careful?.length ? { careful: sent.careful } : {}) }
}

/** 名字里已经带着英文的，不再说一遍。 */
export const englishOf = ({ word, en }: Pick<Word, 'word' | 'en'>): string | undefined => (en && !mentions(word, en) ? en : undefined)

/** 笔记写成 Markdown：术语一张表，再是学会了什么和容易错的。 */
export function sheetMarkdown({ words, learned, careful = [] }: LessonSheet, copy: { readonly word: string; readonly def: string; readonly learned: string; readonly careful: string }): string[] {
  const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')
  const list = (title: string, lines: readonly string[]): string[] => (lines.length > 0 ? [`**${title}**`, lines.map((line) => `- ${line}`).join('\n')] : [])
  const rows = words.map((one) => { const en = englishOf(one); return [`**${one.word}**${en ? `（${en}）` : ''}`, `${one.def}${one.tex ? ` $${one.tex}$` : ''}`] })
  const table = [[copy.word, copy.def], ['---', '---'], ...rows].map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n')
  return [...(rows.length > 0 ? [table] : []), ...list(copy.learned, learned), ...list(copy.careful, careful)]
}
