/** 摘要与路线使用同一轮的实际错答，新题独做、原题回顾和收听分开报告。 */
import type { Slip } from './slips.js'
import { slipLine } from './slips.js'
import type { LessonView } from './types.js'

export type Settled = (lessonId: string, quizNo: number, index: number) => boolean

/** 已知旧题要列乘法，后来写出了同样的式子但积不同。只保留有证据的那一步。 */
function checkStep(slips: readonly Slip[]): string {
  const last = slips.at(-1)
  const product = last?.on === 'words' && last.chose?.match(/^\s*(\d{1,6})\s*[×*x]\s*(\d{1,6})\s*(?:[=＝]|[，,]\s*(?:答案|answer)\s*[:：]?)\s*(\d{1,12})[。.]?\s*$/i)
  if (product && Number(product[1]) * Number(product[2]) !== Number(product[3])) {
    const earlier = slips.slice(0, -1).find(s => s.right?.replace(/\s/g, '').replace(/[*x]/i, '×') === product[1] + '×' + product[2])
    if (earlier) return 'Their latest setup matches the earlier correct expression. Check the grouping first. If it holds, keep that setup and check the product by changing each group by one.'
  }
  return 'Check the first step where the attempts differ with one fresh example. A shared point alone does not establish a shared cause.'
}

export function oftenLines(lessons: readonly LessonView[], settled: Settled): string[] {
  const often = lessons.flatMap(({ id, points, marks }) => marks.flatMap(({ again, slips = [] }, i) => {
    if (!again) return []
    const active = slips.slice(-(again.count ?? slips.length))
    const recalled = active.filter(s => s.quiz && settled(s.in, s.quiz.no, s.quiz.index)).length
    return [{ id, no: i + 1, point: points[i]!, active, recalled, again }]
  })).sort((a, b) => Number(a.again.mended) - Number(b.again.mended) || b.active.length - a.active.length)
  if (!often.length) return []
  return [
    'Went wrong more than once on the same point, and not settled since (section 3):',
    ...often.slice(0, 6).map(({ id, no, point, active, recalled, again }) => {
      const playback = again.mended ? 'You have come back to it since. They heard the explanation through. Check with a fresh question instead of repeating it.'
        : again.mend ? 'Explanation prepared but not heard through. Offer to resume it.' : 'Nobody has come back to it yet.'
      const recall = recalled ? ' ' + recalled + ' original question(s) right in recall, counted separately.' : ''
      return '- "of": "' + id + '", "point": ' + no + ' ' + JSON.stringify(point) + ', ' + active.length + ' times: ' +
        active.slice(-3).map(slipLine).join(' | ') + '. ' + checkStep(active) + ' ' + playback + ' ' +
        again.since + ' fresh question(s) right since.' + recall
    }),
  ]
}
