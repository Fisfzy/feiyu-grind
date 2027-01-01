/**
 * 一节课讲了几遍。请导师重讲时，旧的不删：都在同一个编号下，段号接着往下编，每一遍管自己的一截。
 * 所以段、停下来的地方、自己讲过的几遍，编号都不会撞。
 */
import { progressOf, summarizeLecture } from './guide.js'
import type { Cursor, Lecture, LectureView, Segment, Telling } from './types.js'
import { answersHand, heardEnd, stepKey } from './types.js'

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

/** 眼前的位置仍供举手和板书用。只有它落后或切到回答时，才另存正课的位置。 */
export function keepAhead({ lecture, segments }: LectureView, part: Segment, cursor: Cursor): Cursor | undefined {
  const at = lecture.furthest ?? lecture.cursor
  if (!at || lecture.finishedAt) return
  const old = segments.find(s => s.id === at.segmentId && s.kind === 'lesson' && !s.dropped)
  if (!old) return
  if (part.kind === 'answer' || old.seq > part.seq) return at
  if (old.id === part.id && (at.step > cursor.step || (at.step === cursor.step && !at.playing && cursor.playing))) return at
  return undefined
}

/** 回头重听时，重排和续讲也要保留听了一半的那一段。 */
export function keepThrough({ lecture, segments }: LectureView): number {
  const part = segments.find(s => s.id === lecture.furthest?.segmentId && !s.dropped)
  return Math.max(lecture.heardTo ?? 0, part?.seq ?? 0)
}

/** 只在重新打开时把板书和举手的位置一起移回最远处，不计作新听的一步。回答先听完。 */
export function resumeLesson({ lecture, segments }: LectureView): Lecture {
  const { cursor, furthest } = lecture
  if (!furthest) return lecture
  const part = segments.find(s => s.id === cursor?.segmentId)
  if (part?.kind === 'answer') {
    // 普通点评听完才回到最远处；插话还有自己的断点。
    if (!heardEnd(part, cursor) || part.more || answersHand(part)) return lecture
    if (segments.some(s => s.more && part.replyTo?.includes(s.id))) return lecture
    if (part.anchor === stepKey(furthest.segmentId, furthest.step)) return lecture
  }
  const valid = segments.some(s => s.id === furthest.segmentId && s.kind === 'lesson' && !s.dropped && s.steps[furthest.step])
  return { ...lecture, cursor: valid ? furthest : cursor, furthest: undefined }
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
  const reached = Math.max(current.seq, keepThrough(view))
  const heard = lessons.filter(({ seq }) => seq <= reached)
  return { upto: heard.at(-1) ?? current, part: heard.length, ahead: lessons.filter(({ seq }) => seq > reached) }
}
