/** 沿前置往前找最近的已排课前置。它在大纲检查里的效果由 `blueprint.test.ts` 的四节点图穷举对照。 */
import { describe, expect, it } from 'vitest'

import { nearestScheduled } from '../../../src/core/model/graph.js'
import type { Edge } from '../../../src/core/model/schema.js'

const edges = (...pairs: ReadonlyArray<readonly [string, string]>): Edge[] => pairs.map(([from, to]) => ({ from, to }))
const nearest = (id: string, links: readonly Edge[], ...scheduled: string[]): string[] =>
  nearestScheduled(id, links, (other) => scheduled.includes(other))

describe('nearestScheduled', () => {
  it('stops at a scheduled prerequisite and does not look behind it', () => {
    expect(nearest('c', edges(['a', 'b'], ['b', 'c']), 'a', 'b', 'c')).toEqual(['b'])
  })

  it('crosses any number of unscheduled prerequisites', () => {
    const chain = edges(['a', 'x'], ['x', 'y'], ['y', 'c'])
    expect(nearest('x', chain, 'a')).toEqual(['a'])
    expect(nearest('c', chain, 'a')).toEqual(['a'])
    expect(nearest('c', chain)).toEqual([])
  })

  it('follows every path in edge order and lists each prerequisite once', () => {
    const links = edges(['x', 'd'], ['b', 'd'], ['a', 'x'], ['b', 'x'], ['c', 'd'])
    expect(nearest('d', links, 'a', 'b', 'c')).toEqual(['a', 'b', 'c'])
  })

  it('ends on cycles and self-links, and never lists the concept itself', () => {
    const links = edges(['a', 'a'], ['x', 'a'], ['y', 'x'], ['x', 'y'], ['a', 'y'], ['b', 'y'])
    expect(nearest('a', links, 'a', 'b')).toEqual(['b'])
    expect(nearest('a', links)).toEqual([])
  })
})
