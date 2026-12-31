import { describe, expect, it } from 'vitest'

import { balance, emission, orbit as satellite } from '../../../../src/core/model/lecture/physics/extra.js'
import { gasAt } from '../../../../src/core/model/lecture/physics/fluids.js'
import { inclineAt } from '../../../../src/core/model/lecture/physics/mechanics.js'
import { modelOf, settings, stopTime, tuned } from '../../../../src/core/model/lecture/physics/registry.js'
import { coulomb, imageOf, orbit as proton } from '../../../../src/core/model/lecture/physics/waves.js'
import type { PhysicsAction } from '../../../../src/core/model/lecture/types.js'
import { lesson } from '../fixtures/tools/lessons/labs/cases.js'
import { examples } from '../fixtures/tools/lessons/labs/physics.js'

/** 从两种语言的讲稿还原每一句实际显示的条件和时刻，防止只改台词、忘了改白板。 */
function frames(name: string) {
  const spec = modelOf(name)!
  const actions = (zh: boolean) => lesson(name, zh, examples).steps.map(step => step.do)
  const script = actions(true)
  expect(actions(false)).toEqual(script)
  let current: PhysicsAction
  return script.flatMap(action => {
    if (action?.type === 'physics') current = action
    else if (action?.type === 'tune') {
      expect(action.params?.length ?? 0).toBeLessThanOrEqual(1)
      current = tuned(current, action)
    } else return []
    const p = settings(spec, current)
    return [{ p, t: stopTime(current, p, spec) }]
  })
}

describe('物理试讲里的对照', () => {
  it('体积减半，绝对压强加倍。质量放大，沿同一斜面滑一样远', () => {
    const gas = frames('gas').map(({p}) => gasAt(p))
    expect(gas.map(s => s.volume)).toEqual([8, 4])
    expect(gas.map(s => s.absolute.toFixed(2))).toEqual(['62.36', '124.72'])
    const slopes = frames('incline')
    expect(slopes.map(({p}) => p.mass)).toEqual([1, 5, 5])
    const [a, b, c] = slopes.map(({p,t}) => inclineAt(p,t))
    expect(a!.x).toBeCloseTo(b!.x)
    expect(c!.x).toBeCloseTo(2.5)
    expect(c!.x).toBeGreaterThan(a!.x)
  })
  it('杠杆只移挂点，重的一端也能升起。卫星只换轨道，周期按新半径重算', () => {
    const lever = frames('lever').map(({p,t}) => balance(p,t))
    expect(lever.map(s => Math.sign(s.left - s.right))).toEqual([1,0,-1])
    const laps = frames('orbit').slice(1)
    expect(laps.map(({t}) => (t / 60).toFixed(2))).toEqual(['92.41', '127.04'])
    expect(satellite(laps[1]!.p).speed).toBeLessThan(satellite(laps[0]!.p).speed)
  })
  it('试探电荷换号只有力反向。质子转过两次直角，速率不变', () => {
    const [a,b] = frames('field').map(({p}) => coulomb(p))
    expect(b!.field).toBe(a!.field)
    expect(b!.force).toBe(-a!.force)
    expect(b!.force).toBeLessThan(0)
    const directions = [[0,1],[1,0],[0,-1]]
    const turns = frames('magnetic')
    expect(turns).toHaveLength(directions.length)
    turns.forEach(({p,t},i) => {
      const {ux,uy} = proton(p,t)
      expect(p.speed).toBe(150)
      expect(ux).toBeCloseTo(directions[i]![0]!)
      expect(uy).toBeCloseTo(directions[i]![1]!)
    })
  })
  it('旗子穿过焦点，实像变成虚像。光子通量加倍仍过不了逸出功', () => {
    expect(frames('lens').map(({p}) => imageOf(p)?.v ?? null)).toEqual([15,null,-15])
    const light = frames('photoelectric')
    expect(light.map(({p}) => p.flux)).toEqual([1,2,2])
    expect(light.map(({p}) => emission(p).energy >= 0)).toEqual([false,false,true])
    expect(emission(light[2]!.p).energy).toBeCloseTo(.8, 2)
  })
})
