/** 「看看忘了多少」这一段写给导师看的话：什么时候出题、分成了哪几堆、每一节带多深。规矩在 `host/course/review-protocol.ts`。 */
import type { Placed } from './gauge.js'
import { askBack, blocksOf, depthNow, gaugeDue, isWalk, placed, wantsGauge } from './gauge.js'
import { isSprint, sprintMinutes, walkTime } from './sprint.js'
import type { Course, CourseView, LessonView } from './types.js'
import { isNewcomer } from './types.js'

/** 正等着导师出题，或者等学习者答题。不归这里管的就是 undefined。 */
export function gaugeHint({ course, phase, asking }: CourseView): string | undefined {
  if (asking || !wantsGauge(course) || (course.exam && !course.exam.topics)) return undefined
  if (course.gauge) {
    if (phase === 'gauging') return 'Stop now and wait. The learner is going through the memory check. You will get the result.'
    return phase === 'asking' ? 'Stop now and wait. The memory check is ready; the learner is still answering the standard questions.' : undefined
  }
  if (course.exam) return `Call course_gauge now with one question for ${course.exam.picked ? 'each topic the learner chose' : 'each topic, while the learner is choosing what to review'}, and give its id in "topic". Then stop.`
  const own = course.books ? 'The blocks come from the chapters the learner chose; open a page with book_read only when the contents do not say enough. ' : course.source ? 'Read the learner\'s material first; the blocks come from it. ' : ''
  return `${own}Call course_gauge now: one question for each block this exam covers, and in "marks" about how many of 100 marks it carries. Then stop. Do not call course_ask.`
}

/** 该排课了：复习的照评估结果排；没学过的从头教，最多先问一两道底子。 */
export function reviewPlanHint(course: Course): string | undefined {
  if (course.kind !== 'review') return undefined
  const read = course.textbooks?.step === 'use' ? 'Read the chosen chapters with book_read first. Then call' : 'Call'
  const exam = course.exam ? ', and with "exam": the ids of the chosen topics that each lesson covers' : ''
  const pages = course.books && !course.exam ? ', with the `pages` of the learner\'s material that each lesson covers' : ''
  if (course.gauge?.settledAt && isSprint(course)) return `${read} course_plan now for the sprint: the blocks to go over, in the order given, with "blocks" and "depth" on each of those lessons${pages}${exam}. Plan nothing for the blocks set aside; name them in "note".`
  if (course.gauge?.settledAt) return `${read} course_plan now from the memory check: go over every block that is not left out, with "blocks" and "depth" on each of those lessons${pages}${exam}.`
  if (isNewcomer(course) && !course.exam && !course.textbooks?.step.match(/^(?:skip|use)$/) && course.rounds.length === 0 && !course.intakeSkippedAt) {
    return `The learner has never learned this. If what it stands on decides where to begin, call course_ask once with 1 or 2 questions marked "before": true. Otherwise call course_plan now${pages}.`
  }
  return undefined
}

function why({ block, guessed }: Placed): string {
  if (block.moved) return ' (the learner put it there)'
  if (guessed) return ` (not asked, it needs ${block.needs?.join(', ')})`
  if (block.said === undefined) return ' (not answered)'
  if (block.said === null) return ' (could not recall the first step)'
  return block.said === block.right ? '' : ` (asked ${JSON.stringify(block.question)}, they chose ${JSON.stringify(block.options[block.said])}; right: ${JSON.stringify(block.options[block.right])})`
}
const line = (one: Placed, fresh = false): string => `${one.block.id} ${JSON.stringify(one.block.name)}${one.block.topic ? `, topic ${one.block.topic}` : ''}: ${one.heap === 'out' ? 'not on their exam, leave it out' : one.heap}${fresh && one.block.said === undefined && !one.block.moved ? ' (never learned it)' : why(one)}`

/** 排课时整张单子都给；上课以后每一节只带自己那几块，见 `walkBrief`。 */
export function gaugeLines(course: Course): string[] {
  const { gauge } = course
  if (!gauge) return []
  if (!gauge.settledAt) return gaugeDue(course) ? [`Memory check: ${blocksOf(course).length} blocks, not finished yet.`] : []
  const more = gauge.more ? [`They also want to go over: ${JSON.stringify(gauge.more)}`] : []
  const list = placed(course)
  if (list.length > 0 && isSprint(course)) {
    const now = list.filter(({ heap, later }) => heap !== 'out' && !later)
    const fresh = isNewcomer(course)
    return [
      `What to go over in this sprint, in this order. The learner has seen it and settled it.${fresh ? ' They have never learned any of it, so every block is new to them.' : ''}`,
      ...now.map((one) => `- ${line(one, fresh)}; about ${one.minutes} minutes${one.marks === undefined ? '' : `, about ${one.marks} marks`}`), ...list.filter(({ heap }) => heap === 'out').map((one) => `- ${line(one)}`), ...more,
    ]
  }
  if (list.length === 0) return ['The learner skipped the memory check. What they still remember is unknown: divide the subject into blocks yourself and go over each as "rusty".', ...more]
  return ['Memory check, one first step per block. It was not a test, and a right answer can be luck:', ...list.map((one) => `- ${line(one)}`), ...more]
}

/** 哪一种复习。速通的，讲课时也要记得还剩多少时间、哪几块先放下了。 */
export function reviewLines(course: Course): string[] {
  if (course.kind !== 'review' || !course.basics) return []
  if (!isSprint(course)) return ['Kind of review: full']
  const has = sprintMinutes(course)
  const later = course.gauge?.settledAt ? placed(course).filter((one) => one.later) : []
  return [
    `Kind of review: sprint (see A SPRINT). ${has === undefined ? 'They did not say how many hours they have.' : `They have about ${has} minutes in all, about ${walkTime(has)} of them for lessons.`}`,
    ...(later.length ? [`Set aside for lack of time: ${later.map((one) => `${one.block.id} ${JSON.stringify(one.block.name)} (${one.heap})`).join(', ')}. Only when they ask for one, add a lesson for it with its "blocks" and "depth".`] : []),
  ]
}

/** 课表里一行后面的几个字。 */
export const walkMark = ({ depth, pace, blocks = [] }: Pick<LessonView, 'depth' | 'pace' | 'blocks'>): string => (depth ? `; go over as ${pace ?? depth}${blocks.length ? `: ${blocks.join(', ')}` : ''}` : '')

/** 要带的那一节：带多深，这几块当时答成什么样，开头要不要先回头问。 */
export function walkBrief(course: Course, lessons: readonly LessonView[], { id, depth, pace, blocks: own = [] }: LessonView): string {
  const now = depthNow({ depth, pace })
  if (!now) return ''
  const list = placed(course)
  const mine = list.filter(({ block }) => own.includes(block.id))
  const back = askBack(lessons, id, list.map(({ block }) => block))
  return ` Go over it as "${now}" (see GOING OVER IT AGAIN)${pace ? `; it was planned as "${depth}", and the learner asked to go ${pace === 'kept' ? 'faster' : 'slower'}` : ''}.${mine.length ? ` Its blocks in the memory check: ${mine.map((one) => line(one, isNewcomer(course))).join('; ')}.` : ''}${back.length
    ? ` First ask back, first step only, one very short part each: ${back.map(({ id: one, name }) => `${one} ${JSON.stringify(name)} from ${lessons.find((lesson) => lesson.blocks?.includes(one))?.id}`).join('; ')}.` : ''}`
}

/** 带着过的一节都备好了，没有小测要出。 */
export const walkReady = (lesson: LessonView, asksLast: boolean): string | undefined =>
  (!isWalk(lesson) || lesson.quiz ? undefined : asksLast ? 'stop now. The lesson ends with a question they answer in their own words; you will be asked to respond to it. It has no quiz.' : 'stop now. The lesson is ready, and it has no quiz.')
