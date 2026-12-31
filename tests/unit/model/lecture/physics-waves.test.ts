/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
import { describe, expect, it } from 'vitest'

import { moments } from '../../../../src/core/model/lecture/physics/moments.js'
import { studies } from '../../../../src/core/model/lecture/physics/study.js'
import { coulomb, imageOf, induction, knotPhase, longitudinal, orbit, superpose, transverse, waves } from '../../../../src/core/model/lecture/physics/waves.js'

describe('法拉第电磁感应定律', () => {
  const p = { field: 80, frequency: 0.5 }
  it('单匝线圈 100 cm²，磁场最强时电流为零，磁通过零时电动势最大', () => {
    expect(waves.induction!.duration(p)).toBe(2)
    expect(induction(p, 0)).toEqual({ field: 80, flux: 0.8, emf: 0, current: 0 })
    const mid = induction(p, 0.5)
    expect(mid.flux).toBe(0)
    expect(mid.emf).toBeCloseTo(0.8 * Math.PI, 8) // mV
    expect(mid.current).toBeCloseTo(0.08 * Math.PI, 8) // mA，逆时针
    expect(induction(p, 1.5).current).toBeCloseTo(-mid.current)
    expect(induction({ ...p, field: -80 }, 0.5).current).toBeCloseTo(-mid.current)
  })
  it('恒定磁场和零磁场都没有感应电流', () => {
    for (const t of [0, 0.3, 1, 1.9]) {
      expect(induction({ ...p, frequency: 0 }, t)).toEqual({ field: 80, flux: 0.8, emf: 0, current: 0 })
      expect(induction({ ...p, field: 0 }, t)).toEqual({ field: 0, flux: 0, emf: 0, current: 0 })
    }
  })
  it('用磁通量的中心差分独立校验电动势大小与楞次定律的负号', () => {
    const h = 1e-5
    for (const t of [0.16, 0.25, 0.72, 1.32, 1.94]) {
      const slope = (induction(p, t + h).flux - induction(p, t - h).flux) / (2 * h)
      expect(induction(p, t).emf).toBeCloseTo(-slope, 7)
    }
  })
})

describe('波的传播与叠加', () => {
  it('调过波速和频率后，2 m 处的绳结仍依次经过波峰、平衡位置、波谷', () => {
    for (let frequency = 0.5; frequency <= 2; frequency += 0.25) for (let speed = 2; speed <= 4; speed += 0.5) {
      const p = { amplitude: 20, frequency, speed }
      const end = waves.wave!.duration(p)
      const stops = moments('wave', p, end)
      expect(stops.map(({ key }) => key)).toEqual(['crest', 'quarter', 'trough'])
      stops.forEach(({ t }, i) => {
        expect(t).toBeGreaterThanOrEqual(0)
        expect(t).toBeLessThanOrEqual(end)
        expect(t - stops[0]!.t).toBeCloseTo(i / (4 * frequency))
        const spot = knotPhase(p, t)
        expect(spot.mark).toBe(i)
        expect(spot.crestAt).toBeCloseTo(2 + i * speed / (4 * frequency))
        expect(transverse(p, t).y(spot.crestAt)).toBeCloseTo(20)
        expect(transverse(p, t).y(2)).toBeCloseTo([20, 0, -20][i]!)
      })
    }
  })

  it('波峰以 v 传播，同一质点一个周期后回到原位', () => {
    const p = { amplitude: 15, frequency: 2, speed: 3 }
    const a = transverse(p, 0)
    expect(a.wavelength).toBe(1.5)
    expect(a.y(1.125)).toBeCloseTo(15)
    expect(transverse(p, 0.125).y(1.125 + 3 * 0.125)).toBeCloseTo(15)
    expect(transverse(p, 0.5).y(1.125)).toBeCloseTo(a.y(1.125))
  })

  it('声波最密处的质点经过平衡位置，左右两侧质点相向靠近', () => {
    const p = { frequency: 500, amplitude: 20 }
    const air = longitudinal(p, 0)
    const x = air.wavelength
    expect(x).toBeCloseTo(0.686)
    expect(air.compression(x)).toBeCloseTo(1)
    expect(air.shift(x)).toBeCloseTo(0)
    expect(air.shift(x - x / 4)).toBeCloseTo(20)
    expect(air.shift(x + x / 4)).toBeCloseTo(-20)
    expect(longitudinal(p, 0.001).compression(x)).toBeCloseTo(-1)
  })

  it('振幅同相相加，反相相减，只有等幅反相才完全相消', () => {
    const p = { a: 2, b: 2, phase: 180 }
    expect(superpose({ ...p, phase: 0 }, 0).amplitude).toBeCloseTo(4)
    expect(superpose({ ...p, phase: 90 }, 0).amplitude).toBeCloseTo(Math.sqrt(8))
    expect(superpose({ ...p, b: 1.5 }, 0).amplitude).toBeCloseTo(0.5)
    for (const t of [0, 0.5, 1.5]) {
      const wave = superpose(p, t)
      expect(wave.amplitude).toBeCloseTo(0)
      for (const x of [0, 2, 3.5]) expect(wave.sum(x)).toBeCloseTo(0)
    }
  })
})

describe('凸透镜', () => {
  it('从 2f、焦平面到焦内，依次出现等大倒像、平行光束、放大正像', () => {
    expect(imageOf({ focal: 10, distance: 20 })).toEqual({ v: 20, m: -1 })
    expect(imageOf({ focal: 10, distance: 10 })).toBeNull()
    expect(imageOf({ focal: 10, distance: 5 })).toEqual({ v: -10, m: 2 })
  })

  it('每档物距和焦距，过光心与过焦点的直线都交在像尖', () => {
    for (let u = 5; u <= 50; u += 5) for (const f of [10, 15, 20]) {
      const image = imageOf({ focal: f, distance: u })
      if (image === null) { expect(u).toBe(f); continue }
      expect(image.m).toBeCloseTo(-image.v / u)
      expect(image.m).toBeCloseTo(1 - image.v / f)
    }
    expect(waves.lens!.sample({ focal: 15, distance: 15 }, 0, true).metrics.map(({ value }) => value)).toEqual(['∞', '—'])
  })
})

describe('电场与磁场', () => {
  it('电场按距离平方反比变化，改变试探电荷正负只影响受力', () => {
    const p = { source: 2, radius: 1, probe: 1 }
    const { field, force } = coulomb(p)
    expect(field).toBeCloseTo(17.98)
    expect(coulomb({ ...p, radius: 0.5 }).field).toBeCloseTo(4 * field)
    expect(coulomb({ ...p, probe: -1 })).toEqual({ field, force: -force })
    expect(coulomb({ ...p, source: -2 })).toEqual({ field: -field, force: -force })
    expect(coulomb({ ...p, source: 0 })).toEqual({ field: 0, force: 0 })
    expect(coulomb({ ...p, probe: 0 })).toEqual({ field, force: 0 })
  })

  it('质子向上发射，指向纸外的磁场令它向右偏。反转磁场后轨迹镜像', () => {
    const p = { speed: 100, field: 1 }
    const { period, radius, force } = orbit(p, 0)
    expect(period! * 1e6).toBeCloseTo(65.59, 1)
    expect(radius).toBeCloseTo(1.044, 3)
    expect(force * 1e17).toBeCloseTo(1.602, 3)
    const right = orbit(p, period! / 4)
    expect(right.x).toBeCloseTo(radius!)
    expect(right.y).toBeCloseTo(radius!)
    expect(right.ux).toBeCloseTo(1)
    expect(right.uy).toBeCloseTo(0)
    const left = orbit({ ...p, field: -1 }, period! / 4)
    expect(left.x).toBeCloseTo(-right.x)
    expect(left.y).toBeCloseTo(right.y)
    expect(orbit(p, period!).x).toBeCloseTo(0)
    expect(orbit(p, period!).y).toBeCloseTo(0)
    expect(orbit({ ...p, speed: 200 }, 0).radius).toBeCloseTo(2 * radius!)
    expect(orbit({ ...p, field: 2 }, 0).radius).toBeCloseTo(radius! / 2)
  })

  it('磁场调为零时匀速直线前进，没有圆周运动半径和周期', () => {
    const p = { speed: 200, field: 0 }
    expect(orbit(p, 1e-5)).toMatchObject({ radius: null, period: null, force: 0, x: 0, y: 2 })
    expect(waves.magnetic!.duration(p)).toBeCloseTo(2e-5, 9)
  })
})

it('声波同看 1 m 处的红点、图线、回执，密部经过后 ¼ 周期到最右端', () => {
  for (const frequency of [250, 343, 500, 748.35]) {
    const p = {frequency, amplitude:17}
    const stops = moments('sound',p,3/frequency)
    expect(stops.map(m=>m.key)).toEqual(['dense','right','cycle'])
    stops.forEach(({t},i)=>{
      const v=longitudinal(p,t).shift(1)
      expect(v).toBeCloseTo(i===1?17:0,8)
      expect(studies.sound!.traces![0]!.read(p,t)).toBe(v)
      expect(waves.sound!.sample(p,t,true).metrics.at(-1)!.value).toBe(v)
    })
  }
})
