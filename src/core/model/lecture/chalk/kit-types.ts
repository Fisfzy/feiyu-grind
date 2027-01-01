/** 素材长什么样。单独放，免得素材和素材库互相引用。 */
import type { Part } from './types'

export type Say = (cn: string, en: string) => string
export type Value = number | string | number[] | string[]
export type Values = Readonly<Record<string, never>>
/** 素材的一个条件。`opt`：不写也行，有个谁都会这么取的值。别的都得由题目给，或者说明是举例。 */
export interface Input {
  readonly value: Value
  /** 英文课上的默认值，字要跟着课的语言走。 */
  readonly en?: Value
  readonly opt?: boolean; readonly min?: number; readonly max?: number; readonly step?: number
  readonly label?: readonly [string, string]; readonly unit?: string; readonly pick?: readonly string[]; readonly most?: number
  /** 给导师看的一句：这个条件是什么。 */
  readonly is?: string
  /** 题目没提时用它，不拿举例的数去算这道题。`NONE` 就是没给：靠它算的读数不写。 */
  readonly unsaid?: Value | ((given: Given) => Value)
  /** 选了这一种就非给不可。 */
  readonly need?: (given: Given) => boolean
  /** 先让学生猜的时候，这个条件改成什么样：给了它图上就会把答案算出来的那种。 */
  readonly veil?: (value: Value) => Value
}
/** 前面已经读好的条件。 */
export type Given = Readonly<Record<string, Value>>
export const NONE = Number.NaN
export const has = (value: number): boolean => Number.isFinite(value)
export type Course = 'school math' | 'calculus' | 'probability' | 'mechanics' | 'data structures' | 'operating systems' | 'networks' | 'computer organization'
  | 'linear algebra' | 'discrete math' | 'electromagnetism' | 'optics and waves' | 'chemistry' | 'organic chemistry' | 'chemical analysis' | 'cells and genetics' | 'biochemistry' | 'physiology' | 'medicine' | 'programming and databases' | 'machine learning' | 'circuits' | 'digital logic'
  | 'thermal physics' | 'modern physics' | 'signals and control' | 'electric power' | 'engineering drawing' | 'engineering mechanics' | 'fluids, heat and materials' | 'earth and sky'
export interface Material {
  readonly name: string
  readonly title: readonly [string, string]
  readonly course: Course
  /** 讲到这些就该想起它。认课名、知识点、学生的问题和算式。 */
  readonly cue: RegExp
  /** 给导师看：它能让学生看见什么。 */
  readonly shows: string
  readonly inputs: Readonly<Record<string, Input>>
  readonly parts: (v: never, z: Say) => Part[]
  /** 一共几步（从 0 数到它）。 */
  readonly end?: number | ((v: never) => number)
  readonly check?: (v: never, z: Say) => string | undefined
  readonly note?: (v: never, z: Say) => string | undefined
}
/** 写素材时条件带类型，收进库里再统一。 */
export interface Draft<V> extends Omit<Material, 'parts' | 'end' | 'check' | 'note'> {
  readonly parts: (v: V, z: Say) => Part[]
  readonly end?: number | ((v: V) => number)
  readonly check?: (v: V, z: Say) => string | undefined
  readonly note?: (v: V, z: Say) => string | undefined
}
export const material = <V>(draft: Draft<V>): Material => draft
