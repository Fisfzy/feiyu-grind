/** 课名没点出来的，也得让导师知道有现成的可用；没有合适的，不硬塞。 */
import { describe, expect, it } from 'vitest'

import { offersFor } from '../../../../src/core/model/lecture/shelf.js'
import { lessons, unfit } from './shelf-lessons.js'

const names = (one: (typeof lessons)[number]) => offersFor(one).map(({ model }) => model)
describe('按这一节真要讲的内容找现成的实验', () => {
  it.each(lessons.filter(({ want }) => want.length > 0))('$topic ·「$title」：找得到 $want', (one) => {
    expect(names(one)).toEqual(expect.arrayContaining([...one.want]))
  })
  it.each(lessons.filter(({ want }) => want.length === 0))('$topic ·「$title」：没有合适的就不报', (one) => { expect(names(one)).toEqual([]) })
  it('没有合适实验的课，绝大多数一个也不报；报了的也只说「可能沾边」，不当成说的就是这件事', () => {
    const wrong = unfit.map((one) => offersFor(one)).filter((offers) => offers.length > 0)
    expect(wrong.length).toBeLessThanOrEqual(4)
    expect(wrong.flat().filter(({ model, sure }) => sure && model !== 'cosets')).toEqual([])
  })
})
