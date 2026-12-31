/** 把各段讲课排成一条线：回答插话的段落，插在它接的那一步后面。 */
import type { Segment, Step } from './types.js'
import { stepKey } from './types.js'

export interface Beat {
  readonly key: string
  readonly segment: Segment
  readonly step: Step
  readonly index: number
  /** 这一拍属于哪一段课。插话的回答算在被打断的那段课里。 */
  readonly part: string
}

export function orderBeats(segments: readonly Segment[], anchors: ReadonlyMap<string, string>, shown: ReadonlySet<string>): Beat[] {
  const out: Beat[] = []
  const sorted = [...segments].sort((a, b) => a.seq - b.seq)
  const answers = new Map<string, Segment[]>()
  for (const segment of sorted) {
    const anchor = segment.kind === 'answer' ? (segment.anchor ?? anchors.get(segment.id)) : undefined
    if (anchor !== undefined) answers.set(anchor, [...(answers.get(anchor) ?? []), segment])
  }
  const push = (segment: Segment, part: string): void => {
    segment.steps.forEach((step, index) => {
      const key = stepKey(segment.id, index)
      out.push({ key, segment, step, index, part })
      for (const answer of answers.get(key) ?? []) push(answer, part)
    })
  }
  for (const segment of sorted) {
    if (segment.kind !== 'lesson') continue
    if (segment.dropped && !shown.has(stepKey(segment.id, 0))) continue
    push(segment, segment.id)
  }
  return out
}
