import { describe, expect, it } from 'vitest'
import { EDGE, FLIGHT, GAP, placeFloat } from '../src/components/floatPlacement'
import { EMPTY_COMBO, getComboMultiplier, getComboView, registerComboClick } from '../src/systems/combo'
import { formatSteadyCompact } from '../src/utils/format'

const PHONE_STAGE = { w: 377, h: 232 }

describe('combo meter shows what the tiers pay (v0.7.2)', () => {
  it('without bellows the tiers read +25% and +50%', () => {
    const view = getComboView(EMPTY_COMBO, 0)
    expect(view.tiers.map((t) => [t.threshold, t.bonus])).toEqual([
      [25, 0.25],
      [50, 0.5],
    ])
  })

  it('the bellows bonus is added to every tier, matching the multiplier actually paid', () => {
    const mods = { graceMs: 0, bonus: 0.4 }
    let combo = EMPTY_COMBO
    for (let i = 0; i < 50; i++) combo = registerComboClick(combo, i * 100, mods)
    const view = getComboView(combo, 50 * 100, mods)
    expect(view.tiers[0].bonus).toBeCloseTo(0.65)
    expect(view.tiers[1].bonus).toBeCloseTo(0.9)
    expect(view.multiplier).toBeCloseTo(1 + view.tiers[1].bonus)
    expect(getComboMultiplier(25, mods)).toBeCloseTo(1 + view.tiers[0].bonus)
  })
})

describe('floating texts stay inside the forge (v0.7.2)', () => {
  it('a banner asked for left of the stage is pulled back in', () => {
    const box = placeFloat({ x: 85, y: 14 }, { w: 215, h: 30 }, FLIGHT.ring, PHONE_STAGE)
    expect(box.x - box.w / 2).toBeGreaterThanOrEqual(EDGE - 0.01)
    expect(box.x + box.w / 2).toBeLessThanOrEqual(PHONE_STAGE.w - EDGE + 0.01)
    // Its rise stays on screen too.
    expect(box.y - box.h / 2 - FLIGHT.ring.rise).toBeGreaterThanOrEqual(EDGE - 0.01)
  })

  it('a strike at the far right edge keeps its number readable', () => {
    const box = placeFloat({ x: 376, y: 120 }, { w: 90, h: 28 }, FLIGHT.hot, PHONE_STAGE)
    expect(box.x + box.w / 2).toBeLessThanOrEqual(PHONE_STAGE.w - EDGE + 0.01)
  })

  it('a text wider than the forge is centred', () => {
    const box = placeFloat({ x: 30, y: 120 }, { w: 500, h: 40 }, FLIGHT.starfall, PHONE_STAGE)
    expect(box.x).toBe(PHONE_STAGE.w / 2)
  })

  it('a text that already fits is left where it was asked', () => {
    const box = placeFloat({ x: 190, y: 150 }, { w: 60, h: 24 }, FLIGHT.normal, PHONE_STAGE)
    expect([box.x, box.y]).toEqual([190, 150])
  })

  it('Rings true! steps below the combo tier banner of the same strike', () => {
    const tier = placeFloat({ x: 200, y: -36 }, { w: 170, h: 38 }, FLIGHT.tier, PHONE_STAGE)
    const ring = placeFloat({ x: 90, y: 14 }, { w: 215, h: 30 }, FLIGHT.ring, PHONE_STAGE, [tier])
    expect(ring.y - ring.h / 2).toBeGreaterThanOrEqual(tier.y + tier.h / 2 + GAP - 0.01)
    expect(ring.y + ring.h / 2).toBeLessThanOrEqual(PHONE_STAGE.h - EDGE + 0.01)
  })

  it('the small numbers of each strike do not move for banners', () => {
    const tier = placeFloat({ x: 190, y: 60 }, { w: 170, h: 38 }, FLIGHT.tier, PHONE_STAGE)
    const number = placeFloat({ x: 190, y: 80 }, { w: 60, h: 24 }, FLIGHT.normal, PHONE_STAGE, [tier])
    expect(number.y).toBe(80)
  })
})

describe('materials keep their width as they grow (v0.7.2)', () => {
  it('keeps the trailing zeros across each threshold', () => {
    expect(formatSteadyCompact(9_999)).toBe('9,999')
    expect(formatSteadyCompact(10_000)).toBe('10.00K')
    expect(formatSteadyCompact(99_950)).toBe('99.95K')
    expect(formatSteadyCompact(100_000)).toBe('100.0K')
    expect(formatSteadyCompact(1_000_000)).toBe('1.00M')
    expect(formatSteadyCompact(12_000_000)).toBe('12.00M')
  })

  it('never rounds up what you own', () => {
    expect(formatSteadyCompact(47_689)).toBe('47.68K')
    expect(formatSteadyCompact(999_999)).toBe('999.9K')
  })
})
