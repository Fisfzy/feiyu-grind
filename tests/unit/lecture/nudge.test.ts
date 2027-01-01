import { describe, expect, it } from 'vitest'

import { liveFacts, shelfHint } from '@/core/lecture/live-board'
import { drawingNudge } from '@/core/lecture/nudge'
import type { Element } from '@/core/model/lecture/elements'
import type { Chalk, Step } from '@/core/model/lecture/types'
import { drawsHere, sideless, undrawnMaterial } from '@/core/model/lecture/undrawn'

const steps: Step[] = [
  { say: '先把方程移项。', do: { type: 'write', id: 'eq', text: '$x^2+2x=8$' } },
  { say: '两边都加一，左边就成了完全平方。' },
  { say: '这就是配方法。' },
]
const part = { kind: 'lesson' as const, title: '配方法', steps, onBoard: new Map<string, Element>() }
const square: Chalk = { type: 'chalk', domain: 'kit', id: 'figure', parts: [{ id: 'm', kind: 'use', of: 'complete-square', b: 2, c: 8 }] }

describe('Drawing reminders', () => {
  it('names the missing material and recognizes a diagram already on screen or revisited', () => {
    expect(undrawnMaterial(part)?.material.name).toBe('complete-square')
    expect(undrawnMaterial({ ...part, kind: 'answer' })).toBeUndefined()
    expect(undrawnMaterial({ ...part, steps: [...steps, { say: '看图。', beside: square }] })).toBeUndefined()
    const onBoard = new Map([[square.id, square]])
    expect(undrawnMaterial({ ...part, onBoard })).toBeUndefined()
    expect(drawsHere([{ say: '改动条件。', do: { type: 'revise', target: square.id, at: 1 } }], onBoard)).toBe(true)
    expect(undrawnMaterial({ ...part, title: '写实验报告', steps: [{ say: '先写目标。' }, { say: '记录数据。' }, { say: '以后再讲配方法。' }] })).toBeUndefined()
  })

  it('limits repeated requests for the same material per lesson', () => {
    const nudge = drawingNudge()
    const hint = (lesson: string) => nudge(lesson, part, '', []).undrawn ?? ''
    expect(hint('one')).toContain('complete-square')
    expect(hint('one')).toContain('complete-square')
    expect(hint('one')).not.toContain('complete-square')
    expect(hint('two')).toContain('complete-square')
  })

  it('redirects a graph without sided children to a binary tree', () => {
    const graph: Chalk = { type: 'chalk', domain: 'graph', id: 'g', parts: [{ id: 'A', kind: 'vertex' }] }
    const wrong = { ...part, title: 'Binary tree', steps: [{ say: 'Look at the left child.', do: graph }] }
    expect(sideless(wrong)).toContain('binary-tree')
    expect(drawingNudge()('lesson', wrong, '', []).undrawn).toContain('graph has no left and right')
    expect(sideless({ ...wrong, steps: [{ say: 'Look at the left child.', do: { ...graph, domain: 'kit' } }] })).toBeUndefined()
  })

  it('prioritizes a named material, stays within the hint budget and identifies covered readings', () => {
    const scope = { title: '配方法', now: '一元二次方程' }
    const hint = shelfHint(scope, ['projectile'], 2600)
    expect(hint).toContain('complete-square')
    expect(hint.indexOf('- projectile:')).toBeGreaterThan(0)
    expect(hint.indexOf('- projectile:')).toBeLessThan(hint.indexOf('- complete-square:'))
    expect(hint.length).toBeLessThanOrEqual(2600)
    expect(shelfHint(scope, ['projectile'], 15)).toBe('')
    expect(liveFacts([{ say: '先看这个正方形。', do: square }], new Map())[0]).toContain('stand as "?"')
    expect(liveFacts([{ say: '两块合计 8。', do: square }, { say: '补上一角得到 9，所以 x 等于 2。' }], new Map())[0]).not.toContain('stand as "?"')
  })
})
