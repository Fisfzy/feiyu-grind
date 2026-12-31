/**
 * 论文：一份文件里有哪几节，印着哪些图、表、公式，各在哪一块。
 *
 * - 图、表、公式是程序照图注和编号找的，编号和论文上印的一样：f1 是图 1，t2 是表 2，e3 是式 (3)。导师说「剪 f1」，不用自己报位置。
 * - 两边都用，不带 zod。认的那一段在 `dissect.ts`，只在宿主端用。
 */
import type { Locale } from '../lecture/types.js'
import type { Cut } from './exam.js'

export type PartKind = 'figure' | 'table' | 'formula'
export const PART_ID = /^[fte][A-Z]?\d{1,3}(?:\.\d{1,3})?$/
export interface ArticlePart {
  id: string
  kind: PartKind
  /** 论文上印的编号：「3」「A.1」。 */
  no: string
  /** 图注、表题；公式是里面的字，读出来是散的，只用来认出是哪一条。 */
  text: string
  cuts: Cut[]
}
/** `likely`：看着像论文。只用来先替学习者归好类，他说了算。`title`：论文自己的名字，文件名常常是一串数字。 */
export interface FoundArticle { likely: boolean; title?: string | undefined; parts: ArticlePart[] }

/** 剪哪一块：论文里编了号的（`part`），或者第几张上从哪句到哪句（`page`、`from`、`to`）。`book` 只带了一篇时可以不写。 */
export interface Clipping { readonly book?: string | undefined; readonly part?: string | undefined; readonly page?: number | undefined; readonly from?: string | undefined; readonly to?: string | undefined }
export const clippingKey = ({ book, part, page, from, to }: Clipping): string => JSON.stringify([book, part, page, from, to])

/** 「图 1」「表 2」「式 (3)」。 */
export function partName({ kind, no }: Pick<ArticlePart, 'kind' | 'no'>, locale: Locale = 'zh'): string {
  if (locale === 'zh') return kind === 'figure' ? `图 ${no}` : kind === 'table' ? `表 ${no}` : `式 (${no})`
  return kind === 'figure' ? `Figure ${no}` : kind === 'table' ? `Table ${no}` : `Equation (${no})`
}
export const countParts = (parts: readonly Pick<ArticlePart, 'kind'>[]): Readonly<Record<PartKind, number>> => {
  const of = (kind: PartKind): number => parts.filter((part) => part.kind === kind).length
  return { figure: of('figure'), table: of('table'), formula: of('formula') }
}
/** 主页上露个头的那几张：图和表比公式好认，先挑它们。 */
export const showcase = (parts: readonly ArticlePart[], most: number): ArticlePart[] =>
  [...parts.filter(({ kind }) => kind === 'figure').slice(0, most - 1), ...parts.filter(({ kind }) => kind === 'table'), ...parts.filter(({ kind }) => kind === 'formula'), ...parts.filter(({ kind }) => kind === 'figure').slice(most - 1)].slice(0, most)
