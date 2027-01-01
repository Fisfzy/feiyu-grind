/**
 * 学习者自己写在白板上的：画的线、涂的重点、打的字。
 * 和讲课记录分开存。导师看不到，存成网页、把课发给别人时也不带。
 */
import { z } from 'zod'

import { JOT_COLORS, JOT_DOTS, JOT_TEXT } from './jots-limits.js'
import { SAFE_KEY } from './schema.js'
import { boardKey } from './types.js'

const Id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/)
const Far = z.number().min(-20_000).max(20_000)
/**
 * 写在哪样板书旁边（`at`，和圈一下用的是同一种编号），离它多远。窗口变宽变窄、字号换了，照它还能找回来：
 * `on` 是那样板书里最近的一个字（`u12`）、一个公式（`m2`）、流程图上的一个方框（`n@cpu`），或者书页（`page@0`）；没有就从那样板书的左上角量。
 * `side`：写在它左边、右边的空白里，横着就从那一边量。
 * `unit` 是落笔时的尺子：字多大、图多宽。现在的尺子除以它，就是要放大缩小多少。
 */
const Place = {
  id: Id, at: z.string().regex(boardKey), color: z.enum(JOT_COLORS),
  on: z.string().regex(/^(u\d{1,5}|m\d{1,3}|n@[A-Za-z][A-Za-z0-9_-]{0,31}|page@\d{1,2})$/).optional(), side: z.enum(['left', 'right']).optional(), unit: z.number().min(1).max(10_000),
}
/** x 和 y 挨着写。 */
const Line = z.array(Far).min(2).max(JOT_DOTS)
export const JotSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('pen'), ...Place, dots: Line }),
  z.object({ kind: z.literal('mark'), ...Place, dots: Line }),
  /** 荧光笔划过的是字：涂的就是那几个字，编号同圈一下的 `spots`。`words` 是涂住的话。 */
  z.object({ kind: z.literal('lit'), id: Place.id, at: Place.at, color: Place.color, spots: z.array(z.string().min(1).max(80)).min(1).max(12), words: z.string().max(400) }),
  z.object({ kind: z.literal('text'), ...Place, x: Far, y: Far, text: z.string().trim().min(1).max(JOT_TEXT) }),
])
export type Jot = z.infer<typeof JotSchema>
export type StrokeJot = Extract<Jot, { kind: 'pen' | 'mark' }>
export type LitJot = Extract<Jot, { kind: 'lit' }>
export type TextJot = Extract<Jot, { kind: 'text' }>

/** 一堂课的笔记放一条记录里。 */
export const MOST_JOTS = 3000
export const JotBookSchema = z.object({ sessionId: z.string().regex(SAFE_KEY), jots: z.array(JotSchema).max(MOST_JOTS) })
export type JotBook = z.infer<typeof JotBookSchema>

/** 界面攒一小会儿送一次：新写的、改过的放 `put`，擦掉的放 `drop`。 */
export const JotChange = z.object({ put: z.array(JotSchema).max(200), drop: z.array(Id).max(MOST_JOTS) })
export type JotChange = z.infer<typeof JotChange>
