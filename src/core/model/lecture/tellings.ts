/**
 * 一节课讲了几遍。请导师重讲时，旧的不删：都在同一个编号下，段号接着往下编，每一遍管自己的一截。
 * 所以段、停下来的地方、自己讲过的几遍，编号都不会撞。
 */
import { progressOf, summarizeLecture } from './guide.js'
import type { Lecture, LectureView, Segment, Telling } from './types.js'

/** `segments` 是这个编号下的所有段。旧的在前，最后一个是现在这一遍。 */
export function tellingsOf({ lecture, segments }: LectureView): LectureView[] {
  const { v, sessionId, topic, background, locale, past = [], from = 1 } = lecture
  const cut = (first: number, last: number): LectureView['segments'] => segments.filter(({ seq }) => seq >= first && seq <= last)
  return [
    ...past.map(({ from: first, to, ...own }): LectureView => ({ lecture: { v, sessionId, topic, background, locale, ...own }, segments: cut(first, to) })),
    { lecture, segments: cut(from, Infinity) },
  ]
}

/** 进度、知识点和笔记照哪一遍算：听完了的最近一遍。都没听完，就是现在这一遍。重讲讲到一半时，上过的课不退回没上过。 */
export const bestOf = (tellings: readonly LectureView[]): LectureView | undefined => tellings.findLast((view) => summarizeLecture(view).finished) ?? tellings.at(-1)

/** 从头重讲：听过的这一遍收进 `past`；一步都没听过的不用留。`last` 是已经用到的最后一个段号。 */
export function startedAgain(lecture: Lecture, last: number, rules: number, want: string | undefined): Lecture {
  const { v, sessionId, topic, background, locale, rate, past = [], from = 1, cursor, finishedAt, heardTo, retells, createdAt } = lecture
  const heard: Telling | undefined = cursor && { from, to: last, cursor, finishedAt, heardTo, retells, createdAt, rules: lecture.rules, want: lecture.want }
  return { v, sessionId, topic, background, locale, rate, handCount: lecture.handCount, past: heard ? [...past, heard] : past, from: last + 1, rules, want, createdAt: new Date().toISOString() }
}

export interface Halfway {
  /** 听到过的最后一段，和它是第几段。 */
  readonly upto: Segment
  readonly part: number
  /** 备好了、还没听过的。 */
  readonly ahead: readonly Segment[]
}
/** 这一遍上到一半，停在哪。翻回去重听的，按听到过的最远处算。还没开始听、已经听完的都没有。 */
export function halfwayOf(view: LectureView): Halfway | undefined {
  const { current } = progressOf(view)
  if (!current || summarizeLecture(view).finished) return undefined
  const lessons = view.segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped).sort((a, b) => a.seq - b.seq)
  const reached = Math.max(current.seq, view.lecture.heardTo ?? 0)
  const heard = lessons.filter(({ seq }) => seq <= reached)
  return { upto: heard.at(-1) ?? current, part: heard.length, ahead: lessons.filter(({ seq }) => seq > reached) }
}
