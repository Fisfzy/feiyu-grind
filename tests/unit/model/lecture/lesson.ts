/** 示范课：和导师用工具写出来的内容格式完全一样，测试里也用它走一遍检查。内容和假模型共用一份。 */
import type { LessonCard, LessonSheet, Step } from '../../../../src/core/model/lecture/types.js'
// @ts-expect-error 脚本文件没有类型，形状由下面的 Part 说明，内容由测试里的工具检查把关
import * as script from './lecture-script.mjs'

export interface Part { readonly kind: 'lesson' | 'answer'; readonly title: string; readonly steps: Step[]; readonly last?: boolean; readonly card?: LessonCard; readonly wonder?: string[]; readonly notes?: LessonSheet }

export const LESSON = script.LESSON as readonly Part[]
export const ANSWER = script.ANSWER as Part
/** 一节课的第一段要带着这两样，最后一段要带笔记。查别的事的测试不用每次都写。 */
export const PREPARED = { card: LESSON[0]!.card!, wonder: LESSON[0]!.wonder! }
export const prepared = (args: unknown): unknown => (typeof args === 'object' && args !== null && (args as Part).kind === 'lesson' ? { ...PREPARED, ...((args as Part).last ? { notes: LESSON[1]!.notes! } : {}), ...args } : args)
