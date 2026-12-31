/** 每节的 minutes 是学生计划用的分钟数，含课内尝试，课后小测和另行练习没有可靠估时。 */
import type { Course, PlanLesson } from './types.js'
import { isNewcomer } from './types.js'

export interface Schedule {
  readonly totalMinutes: number
  /** 第 1–7 天为第一周。空周仍保留，末周可能不足七天。 */
  readonly weekly?: { readonly low: number; readonly high: number; readonly minutes: number[] }
  /** 今天或明天是相对回答时的日期。只在确认前按从今日开始的草稿提示。 */
  readonly exam?: { readonly day: 1 | 2; readonly late: number; readonly lastDay: number; readonly fresh: boolean }
}

export function examDay(course: Course): 1 | 2 | undefined {
  if (course.kind !== 'review' || course.confirmedAt || course.basics?.some(t => /^(?:不考试|no exam)/i.test(t.answer?.trim() ?? ''))) return
  const when = course.basics?.find(t => /什么时候考|哪天考|考试日期|考试时间|when is (?:the |your )?exam|exam date/i.test(t.question))?.answer?.trim()
  if (!when) return
  if (/^(?:今天|today)$/i.test(when)) return 1
  if (/^(?:明天|tomorrow)$/i.test(when)) return 2
  return undefined
}

function weeklyTime(course: Course): [number, number] | undefined {
  if (course.kind !== 'long') return
  const said = course.basics?.find(t => /每周|每星期|一周|each week|per week|weekly/i.test(t.question))?.answer?.trim()
  if (!said) return
  if (/^(?:三(?:到|至)五个?小时|three to five hours)$/i.test(said)) return [180, 300]
  if (/^(?:一两个?小时|an hour or two)$/i.test(said)) return [60, 120]
  if (/^(?:每天一小时左右|about an hour a day)$/i.test(said)) return [420, 420]
  const match = /^(?:每周|一周)?\s*(\d+(?:\.\d+)?)(?:\s*(?:到|至|~|–|—|-|to)\s*(\d+(?:\.\d+)?))?\s*(个?小时|hours?|hrs?|h|分钟|minutes?|mins?)(?:\s*(?:a week|per week|\/week|\/周))?$/i.exec(said.normalize('NFKC'))
  if (!match) return
  const scale = /^(?:分钟|min)/i.test(match[3]!) ? 1 : 60
  const [low, high] = [match[1], match[2] ?? match[1]].map(n => Math.round(Number(n) * scale)) as [number, number]
  if (low > 0 && high >= low && high <= 7 * 24 * 60) return [low, high]
  return undefined
}

export function scheduleOf(course: Course, lessons: readonly Pick<PlanLesson, 'minutes' | 'day'>[]): Schedule {
  const totalMinutes = lessons.reduce((total, lesson) => total + lesson.minutes, 0)
  const lastDay = Math.max(1, ...lessons.map(l => l.day))
  const target = weeklyTime(course)
  if (target) {
    const minutes = Array<number>(Math.ceil(lastDay / 7)).fill(0)
    for (const lesson of lessons) {
      const week = Math.floor((lesson.day - 1) / 7)
      minutes[week] = minutes[week]! + lesson.minutes
    }
    return { totalMinutes, weekly: { low: target[0], high: target[1], minutes } }
  }
  const day = examDay(course)
  if (day) return { totalMinutes, exam: { day, lastDay, late: lessons.filter(l => l.day > day).length, fresh: isNewcomer(course) } }
  return { totalMinutes }
}

export function timingNote({ weekly, exam }: Schedule): string {
  if (exam?.late) return 'Exam on day ' + exam.day + ' if starting today. ' + exam.late + ' planned lesson(s) run past it, through day ' + exam.lastDay + '. Offer a shorter route before confirmation.'
  if (!weekly) return ''
  const low = weekly.minutes.findIndex(m => m < weekly.low)
  const high = weekly.minutes.findIndex(m => m > weekly.high)
  const differences = [low, high].filter(i => i >= 0).map(i => 'week ' + (i + 1) + ' has ' + weekly.minutes[i] + ' min')
  return differences.length ? 'Weekly time available ' + weekly.low + '–' + weekly.high + ' min. ' + differences.join(', ') + ' scheduled. Quizzes after lessons and extra practice are separate. Explain the difference and offer to adjust the days.' : ''
}
