import { describe, expect, it } from 'vitest'

import { filledIn, valuesIn } from '@/core/model/lecture/found'
import type { ScenePart } from '@/core/model/lecture/scene'
import { cross, lineNames, placesOf } from '@/core/model/lecture/scene'
import { wareBodies } from '@/core/model/lecture/ware'

const arrow = (id: string, text: string, y2 = 23): ScenePart =>
  ({ id, is: 'line', text, from: 'O', x2: 50, y2, arrow: true })
const derive = (...lines: string[]) => valuesIn({ type: 'derive', id: 'd', lines: lines.map(tex => ({ tex })) })
const support = derive('N=G=600\\ \\mathrm{N}')

describe('filling values into a scene', () => {
  it('reads a single solved symbol, preserving units and subscripts', () => {
    expect(derive('N-G=0', 'N=G=600\\ \\mathrm{N}', 'F_N=mg\\cos 30^\\circ=8.66\\,\\text{N}', '2T=10', 'a=\\frac{F}{m}')).toEqual([
      { key: 'N', value: '600 N', unit: true }, { key: 'FN', value: '8.66 N', unit: true },
    ])
    expect(valuesIn({ type: 'write', id: 'n', text: '匀速时 $a=0$' })).toEqual([{ key: 'a', value: '0', unit: false }])
  })

  it('fills an explicit question from another segment and a named local force only after the result appears', () => {
    const force = [arrow('normal', '秤的托力 N')]
    expect(filledIn(force, [], support, true)).toEqual([])
    expect(filledIn(force, support, support, false)).toEqual([])
    expect(filledIn(force, support, support, true)).toEqual([{ id: 'normal', text: '秤的托力 N = 600 N' }])
    expect(filledIn([arrow('normal', 'N = ?')], support, support, false)).toEqual([{ id: 'normal', text: 'N = 600 N' }])
  })

  it('skips conflicting results, ambiguous labels, expressions and hidden parts', () => {
    const part = arrow('normal', 'N = ?')
    expect(filledIn([part], support, [...support, ...derive('N=720\\ \\mathrm{N}')], true)).toEqual([])
    expect(filledIn([part, arrow('other', 'N')], support, support, true)).toEqual([])
    expect(filledIn([{ ...part, look: 'gone' }, arrow('other', '2N')], support, support, true)).toEqual([])
  })

  it('keeps both force labels clear of the person', () => {
    const person: ScenePart = { id: 'p', is: 'ware', ware: 'person', x: 50, y: 38 }
    const parts: ScenePart[] = [
      person, { id: 'O', is: 'dot', x: 50, y: 38, text: 'O' },
      arrow('G', '重力 G = 600 N', 53), arrow('N', '秤的托力 N = 600 N'),
    ]
    const names = lineNames(parts, placesOf(parts), 7.5)
    const bodies = wareBodies(person, { x: 50, y: 38 })
    for (const id of ['G', 'N']) expect(bodies.reduce((sum, body) => sum + cross(body, names.get(id)!), 0)).toBeLessThan(1)
  })
})
