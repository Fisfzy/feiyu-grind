import type { Moment } from '../physics/moments.js'
import type { Params, PhysicsSpec, Study } from '../physics/types.js'

/** 线上的动作名沿用 physics 和 tune。目录只收随版本发布的确定性模型，不接收脚本或动态模块。 */
export interface LessonLab {
  /** 已通过逐项范围检查后，核对条件之间是否相容。 */
  constraints?: (p: Params) => string[]
  cue: RegExp
  spec: PhysicsSpec
  study: Study
  moments: (p: Params, end: number) => Moment[]
  hint: [string, string]
  given?: (p: Params, zh: boolean) => string
  feedback?: (p: Params, t: number, zh: boolean) => string
  /** 这组条件下从头到尾停在原地时，写给导师的原因。画面照实演，不替他改数。 */
  still?: (p: Params) => string | undefined
  art?: string[]
}
export type Collection = Record<string, LessonLab>
