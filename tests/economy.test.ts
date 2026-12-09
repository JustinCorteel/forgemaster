import { describe, expect, it } from 'vitest'
import { PRODUCER_MAP } from '../src/data/producers'
import { getComboCount, getComboMultiplier, registerComboClick } from '../src/systems/combo'
import { getBulkPrice, getMaxAffordable, getPurchaseQuote, getUnitPrice } from '../src/systems/economy'
import { computeOfflineGain, mergeOfflineReports, offlineCapLeft, slowCapLeft } from '../src/systems/offline'
import { formatDuration } from '../src/utils/format'
import { computeClickGain, getClickPower, getProductionPerSecond } from '../src/systems/production'
import { aggregateEffects, describeReveal, getUpgradeShelf, isUpgradeUnlocked } from '../src/systems/upgrades'
import { UPGRADE_MAP } from '../src/data/upgrades'
import { BALANCE } from '../src/data/balance'

const rate = (id: string) => PRODUCER_MAP[id].baseProduction
import { createInitialState } from '../src/systems/saveSystem'

describe('producer prices', () => {
  it('follows ceil(BaseCost × 1.15^n)', () => {
    expect(getUnitPrice(15, 0)).toBe(15)
    expect(getUnitPrice(15, 1)).toBe(18) // 17.25
    expect(getUnitPrice(15, 2)).toBe(20) // 19.8375
    expect(getUnitPrice(100, 1)).toBe(115)
    expect(getUnitPrice(1_500_000, 0)).toBe(1_500_000)
    for (let n = 0; n < 60; n++) {
      expect(getUnitPrice(2500, n)).toBe(Math.ceil(2500 * 1.15 ** n - 1e-6))
    }
  })

  it('bulk price is the sum of unit prices', () => {
    let expected = 0
    for (let i = 0; i < 10; i++) expected += getUnitPrice(15, 3 + i)
    expect(getBulkPrice(15, 3, 10)).toBe(expected)
  })

  it('max affordable never exceeds the budget and is maximal', () => {
    for (const budget of [0, 14, 15, 32, 33, 1000, 123_456]) {
      const { quantity, cost } = getMaxAffordable(15, 0, budget)
      expect(cost).toBeLessThanOrEqual(budget)
      expect(cost).toBe(getBulkPrice(15, 0, quantity))
      expect(getBulkPrice(15, 0, quantity + 1)).toBeGreaterThan(budget)
    }
  })

  it('quotes x1 / x10 / MAX', () => {
    const def = PRODUCER_MAP.apprentice
    expect(getPurchaseQuote(def, 0, 14, 1)).toEqual({ quantity: 1, cost: 15, affordable: false })
    expect(getPurchaseQuote(def, 0, 15, 1)).toEqual({ quantity: 1, cost: 15, affordable: true })
    const ten = getPurchaseQuote(def, 0, 10_000, 10)
    expect(ten.quantity).toBe(10)
    expect(ten.cost).toBe(getBulkPrice(15, 0, 10))
    expect(getPurchaseQuote(def, 0, 10, 'max')).toEqual({ quantity: 0, cost: 15, affordable: false })
    expect(getPurchaseQuote(def, 0, 33, 'max')).toEqual({ quantity: 2, cost: 33, affordable: true })
  })
})

describe('production and multipliers', () => {
  it('sums owned × base × multipliers', () => {
    const producers = { apprentice: 10, blacksmith: 2, improved_furnace: 1 }
    const base = 10 * rate('apprentice') + 2 * rate('blacksmith') + rate('improved_furnace')
    expect(getProductionPerSecond(producers, [])).toBeCloseTo(base)
    expect(getProductionPerSecond(producers, ['powerful_bellows'])).toBeCloseTo(base * 1.5)
    expect(getProductionPerSecond(producers, ['powerful_bellows', 'master_artisan'])).toBeCloseTo(base * 3)
  })

  it('click upgrades stack multiplicatively', () => {
    expect(getClickPower([])).toBe(1)
    expect(getClickPower(['steel_hammer'])).toBe(2)
    expect(getClickPower(['steel_hammer', 'blacksmith_technique', 'double_strike'])).toBe(8)
    expect(getClickPower(['steel_hammer', 'blacksmith_technique', 'double_strike', 'runic_anvil'])).toBe(40)
    // Duplicate ids are ignored by the save validator; aggregation itself is pure.
    expect(aggregateEffects(['unknown_upgrade']).click).toBe(1)
  })

  it('click gain applies combo and temporary multipliers', () => {
    const base = { clickPower: 8, productionPerSecond: 1000, productionShare: 0, criticalMultiplier: 1 }
    expect(computeClickGain({ ...base, comboMultiplier: 1, temporaryMultiplier: 1 })).toBe(8)
    expect(computeClickGain({ ...base, comboMultiplier: 1.25, temporaryMultiplier: 1 })).toBe(10)
    expect(computeClickGain({ ...base, comboMultiplier: 1.5, temporaryMultiplier: 10 })).toBe(120)
    expect(computeClickGain({ ...base, productionShare: 0.02, comboMultiplier: 1, temporaryMultiplier: 1 })).toBe(28)
  })
})

describe('producer upgrades', () => {
  it('double only their own producer and stack with global multipliers', () => {
    const producers = { apprentice: 10, blacksmith: 2 }
    const app = 10 * rate('apprentice')
    const smith = 2 * rate('blacksmith')
    expect(getProductionPerSecond(producers, ['eager_apprentices'])).toBeCloseTo(app * 2 + smith)
    expect(getProductionPerSecond(producers, ['eager_apprentices', 'powerful_bellows'])).toBeCloseTo((app * 2 + smith) * 1.5)
    expect(getProductionPerSecond(producers, ['quality_tools', 'master_artisan'])).toBeCloseTo((app + smith * 2) * 2)
  })

  it('the first one is revealed at 5 owned and costs a multiple of the base price', () => {
    const [first] = BALANCE.producerUpgrades.tiers
    const def = UPGRADE_MAP.quality_tools
    expect(def.cost).toBe(100 * first.costMultiple)
    const state = createInitialState(0)
    expect(isUpgradeUnlocked(def, { ...state, producers: { blacksmith: 4 } })).toBe(false)
    expect(isUpgradeUnlocked(def, { ...state, producers: { blacksmith: 5 } })).toBe(true)
    expect(UPGRADE_MAP.ancient_magic.cost).toBe(1_500_000 * first.costMultiple)
  })

  it('stay out of the bottom strip, whose hint points to the closest global upgrade', () => {
    const state = { ...createInitialState(0), totalProduced: 10, producers: { apprentice: 4 } }
    const shelf = getUpgradeShelf(state)
    expect([...shelf.available, ...shelf.purchased, shelf.next].some((u) => u?.effect.type === 'producerMultiplier')).toBe(false)
    const next = shelf.next!
    expect(next.id).toBe('steel_hammer')
    expect(describeReveal(next.unlock, state)).toBe(`Revealed at ${next.unlock.type === 'totalProduced' ? next.unlock.value : 0} ingots produced.`)
    expect(describeReveal(UPGRADE_MAP.eager_apprentices.unlock, state)).toBe('Revealed when you own 5 Apprentices (4 so far).')
  })
})

describe('combo', () => {
  it('reaches tiers at 25 and 50 clicks', () => {
    let combo = { count: 0, lastClickAt: 0 }
    for (let i = 1; i <= 50; i++) {
      combo = registerComboClick(combo, i * 100)
      if (i === 24) expect(getComboMultiplier(combo.count)).toBe(1)
      if (i === 25) expect(getComboMultiplier(combo.count)).toBe(1.25)
      if (i === 49) expect(getComboMultiplier(combo.count)).toBe(1.25)
    }
    expect(getComboMultiplier(combo.count)).toBe(1.5)
  })

  it('holds for 2 seconds, then drains', () => {
    const combo = { count: 30, lastClickAt: 1000 }
    expect(getComboCount(combo, 3000)).toBe(30)
    expect(getComboCount(combo, 3500)).toBe(24) // 0.5 s × 12/s
    expect(getComboCount(combo, 60_000)).toBe(0)
  })
})

describe('offline', () => {
  const LIMIT = BALANCE.offline.maxSeconds
  const SLOW = BALANCE.offline.slowSeconds
  /** What the low fires pay for `s` seconds at 100 ingots/s (v0.10). */
  const low = (s: number) => 100 * s * BALANCE.offline.slowEfficiency

  it('gives 50% of production for 2 hours, then 15% for up to 8 hours more', () => {
    expect(LIMIT).toBe(2 * 3600)
    expect(SLOW).toBe(8 * 3600)
    expect(computeOfflineGain(100, 3600).gain).toBe(180_000) // example from the brief
    const night = computeOfflineGain(100, 8 * 3600)
    expect(night.secondsCounted).toBe(LIMIT)
    expect(night.slowSeconds).toBe(6 * 3600)
    expect(night.gain).toBeCloseTo(100 * LIMIT * 0.5 + low(6 * 3600))
    expect(computeOfflineGain(100, -50).gain).toBe(0)
    expect(computeOfflineGain(Number.NaN, 100).gain).toBe(0)
  })

  it('two days away pay exactly what the end of the low fires pays', () => {
    const twoDays = computeOfflineGain(100, 2 * 86_400)
    expect(twoDays.secondsAway).toBe(2 * 86_400)
    expect(twoDays.secondsCounted).toBe(LIMIT)
    expect(twoDays.slowSeconds).toBe(SLOW)
    expect(twoDays.gain).toBe(computeOfflineGain(100, LIMIT + SLOW).gain)
  })

  it('a reduced cap is used for back-to-back absences, never a larger one', () => {
    const first = computeOfflineGain(100, 1.5 * 3600)
    const second = computeOfflineGain(100, 3 * 3600, offlineCapLeft(first), slowCapLeft(first))
    expect(second.secondsCounted).toBe(LIMIT - 1.5 * 3600)
    expect(second.slowSeconds).toBe(2.5 * 3600)
    const merged = mergeOfflineReports(first, second)
    expect(merged.secondsAway).toBe(4.5 * 3600)
    expect(merged.secondsCounted).toBe(LIMIT)
    expect(merged.slowSeconds).toBe(2.5 * 3600)
    expect(merged.gain).toBeCloseTo(100 * LIMIT * 0.5 + low(2.5 * 3600))
    const third = computeOfflineGain(100, 9 * 3600, offlineCapLeft(merged), slowCapLeft(merged))
    expect(third.slowSeconds).toBe(SLOW - 2.5 * 3600) // the low fires are shared too
    expect(computeOfflineGain(100, 3600, 99 * 3600).secondsCounted).toBe(3600)
    expect(computeOfflineGain(100, 99 * 3600, 5 * 3600).secondsCounted).toBe(5 * 3600) // Old Tom's longer limit
    expect(computeOfflineGain(100, 3600, -5, -5).gain).toBe(0)
  })

  it('long absences read in days, numbers stay with their unit', () => {
    const plain = (s: string) => s.replace(/\u00a0/g, ' ')
    expect(plain(formatDuration(2 * 86_400 + 4 * 3600 + 59))).toBe('2 d 4 h')
    expect(plain(formatDuration(86_400))).toBe('1 d')
    expect(formatDuration(7200)).toBe('2\u00a0h')
  })
})
