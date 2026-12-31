/** 边讲边切：说完一句停一下就切；有风扇声也切得开；换了一处来指，正说着的半句跟着新的走。 */
import { describe, expect, it } from 'vitest'

import type { Take } from '../../../../src/core/model/lecture/cut.js'
import { FRESH, full, heard, idle, joined, LEAD_S, PAUSE_S, splitAt, worth } from '../../../../src/core/model/lecture/cut.js'

const STEP = 0.085
/** 说 `seconds` 秒、响度 `level`；说话有轻有重，每隔几个字还有很轻的一下。 */
const hear = (take: Take, seconds: number, level: number, wobble = 0): Take => {
  let next = take
  for (let i = 0, n = Math.round(seconds / STEP); i < n; i += 1) next = heard(next, level * (wobble > 0 && i % 6 === 5 ? 0.12 : 1 + wobble * Math.sin(i * 1.7)), STEP)
  return next
}
const TALK = 0.09
const HUSH = 0.0015

describe('什么时候切', () => {
  it('说完停一下才切，说到一半的小停顿不切', () => {
    let take = hear(hear(FRESH, 1, HUSH), 1.5, TALK, 0.4)
    expect(full(take)).toBe(false)
    expect(full(hear(take, 0.4, HUSH))).toBe(false)
    take = hear(take, PAUSE_S + 0.1, HUSH)
    expect(full(take)).toBe(true)
    expect(worth(take)).toBe(true)
  })
  it('一直没人说话：不切，前面空着的丢掉，只留开头一点点', () => {
    const take = hear(FRESH, 20, HUSH)
    expect(full(take)).toBe(false)
    expect(worth(take)).toBe(false)
    const left = take.frames.length - idle(take)
    expect(left * STEP).toBeGreaterThanOrEqual(LEAD_S)
    expect(left * STEP).toBeLessThan(LEAD_S + 2 * STEP)
    expect(idle(hear(take, 0.3, TALK))).toBe(0)
  })
  it('有风扇一直响：过一会儿就不当成有人在说话，说完照样切得开', () => {
    const fan = 0.014
    const settled = hear(FRESH, 12, fan)
    expect(settled.frames.at(-1)!.loud).toBe(false)
    const take = hear(hear({ ...settled, frames: [] }, 1.5, TALK, 0.3), PAUSE_S + 0.1, fan)
    expect(full(take)).toBe(true)
  })
  it('碰一下桌子不算话', () => { expect(worth(hear(hear(FRESH, 0.5, HUSH), 0.12, 0.2))).toBe(false) })
  it('一口气讲个不停：三十秒后碰上小停顿就切，最长五十秒', () => {
    const long = hear(hear(FRESH, 0.5, HUSH), 31, TALK, 0.3)
    expect(full(long)).toBe(false)
    expect(full(hear(long, 0.26, HUSH))).toBe(true)
    expect(full(hear(long, 20, TALK, 0.3))).toBe(true)
  })
})

describe('讲到一半换了一处来指', () => {
  const first = hear(hear(FRESH, 0.5, HUSH), 2, TALK, 0.3)
  it('正停着：就在这里切', () => { const take = hear(first, 0.5, HUSH); expect(splitAt(take)).toBe(take.frames.length) })
  it('正说着：从刚才换气的地方切，后面半句归新的一处', () => {
    const breath = hear(first, 0.3, HUSH)
    const take = hear(breath, 0.7, TALK, 0.3)
    const at = splitAt(take)
    expect(at).toBeLessThan(breath.frames.length)
    expect(at).toBeGreaterThanOrEqual(first.frames.length)
  })
  it('刚开口、还没换过气：整段都归新的一处', () => { expect(splitAt({ ...FRESH, frames: hear(FRESH, 1, TALK, 0.3).frames })).toBe(0) })
  it('一口气讲了很久：从最近最轻的那一下切，不会把一大段都带走', () => {
    const take = hear({ ...FRESH, frames: [] }, 8, TALK, 0.3)
    expect(take.frames.length - splitAt(take)).toBeLessThan(2 / STEP)
  })
})

describe('几段字接成一句', () => {
  it('中文挨着，缺标点补逗号；英文空一格', () => {
    expect(joined('一开始凉得快', '后来慢下来。')).toBe('一开始凉得快，后来慢下来。')
    expect(joined('一开始凉得快。', '后来慢')).toBe('一开始凉得快。后来慢')
    expect(joined('It cools fast.', 'Then it slows')).toBe('It cools fast. Then it slows')
    expect(joined('It cools', 'then slows')).toBe('It cools, then slows')
    expect(joined('', '后来慢')).toBe('后来慢')
  })
})
