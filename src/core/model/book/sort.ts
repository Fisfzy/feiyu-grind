/** 导师把题按考点分好以后，程序一题一题地对：有没有漏的、写重的、编号不对的。对完由程序来数次数。纯函数，只在宿主端用。 */
import type { CourseExam, ExamTopic } from './exam.js'
import { looseOf, questionsOf } from './exam.js'
import type { LessonPages } from './types.js'

export interface Sorting { readonly topics: readonly { readonly name: string; readonly questions: readonly string[]; readonly pages?: LessonPages | undefined }[]; readonly aside?: readonly string[] | undefined }
/** 一道大题常常考两个考点，再多就是没分清楚。 */
const MOST_TOPICS = 2
/** 题不多时，一题一摞等于没分。 */
const SMALL = 8

const some = (ids: readonly string[]): string => `${ids.slice(0, 30).join(', ')}${ids.length > 30 ? ` and ${ids.length - 30} more` : ''}`

export function sortIssues(exam: CourseExam, { topics, aside = [] }: Sorting): string[] {
  const issues: string[] = []
  const known = new Set(questionsOf(exam).map(({ id }) => id))
  const used = topics.flatMap(({ questions }) => [...new Set(questions)])
  const unknown = [...new Set([...used, ...aside])].filter((id) => !known.has(id))
  if (unknown.length > 0) issues.push(`no such questions: ${some(unknown)}`)
  const names = topics.map(({ name }) => name.replace(/\s+/g, '').toLowerCase())
  if (new Set(names).size !== names.length) issues.push('two topics have the same name; put their questions together')
  const often = [...new Set(used)].filter((id) => used.filter((one) => one === id).length > MOST_TOPICS)
  if (often.length > 0) issues.push(`a question goes to the one or two topics it really tests: ${some(often)}`)
  const both = aside.filter((id) => used.includes(id))
  if (both.length > 0) issues.push(`in a topic and in "aside" at the same time: ${some(both)}`)
  const left = [...known].filter((id) => !used.includes(id) && !aside.includes(id))
  if (left.length > 0) issues.push(`not sorted yet: ${some(left)}. Every question goes to a topic; only what is not a question at all goes to "aside"`)
  if (known.size >= SMALL && aside.length > known.size / 3) issues.push('"aside" is only for things the program took for a question by mistake')
  const own = topics.filter(({ questions }) => questions.length > 0).length
  if (known.size >= SMALL && own > known.size * 0.6) issues.push(`${own} topics for ${known.size} questions is too fine; questions that need the same idea belong together`)
  return issues
}

/** 照导师分的放好。编号不对的、写重的不要；漏掉的留在外面，界面上看得见。 */
export function sorted(exam: CourseExam, { topics, aside = [] }: Sorting): CourseExam {
  const known = new Set(questionsOf(exam).map(({ id }) => id))
  const count = new Map<string, number>()
  const take = (id: string): boolean => { const now = count.get(id) ?? 0; if (!known.has(id) || now >= MOST_TOPICS) return false; count.set(id, now + 1); return true }
  const own = topics.map(({ name, questions, pages }, i): ExamTopic => ({ id: `t${i + 1}`, name, questions: [...new Set(questions)].filter(take), ...(pages ? { pages } : {}) }))
  const { picked: _, ...rest } = exam
  return { ...rest, topics: own, aside: [...new Set(aside)].filter((id) => known.has(id) && !count.has(id)) }
}

/** 学习者说这题放错了，换一摞。`to` 是空的，就是「这不是一道题」。 */
export function moved(exam: CourseExam, id: string, from: string | undefined, to: string | undefined): CourseExam | undefined {
  if (!questionsOf(exam).some((one) => one.id === id) || !exam.topics || (to !== undefined && !exam.topics.some((one) => one.id === to))) return undefined
  const topics = exam.topics.map((topic) => {
    const left = topic.id === from || to === undefined ? topic.questions.filter((one) => one !== id) : topic.questions
    return { ...topic, questions: topic.id === to && !left.includes(id) ? [...left, id] : left }
  })
  return { ...exam, topics, aside: [...(exam.aside ?? []).filter((one) => one !== id), ...(to === undefined ? [id] : [])] }
}
export const leftOver = (exam: CourseExam): string[] => looseOf(exam).map(({ id }) => id)
