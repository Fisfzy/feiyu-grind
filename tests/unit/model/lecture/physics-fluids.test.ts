import { describe, expect, it } from 'vitest'

import { buoyancyAt, fluids, gasAt, heatAt, phaseAt, pressureAt, tank } from '../../../../src/core/model/lecture/physics/fluids.js'

describe('Buoyancy in a wide tank', () => {
  const end = fluids.buoyancy!.duration({})

  it('releases a fully submerged 1 L block, then displaces 0.60 L at equilibrium', () => {
    const start = buoyancyAt({}, 0)
    expect(start.depth).toBe(tank.start)
    expect(start.displaced).toBe(1)
    expect(start.lift).toBeCloseTo(9.8)
    expect(start.weight).toBeCloseTo(5.88)
    const rising = buoyancyAt({}, .2)
    expect(rising.speed).toBeLessThan(0)
    expect(rising.resistance).toBeLessThan(0)
    expect(rising.displaced).toBeLessThan(start.displaced)
    expect(rising.weight).toBe(start.weight)
    const final = buoyancyAt({}, end)
    expect(final.displaced).toBeCloseTo(.6)
    expect(final.depth).toBeCloseTo(.01)
    expect(final.lift).toBeCloseTo(5.88)
    expect(final.support).toBe(0)
    expect(final.resting).toBe(false)
    expect(buoyancyAt({}, .2)).toEqual(rising)
  })

  it('does not move at equal density, even for a larger block', () => {
    for (const t of [0, .08, 1, end]) {
      const s = buoyancyAt({ density: 850, fluid: 850, volume: 2 }, t)
      expect(s.speed).toBe(0)
      expect(s.depth).toBe(tank.start)
      expect(s.lift).toBeCloseTo(16.66)
      expect(s.weight).toBeCloseTo(s.lift)
      expect(s.support).toBe(0)
    }
  })

  it('opposes sinking with drag in motion and with support only on contact', () => {
    const p = { density: 1400 }
    const falling = buoyancyAt(p, .1)
    expect(falling.speed).toBeGreaterThan(0)
    expect(falling.resistance).toBeGreaterThan(0)
    expect(falling.support).toBe(0)
    const final = buoyancyAt(p, end)
    expect(final.resting).toBe(true)
    expect(final.depth + tank.height / 2).toBeCloseTo(tank.bottom)
    expect(final.weight).toBeCloseTo(13.72)
    expect(final.lift).toBeCloseTo(9.8)
    expect(final.support).toBeCloseTo(3.92)
    expect(final.resistance).toBeCloseTo(0)
  })

  it('rests with zero net force at every selectable density pair, even near neutral', () => {
    for (let density = 300; density <= 1800; density += 50) {
      for (let fluid = 800; fluid <= 1300; fluid += 50) {
        const p = { density, fluid, volume: density % 100 ? .5 : 2 }
        const s = buoyancyAt(p, fluids.buoyancy!.duration(p))
        expect(s.ratio).toBeCloseTo(Math.min(1, density / fluid), 9)
        expect(s.displaced).toBeCloseTo(p.volume * s.ratio, 9)
        expect(s.speed).toBe(0)
        expect(s.weight - s.lift - s.support).toBeCloseTo(0, 9)
        expect(s.resting).toBe(density > fluid)
      }
    }
  })
})

describe('Hydrostatic pressure', () => {
  it('reads zero gauge pressure but atmospheric absolute pressure at the surface', () => {
    expect(pressureAt({}, 0).gauge).toBe(0)
    expect(pressureAt({ depth: 0 }, 3).absolute).toBe(101.325)
  })

  it('tracks actual probe depth and fluid density, reporting kPa', () => {
    expect(pressureAt({}, 1.5).depth).toBeCloseTo(1.5)
    expect(pressureAt({}, 3).gauge).toBeCloseTo(29.4)
    const bottom = pressureAt({ fluid: 1300, depth: 10 }, 3)
    expect(bottom.gauge).toBeCloseTo(127.4)
    expect(bottom.absolute).toBeCloseTo(228.725)
  })
})

describe('Conduction across a wall', () => {
  it('approaches 50 °C and transfers 25.08 kJ between 200 g portions', () => {
    const start = heatAt({}, 0)
    expect(start.left).toBe(80)
    expect(start.right).toBe(20)
    expect(start.heat).toBe(0)
    expect(heatAt({}, start.tau).difference).toBeCloseTo(60 / Math.E)
    const final = heatAt({}, fluids.heat!.duration({}))
    expect(final.left).toBeCloseTo(50, 3)
    expect(final.right).toBeCloseTo(50, 3)
    expect(final.heat).toBeCloseTo(25.08, 3)
  })

  it('conserves energy at every instant even with unequal masses', () => {
    const p = { mass: 100 }
    for (const t of [0, 1, 30, fluids.heat!.duration(p)]) {
      const s = heatAt(p, t)
      expect(s.equilibrium).toBeCloseTo(40)
      expect(s.left).toBeGreaterThanOrEqual(s.right)
      expect(.1 * 4.18 * (80 - s.left)).toBeCloseTo(s.heat, 9)
      expect(.2 * 4.18 * (s.right - 20)).toBeCloseTo(s.heat, 9)
    }
  })
})

describe('Ideal gas at 0.20 mol', () => {
  it('scales pressure inversely with volume and directly with kelvin temperature', () => {
    const initial = gasAt({ volume: 8 })
    expect(initial.absolute * 8).toBeCloseTo(.2 * 8.314462618 * 300)
    expect(gasAt({ volume: 4 }).absolute).toBeCloseTo(2 * initial.absolute)
    const hot = gasAt({ volume: 8, temperature: 600 })
    expect(hot.absolute).toBeCloseTo(2 * initial.absolute)
    expect(hot.rate).toBeCloseTo(Math.SQRT2)
  })
})

it('ends with the same displayed temperatures even near a rounding boundary', () => {
  const p = { hot: 95, cold: 5, mass: 275 }
  const model = fluids.heat!
  const { left, right, equilibrium } = heatAt(p, model.duration(p))
  expect(left.toFixed(2)).toBe(equilibrium.toFixed(2))
  expect(right.toFixed(2)).toBe(equilibrium.toFixed(2))
})

describe('Heating pure ice to saturated water vapour at one atmosphere', () => {
  it('hits all four transitions at the specified energy inputs', () => {
    expect(phaseAt({}, 0)).toMatchObject({ temperature: -20, ice: 200, liquid: 0, vapour: 0, stage: 'ice' })
    expect(phaseAt({}, 8.4)).toMatchObject({ temperature: 0, ice: 200, stage: 'melting' })
    expect(phaseAt({}, 75.2)).toMatchObject({ temperature: 0, liquid: 200, stage: 'water' })
    expect(phaseAt({}, 158.8)).toMatchObject({ temperature: 100, liquid: 200, stage: 'boiling' })
    expect(phaseAt({}, 610)).toMatchObject({ temperature: 100, ice: 0, liquid: 0, vapour: 200, stage: 'vapour', heat: 610 })
    expect(phaseAt({}, 900)).toEqual(phaseAt({}, 610))
  })

  it('heats linearly off the plateaus and changes mass at constant temperature on them', () => {
    expect(phaseAt({}, 4.2).temperature).toBeCloseTo(-10)
    const melting = phaseAt({}, 41.8)
    expect(melting.temperature).toBe(0)
    expect(melting.ice).toBeCloseTo(100)
    expect(melting.liquid).toBeCloseTo(100)
    expect(phaseAt({}, 117).temperature).toBeCloseTo(50)
    const boiling = phaseAt({}, 384.4)
    expect(boiling.temperature).toBe(100)
    expect(boiling.liquid).toBeCloseTo(100)
    expect(boiling.vapour).toBeCloseTo(100)
  })

  it('scales time with mass over power and accounts for every gram and joule', () => {
    for (const p of [{ mass: 100, power: 2000 }, { mass: 500, power: 200 }, { mass: 350, power: 1300 }]) {
      const duration = fluids.phase!.duration(p)
      expect(duration).toBeCloseTo(p.mass * 3050 / p.power)
      for (let step = 0; step <= 100; step++) {
        const s = phaseAt(p, duration * step / 100)
        expect(s.ice + s.liquid + s.vapour).toBeCloseTo(p.mass)
        const sensible = p.mass * (2.10 * (20 + Math.min(s.temperature, 0)) + 4.18 * Math.max(0, s.temperature))
        const latent = 334 * (p.mass - s.ice) + 2256 * s.vapour
        expect(s.heat * 1000).toBeCloseTo(sensible + latent, 6)
      }
      expect(phaseAt(p, duration).vapour).toBe(p.mass)
    }
  })
})
