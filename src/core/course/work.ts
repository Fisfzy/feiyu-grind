/** 课后题怎么往下走：留题、交上来、导师看完、跳过、要不要先补一节。只改记录，叫导师在 `CourseService.ts`。 */
import { GrindError } from '@/contracts/errors'

import { copyCircuit as questionCircuit } from '../model/circuit/plan.js'
import type { Pictured } from '../model/course/figure.js'
import type { WorkArgs } from '../model/course/schema.js'
import type { Work } from '../model/course/work.js'
import { isHandedIn, lastTurn } from '../model/course/work.js'

const now = (): string => new Date().toISOString()

export const newWork = (sessionId: string, lessonId: string, question: string, { circuit, figure }: Pictured = {}, createdAt = now()): Work => ({ v: 1, sessionId, lessonId, createdAt, question, ...(circuit ? { circuit: questionCircuit(circuit) } : figure ? { figure } : {}), turns: [] })

export function handIn(work: Work, lines: string[], stuck: boolean, at = now()): Work {
  if (isHandedIn(work)) throw new GrindError('conflict', 'the tutor is still reading what was handed in')
  if (lines.length === 0 && !stuck) throw new GrindError('validation', 'nothing is written yet')
  return { ...work, skippedAt: undefined, bridge: undefined, turns: [...work.turns, { at, lines, ...(stuck ? { stuck } : {}) }] }
}

/** 导师看完了。说的是第几步，得真有那一步。 */
export function reviewed(work: Work | undefined, { verdict, line, say, cause, before }: Omit<WorkArgs, 'lesson'>, at = now()): Work {
  const turn = work && lastTurn(work)
  if (!work || !turn) throw new GrindError('conflict', 'the learner has not handed in any homework for this lesson')
  if (turn.review) throw new GrindError('conflict', 'you have already looked at this homework; stop')
  const count = turn.lines.length
  if (verdict === 'right') {
    if (turn.stuck) throw new GrindError('validation', 'the learner says they could not go on, so the verdict is "stuck" or, when an earlier line is wrong, "wrong"')
    return { ...work, turns: [...work.turns.slice(0, -1), { ...turn, review: { at, verdict, say, ...(cause ? { cause } : {}) } }] }
  }
  if (line === undefined || line > count || (verdict === 'stuck' ? line !== count : line < 1)) throw new GrindError('validation', `"line" must be the number of the line it is about, 1 to ${count}${verdict === 'stuck' ? ', or 0 when they wrote nothing' : ''}`)
  return { ...work, turns: [...work.turns.slice(0, -1), { ...turn, review: { at, verdict, line, say, ...(cause ? { cause } : {}), ...(before && verdict !== 'unread' ? { before } : {}) } }] }
}
