/** 网上的一门课变成一份资料：每个网页是一章，按小标题分成一段一段，勾选、翻看、排课都和课本走同一条路。 */
import { createHash } from 'node:crypto'

import type { Book, BookPage, Chapter } from '../model/book/types'
import type { Row } from './page'
import type { Site } from './site'

/** 一段大约这么多字，导师一次翻 6 段刚好。 */
const FULL = 2200
/** 到了小标题，前面攒够这么多就另起一段。 */
const ENOUGH = 500
const MOST_SUBS = 40

/** 一整段几千字的，切成几行。 */
const short = (row: Row): Row[] => (row.text.length <= FULL ? [row] : Array.from({ length: Math.ceil(row.text.length / FULL) }, (_, i) => ({ text: row.text.slice(i * FULL, (i + 1) * FULL) })))
const LONGEST = 60
function namesOf(names: readonly string[]): string {
  const joined = names.join(' / ')
  return names.length < 2 || joined.length <= LONGEST ? joined : `${joined.slice(0, LONGEST).trimEnd()}…`
}
const lineAt = ({ text }: Row, i: number, of: number): BookPage['lines'][number] => ({ y: Math.round((i / of) * 1000) / 1000, h: Math.round(900 / of) / 1000, runs: [[0.05, 0.9, text]], loose: true })
const pageFrom = (rows: readonly Row[]): BookPage => ({ w: 595, h: 842, lines: rows.map((row, i) => lineAt(row, i, rows.length)) })

/** 一章一章的字排成一段一段，附上目录。网页和 Markdown 都用它。 */
export function layOut(parts: readonly { readonly title: string; readonly rows: readonly Row[] }[]): { readonly pages: BookPage[]; readonly chapters: Chapter[] } {
  const pages: BookPage[] = []
  const chapters: Chapter[] = []
  for (const part of parts) {
    const from = pages.length + 1
    const subs: { title: string; from: number }[] = []
    let rows: Row[] = []
    let size = 0
    const close = (): void => { if (rows.length > 0) pages.push(pageFrom(rows)); rows = []; size = 0 }
    for (const row of part.rows.flatMap(short)) {
      if (size > 0 && (size + row.text.length > FULL || (row.level !== undefined && size >= ENOUGH))) close()
      if (row.level !== undefined && row.level < 3 && row.text !== part.title && row.text.length <= 80) subs.push({ title: row.text, from: pages.length + 1 })
      rows.push(row)
      size += row.text.length
    }
    close()
    const to = pages.length
    if (to < from) continue
    chapters.push({ title: part.title.slice(0, 120), level: 1, from, to })
    // 几个小标题挤在同一段里，合成一条，名字都写上
    const own = subs.filter((sub, i) => sub.from <= to && subs[i - 1]?.from !== sub.from).map(({ from: at }) => ({ from: at, title: namesOf(subs.filter((sub) => sub.from === at).map(({ title: name }) => name)) }))
    if (own.length > 1 && own.length <= MOST_SUBS) for (const [i, sub] of own.entries()) chapters.push({ title: sub.title, level: 2, from: i === 0 ? from : sub.from, to: Math.max(sub.from, (own[i + 1]?.from ?? to + 1) - 1) })
  }
  return { pages, chapters }
}

export function webBook({ title, url, by, parts }: Site, now = new Date()): { readonly book: Book; readonly pages: BookPage[] } {
  const { pages, chapters } = layOut(parts)
  const id = `b${createHash('sha256').update(url).update(JSON.stringify(parts.map(({ rows }) => rows))).digest('hex').slice(0, 10)}`
  return {
    pages,
    book: {
      v: 1, id, name: title.replace(/[\p{Cc}]/gu, '').trim().slice(0, 120) || url, kind: 'web', pages: pages.length, chapters, blank: [], tall: 1.414,
      exam: { likely: false, papers: [] }, article: { likely: false, parts: [] }, source: { url, by, from: parts.length }, addedAt: now.toISOString(),
    },
  }
}
