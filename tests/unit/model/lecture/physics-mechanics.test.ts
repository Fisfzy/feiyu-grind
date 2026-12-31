/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import {
  circularAt, collisionAt, inclineAt, mechanics, motionAt, pendulumAt, pendulumPeriod, projectileAt, pulleyAt, RAMP_LENGTH, springAt,
} from '../../../../src/core/model/lecture/physics/mechanics.js'

describe('力学实验', () => {
  it('从高处静止释放、竖直上抛、斜抛，触地后位置不穿过地面', () => {
    const fall = { height: 4.9, speed: 0 }
    expect(projectileAt(fall, 0.5).y).toBeCloseTo(3.675)
    expect(projectileAt(fall, 2)).toMatchObject({ x: 0, y: 0, vy: -9.8, flight: 1 })
    const up = { angle: 90, height: 0, speed: 9.8 }
    expect(projectileAt(up, 1)).toMatchObject({ x: 0, y: 4.9, vx: 0, vy: 0, flight: 2 })
    const shot = { angle: 45, height: 0, speed: 14 }
    const { flight, range, vx } = projectileAt(shot, 0)
    expect(range).toBeCloseTo(20)
    const peak = projectileAt(shot, flight / 2)
    expect(peak.vx).toBe(vx)
    expect(peak.vy).toBeCloseTo(0)
    expect(peak.y).toBeCloseTo(5)
    const low = { height: 0, angle: 1, speed: 1 }
    expect(mechanics.projectile?.duration(low)).toBeCloseTo(projectileAt(low, 0).flight, 6)
  })

  it('速度过零后，路程继续增加，位移可以回到 0', () => {
    for (const sign of [-1, 1]) {
      const p = { speed: -4 * sign, acceleration: 2 * sign }
      expect(motionAt(p, 2)).toMatchObject({ x: -4 * sign, distance: 4 })
      expect(motionAt(p, 4)).toMatchObject({ x: 0, distance: 8 })
      expect(motionAt(p, 5)).toMatchObject({ x: 5 * sign, distance: 13 })
    }
    expect(motionAt({ acceleration: 0 }, 3)).toMatchObject({ x: -12, distance: 12 })
  })

  it('斜面未达临界角时实际静摩擦力只抵消下滑分力，滑动时加速度与质量无关', () => {
    const rest = inclineAt({ angle: 30, friction: 0.8 }, 2)
    expect(rest).toMatchObject({ still: true, a: 0, x: 0, v: 0 })
    expect(rest.friction).toBeCloseTo(4.9)
    expect(inclineAt({ angle: 45, friction: 1 }, 2).still).toBe(true)
    const p = { angle: 30, friction: 0.25, mass: 4 }
    const { a, duration, drive, friction } = inclineAt(p, 0)
    const { x, v } = inclineAt(p, duration)
    expect(a).toBeCloseTo(9.8 * (0.5 - 0.25 * Math.sqrt(3) / 2))
    expect(a).toBeCloseTo(inclineAt({ ...p, mass: 1 }, 0).a)
    expect(x).toBeCloseTo(RAMP_LENGTH)
    expect(0.5 * p.mass * v ** 2).toBeCloseTo((drive - friction) * x)
  })

  it('弹簧每过四分之一周期在势能与动能间交换，总机械能不变', () => {
    const p = { stiffness: 16, amplitude: 0.5, mass: 1 }
    const { period, force } = springAt(p, 0)
    expect(period).toBeCloseTo(Math.PI / 2)
    expect(force).toBe(-8)
    const centre = springAt(p, period / 4)
    expect(centre.kinetic).toBeCloseTo(2)
    expect(centre.force).toBeCloseTo(0)
    const s = springAt(p, 0.37 * period)
    expect(s.kinetic + s.potential).toBeCloseTo(2)
  })

  it('碰撞前后动量守恒，完全弹性时等质量交换速度，完全非弹性时同速', () => {
    const p = { mass1: 1, mass2: 1, speed: 2, restitution: 1 }
    expect(collisionAt(p, 0)).toMatchObject({ x1: -2, v1: 2, v2: 0 })
    expect(collisionAt(p, 1)).toMatchObject({ v1: 0, v2: 2, kinetic: 2 })
    for (const restitution of [0, 0.4, 1]) {
      const s = collisionAt({ ...p, mass2: 4, restitution }, 2)
      expect(s.momentum).toBeCloseTo(2)
      expect(s.v2 - s.v1).toBeCloseTo(2 * restitution)
      expect(s.x2).toBeGreaterThanOrEqual(s.x1)
      expect(s.initial - s.kinetic).toBeCloseTo(1.6 * (1 - restitution ** 2))
      if (restitution === 1) expect(s.v1).toBeLessThan(0)
    }
  })

  it('大摆角要比小摆角摆得慢，四分之一周期过最低点且机械能守恒', () => {
    const p = { length: 3, angle: 70, gravity: 9.8 }
    const T = pendulumPeriod(p)
    expect(T).toBeGreaterThan(pendulumPeriod({ ...p, angle: 5 }))
    expect(pendulumAt(p, T / 4).angle).toBe(0)
    expect(pendulumAt(p, T / 4).v).toBeLessThan(0)
    expect(pendulumAt(p, 3 * T / 4).v).toBeCloseTo(-pendulumAt(p, T / 4).v, 5)
    expect(pendulumAt(p, T / 2).v).toBeCloseTo(0, 8)
    expect(pendulumAt(p, T / 2).angle).toBeCloseTo(-70, 5)
    const s = pendulumAt(p, T * 0.76)
    expect(s.v ** 2 / 2).toBeCloseTo(p.gravity * p.length * (Math.cos(s.theta) - Math.cos(s.limit)), 5)
    expect(pendulumAt(p, T).angle).toBeCloseTo(70)
  })

  it('匀速圆周运动速率不变，速度垂直半径，向心力随质量而变', () => {
    const p = { radius: 2, speed: 4, mass: 3 }
    const { period, a, force } = circularAt(p, 0)
    expect(period).toBeCloseTo(Math.PI)
    expect(a).toBe(8)
    expect(force).toBe(24)
    const { theta, vx, vy } = circularAt(p, period * 0.37)
    expect(Math.hypot(vx, vy)).toBeCloseTo(4)
    expect(vx * Math.cos(theta) + vy * Math.sin(theta)).toBeCloseTo(0)
  })

  it('定滑轮两端张力相等，交换重物后加速度反向，两段竖直绳总长不变', () => {
    for (const sign of [1, -1]) {
      const p = { mass1: 2 + sign, mass2: 2 - sign, gravity: 10 }
      const start = pulleyAt(p, 0)
      expect(start.a).toBe(5 * sign)
      expect(start.tension).toBe(15)
      expect(start.weight1 - start.tension).toBe(p.mass1 * start.a)
      expect(start.weight2 - start.tension).toBe(-p.mass2 * start.a)
      for (const t of [0.2, start.duration / 2, start.duration]) {
        const state = pulleyAt(p, t)
        expect(state.length1 + state.length2).toBeCloseTo(start.length1 + start.length2)
        expect(state.length1 - start.length1).toBeCloseTo(2.5 * sign * t ** 2)
        expect((state.m1 + state.m2) * state.v ** 2 / 2).toBeCloseTo((state.weight1 - state.weight2) * state.x)
      }
      expect(pulleyAt(p, start.duration).x).toBeCloseTo(sign)
    }
  })

  it('等质量时两边从静止释放，各自的重力与张力平衡', () => {
    const p = { mass1: 1.5, mass2: 1.5 }
    const start = pulleyAt(p, 0)
    expect(start.tension).toBeCloseTo(14.7)
    expect(start).toMatchObject({ a: 0, x: 0, v: 0 })
    expect(pulleyAt(p, start.duration)).toEqual(start)
  })

  it('滑块默认值和端点都有可播放的时长，中英文读数有限', () => {
    for (const spec of Object.values(mechanics)) {
      for (const key of ['min', 'initial', 'max'] as const) {
        const p = Object.fromEntries(spec.controls.map((c) => [c.key, c[key]]))
        const end = spec.duration(p)
        expect(Number.isFinite(end) && end > 0).toBe(true)
        for (const t of [0, end / 2, end]) for (const zh of [true, false]) {
          const { metrics, note, formula } = spec.sample(p, t, zh)
          expect(note && formula).toBeTruthy()
          expect(metrics.every((m) => Number.isFinite(m.value))).toBe(true)
        }
      }
    }
  })
})
