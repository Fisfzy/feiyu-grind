/** 提前写好的示范课：每一段讲什么，要看学生上一段答了什么。 */
import type { Step } from '../../../../../../src/core/model/lecture/types.js'

/** 学生的回答：null 是跳过，字符串是选的或者自己写的。 */
export type Said = string | null
export interface Part {
  readonly title: string
  readonly steps: (said: Said, all: readonly Said[]) => Step[]
  /** 准备好的几句问话，和提前写好的回答。 */
  readonly wonder?: readonly { readonly q: string; readonly title: string; readonly steps: readonly Step[] }[]
}
export interface Lesson { readonly topic: string; readonly parts: readonly Part[] }

/** 学生写的话要放上板：去掉记号，太长就截断。 */
export const quoted = (text: string, most = 34): string => { const plain = text.replace(/[*`$#\n]/g, ' ').replace(/\s+/g, ' ').trim(); return plain.length > most ? `${plain.slice(0, most - 1)}…` : plain }
