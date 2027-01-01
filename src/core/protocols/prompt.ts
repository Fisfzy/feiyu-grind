/**
 * Pure protocol assembly extracted from host prompt modules without DSH SystemPrompt/Agent runtime.
 * Hosts inject the returned strings via systemPrompt.append, AGENTS.md, or first-prompt context.
 */
import { WORK_PROTOCOL } from '../course/work-protocol.js'
import type { Left } from '../model/course/carry.js'
import { leftBy } from '../model/course/carry.js'
import type { Settled } from '../model/course/guide.js'
import { courseSummary } from '../model/course/guide.js'
import type { Course, CourseView, LessonView } from '../model/course/types.js'
import { isAgain, lessonKey } from '../model/course/types.js'
import { wantsWork } from '../model/course/work.js'
import type { GoalView } from '../model/derive.js'
import { formatContextSummary } from '../model/derive.js'
import { progressOf, waitingHint } from '../model/lecture/guide.js'
import { handFrame } from '../model/lecture/hand-frame.js'
import type { LectureView } from '../model/lecture/types.js'
import { BOOK_PROTOCOL, EXAM_PROTOCOL, PAPER_PROTOCOL, TEXT_PROTOCOL, WEB_PROTOCOL } from './book.js'
import { COURSE_LESSON_PROTOCOL, COURSE_PROTOCOL } from './course.js'
import { demosFor } from './demos.js'
import { LECTURE_PROTOCOL } from './lecture.js'
import { REVIEW_PROTOCOL } from './review.js'
import { TUTOR_PROTOCOL } from './tutor.js'
import { voiceFor } from './voice.js'

/** 每一段都写好了，学习者也没在等：没有欠着的回应，没举着手。 */
export function readyFor(lecture: LectureView): boolean {
  const { complete, owed } = progressOf(lecture)
  return complete && !owed && waitingHint(lecture) === undefined
}

type ProtocolCourse = Pick<Course, 'kind' | 'books' | 'exam' | 'locale' | 'works'> & Partial<Course>

function activeProtocols(course: ProtocolCourse): string[] {
  const { books = [], exam, kind: goal } = course
  return [
    ...(goal === 'review' ? [REVIEW_PROTOCOL] : []),
    ...(exam ? [EXAM_PROTOCOL] : []),
    ...(goal === 'paper' || books.some(({ article }) => article) ? [PAPER_PROTOCOL] : []),
    ...(wantsWork(course) || (course.works?.length ?? 0) > 0 ? [WORK_PROTOCOL] : []),
    ...(books.some(({ article, kind }) => !article && kind !== 'web') ? [BOOK_PROTOCOL] : []),
    ...(books.some(({ kind }) => kind === 'web') ? [WEB_PROTOCOL] : []),
    ...(books.some(({ kind }) => kind === 'text') ? [TEXT_PROTOCOL] : []),
  ]
}

export function courseProtocolText(course: ProtocolCourse | undefined): string {
  if (!course) return ''
  return [COURSE_PROTOCOL, COURSE_LESSON_PROTOCOL, ...activeProtocols(course), lectureProtocolText(course.locale)].join('\n\n')
}

const BOARD_REMINDER = `## Whiteboard
Follow [Course State] and the current lesson instructions. Call whiteboard_teach for one part at a time, with lesson and covers. Finish with last and notes. Use whiteboard_listen only for an open retell and whiteboard_pictures only when available. Wait for learner responses before continuing or calling course_quiz. In chat, explain an answered question directly when asked. Keep unanswered quiz answers hidden.`

/** Keep whole sections together. Mixed material that exceeds the workspace budget travels with the lesson. */
function splitProtocols(course: ProtocolCourse): { workspace: string; deferred: string[] } {
  const encoder = new TextEncoder()
  const sections = [COURSE_PROTOCOL]
  const deferred: string[] = []
  let size = encoder.encode(COURSE_PROTOCOL + '\n\n' + BOARD_REMINDER).length
  for (const section of activeProtocols(course)) {
    const bytes = encoder.encode(section).length + 2
    if (size + bytes < 30_000) {
      sections.push(section)
      size += bytes
    } else {
      deferred.push(section)
    }
  }
  return { workspace: [...sections, BOARD_REMINDER].join('\n\n'), deferred }
}

export function workspaceProtocolText(course: ProtocolCourse | undefined): string {
  return course ? splitProtocols(course).workspace : ''
}

export function lessonProtocolText(course: ProtocolCourse | undefined): string {
  if (!course) return ''
  // LECTURE_PROTOCOL already embeds LIVE_BOARD and PHYSICS.
  return [COURSE_LESSON_PROTOCOL, ...splitProtocols(course).deferred, lectureProtocolText(course.locale)].join('\n\n')
}

export function lectureProtocolText(locale: string | undefined): string {
  return [LECTURE_PROTOCOL, voiceFor(locale)].filter(Boolean).join('\n\n')
}

export function tutorProtocolText(boundGoal: boolean): string {
  return boundGoal ? TUTOR_PROTOCOL : ''
}

export function tutorContextText(view: GoalView | undefined, silentCount = 0): string {
  if (view === undefined) return ''
  return silentCount > 0 ? formatContextSummary(view, { silentTurnCount: silentCount }) : formatContextSummary(view)
}

export interface CourseContextInput {
  readonly open: LectureView | undefined
  readonly ahead?: string | undefined
  readonly today: string
  readonly settled?: Settled | undefined
  readonly leftOf?: ((lesson: LessonView) => Left | undefined) | undefined
  readonly bestOf?: ((lessonKey: string) => LectureView | undefined) | undefined
}

export function courseContextText(view: CourseView, input: CourseContextInput): string {
  const { ahead, today, settled = () => false, leftOf, bestOf } = input
  const open = input.open && handFrame(input.open)
  const text = courseSummary(
    view,
    open,
    today,
    ahead,
    settled,
    leftOf ?? ((lesson) => leftBy(bestOf?.(lessonKey(view.course.sessionId, lesson.id)), lesson.points)),
  )
  if (view.course.checking) return text
  // 提前备课不能沿用上一节的插话、游标和单元。
  const target = view.lessons.find(l => l.id === (ahead ?? view.course.open))
  if (!target || target.kind !== 'lesson' || (!ahead && !open)) return text
  // 重讲不抹掉旧卷和进度，整门课仍可能显示已完成。只恢复正在重讲的这一节。
  const replay = view.phase === 'finished' && !ahead && open && isAgain(target)
  if (view.phase !== 'learning' && !replay) return text
  return text + demosFor(ahead ? undefined : open, target, view.course.topic)
}
