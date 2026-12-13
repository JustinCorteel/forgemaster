import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { ACHIEVEMENTS } from '../src/data/achievements'
import { BALANCE } from '../src/data/balance'
import { MILESTONES } from '../src/data/milestones'
import { ORDER_CLIENTS } from '../src/data/orders'
import { PRODUCER_MAP, PRODUCERS } from '../src/data/producers'
import {
  GLOBAL_UPGRADES,
  isWorkerUpgrade,
  PRODUCER_UPGRADES,
  UPGRADE_MAP,
  UPGRADES,
  UPGRADES_BY_PRODUCER,
} from '../src/data/upgrades'
import { GameEngine } from '../src/systems/engine'
import { getMaterialRates } from '../src/systems/materials'
import {
  computeClickGain,
  getClickPower,
  getClickProductionShare,
  getProductionPerSecond,
  getRevealedProducerCount,
  getStrikerBonus,
} from '../src/systems/production'
import { createInitialState, createMemoryStorage } from '../src/systems/saveSystem'
import { getProducerUpgradeTrack, getUpgradeShelf, isWideEffect, shortEffect } from '../src/systems/upgrades'

const T0 = 1_700_000_000_000
const STRIKER = PRODUCER_MAP.striker

function makeEngine() {
  const clock = { t: T0 }
  const engine = new GameEngine({
    storage: createMemoryStorage(),
    now: () => clock.t,
    random: () => 0.5,
    attachToDocument: false,
  })
  return { engine, clock }
}

describe('workers', () => {
  it('Striker comes first, before the Apprentice, and produces nothing on its own', () => {
    expect(PRODUCERS[0].id).toBe('striker')
    expect(PRODUCERS[1].id).toBe('apprentice')
    expect(STRIKER.baseCost).toBeLessThan(PRODUCER_MAP.apprentice.baseCost)
    expect(getProductionPerSecond({ striker: 40 }, [])).toBe(0)
  })

  it('prices keep rising with every new worker', () => {
    for (let i = 1; i < PRODUCERS.length; i++) {
      expect(PRODUCERS[i].baseCost).toBeGreaterThan(PRODUCERS[i - 1].baseCost)
    }
    expect(PRODUCERS.length).toBeGreaterThanOrEqual(14)
  })

  it('Strikers add a flat amount to every strike, doubled by their own upgrades only', () => {
    const k = STRIKER.clickBonus!
    expect(getStrikerBonus({ striker: 10 }, [])).toBeCloseTo(10 * k)
    expect(getStrikerBonus({ striker: 10 }, ['striker_sledges'])).toBeCloseTo(20 * k)
    expect(getStrikerBonus({ striker: 10 }, ['striker_sledges', 'striker_rhythm'])).toBeCloseTo(40 * k)
    // Click upgrades and the Hammer multiply your own blow, not the Strikers'.
    expect(getClickPower(['steel_hammer'], { hammer: 1 }, { striker: 10 })).toBeCloseTo(
      getClickPower(['steel_hammer'], { hammer: 1 }) + 10 * k,
    )
    // Production upgrades don't touch them either.
    expect(getStrikerBonus({ striker: 10 }, ['powerful_bellows', 'master_artisan'])).toBeCloseTo(10 * k)
  })

  it('the combo and events still multiply the Strikers', () => {
    const clickPower = getClickPower([], {}, { striker: 20 })
    const gain = computeClickGain({ clickPower, productionPerSecond: 0, productionShare: 0, comboMultiplier: 1.5, temporaryMultiplier: 10 })
    expect(gain).toBeCloseTo((1 + 20 * STRIKER.clickBonus!) * 15)
  })

  it('buying Strikers raises the strike in the engine', () => {
    const { engine, clock } = makeEngine()
    while (engine.debugState.ingots < STRIKER.baseCost) {
      clock.t += 3000 // no combo
      engine.click()
    }
    expect(engine.buyProducer('striker', 1)).toBe(true)
    expect(engine.debugState.clickPower).toBeCloseTo(1 + STRIKER.clickBonus!)
    clock.t += 3000
    expect(engine.click().gain).toBeCloseTo(1 + STRIKER.clickBonus!)
  })

  it('only the first two workers show at the start; the others appear as production grows', () => {
    const state = createInitialState(0)
    expect(getRevealedProducerCount(state)).toBe(2)
    const third = PRODUCERS[2]
    const almost = third.baseCost * BALANCE.producerRevealShare - 1
    expect(getRevealedProducerCount({ ...state, totalProduced: almost })).toBe(2)
    expect(getRevealedProducerCount({ ...state, totalProduced: almost + 1 })).toBe(3)
    // Owning a worker always shows it (and everything before it).
    expect(getRevealedProducerCount({ ...state, producers: { forge_golem: 1 } })).toBe(
      PRODUCERS.findIndex((p) => p.id === 'forge_golem') + 1,
    )
  })
})

describe('worker upgrades', () => {
  const tiers = BALANCE.producerUpgrades.tiers.map((t) => t.owned)

  it('every worker has six, revealed at 5, 25, 50, 100, 125 and 150 owned, each pricier than the last', () => {
    expect(tiers).toEqual([5, 25, 50, 100, 125, 150])
    for (const p of PRODUCERS) {
      const list = UPGRADES_BY_PRODUCER[p.id]
      expect(list, p.id).toHaveLength(6)
      list.forEach((u, i) => {
        expect(u.unlock).toEqual({ type: 'producerOwned', producerId: p.id, value: tiers[i] })
        if (i > 0) expect(u.cost).toBeGreaterThan(list[i - 1].cost)
      })
      // The first tier always doubles the worker: an easy first goal.
      expect(list[0].effect).toEqual({ type: 'producerMultiplier', producerId: p.id, value: 2 })
    }
    expect(PRODUCER_UPGRADES).toHaveLength(PRODUCERS.length * 6)
  })

  it('tiers are not all ×2: own boosts grow, and every worker has a forge-wide reward at 100+', () => {
    const own = new Set<number>()
    for (const p of PRODUCERS) {
      const list = UPGRADES_BY_PRODUCER[p.id]
      for (const u of list) if (u.effect.type === 'producerMultiplier') own.add(u.effect.value)
      const late = list.filter((u) => u.unlock.type === 'producerOwned' && u.unlock.value >= 100)
      expect(late.some((u) => isWideEffect(u.effect)), p.id).toBe(true)
    }
    expect([...own].sort((a, b) => a - b)).toEqual(expect.arrayContaining([2, 3, 5]))
    expect(Math.max(...own)).toBeGreaterThanOrEqual(10)
  })

  it('ids are unique and the 0.2 ids are kept', () => {
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length)
    for (const id of ['eager_apprentices', 'quality_tools', 'optimized_combustion', 'twin_pistons', 'production_line', 'renowned_masters', 'incandescent_core', 'ancient_magic']) {
      expect(UPGRADE_MAP[id]?.unlock).toMatchObject({ value: 5 })
    }
  })

  it('own tiers multiply their worker; wide tiers lift the whole forge', () => {
    const producers = { mechanical_hammer: 200, apprentice: 10 }
    const ids = UPGRADES_BY_PRODUCER.mechanical_hammer.map((u) => u.id)
    const hammer = 200 * PRODUCER_MAP.mechanical_hammer.baseProduction
    const apprentices = 10 * PRODUCER_MAP.apprentice.baseProduction
    // ×2 ×2 ×3 ×5 on the hammers, then Perpetual Motion: everything ×1.3.
    expect(getProductionPerSecond(producers, ids)).toBeCloseTo((hammer * 60 + apprentices) * 1.3)
    // Clockwork Governors: your blow ×1.5.
    expect(getClickPower(['hammer_governors'], {})).toBeCloseTo(1.5)
    // Thunder Crew: strikes add 1% of production.
    expect(getClickProductionShare(['striker_thunder'], {})).toBeCloseTo(0.01)
  })

  it('pushing the Apprentice to 150 pays off for the whole forge', () => {
    const producers = { blacksmith: 50 }
    const base = getProductionPerSecond(producers, [])
    const legacy = ['apprentice_school', 'apprentice_masters', 'apprentice_legacy']
    // v0.11.0: ×1.25, ×1.4, ×2 (they were ×1.1, ×1.2, ×1.5: not worth the push).
    expect(getProductionPerSecond(producers, legacy)).toBeCloseTo(base * 1.25 * 1.4 * 2)
  })

  it('material tiers raise what a worker makes, not its iron', () => {
    const state = { ...createInitialState(0), producers: { improved_furnace: 10 }, totalProduced: 1e6, mine: deepMine() }
    const copper = getMaterialRates(state).copper
    expect(getMaterialRates({ ...state, purchasedUpgrades: ['furnace_chimneys'] }).copper).toBeCloseTo(copper * 3)
    expect(getProductionPerSecond(state.producers, ['furnace_chimneys'])).toBeCloseTo(getProductionPerSecond(state.producers, []))
  })

  it('short labels fit on a chip', () => {
    expect(shortEffect(UPGRADE_MAP.eager_apprentices.effect)).toBe('×2')
    expect(shortEffect(UPGRADE_MAP.apprentice_school.effect)).toBe('All ×1.25')
    expect(shortEffect(UPGRADE_MAP.hammer_governors.effect)).toBe('Strike ×1.5')
    expect(shortEffect(UPGRADE_MAP.furnace_chimneys.effect)).toBe('Copper ×3')
  })

  it('the track under a card shows owned, available and locked tiers', () => {
    const state = {
      ...createInitialState(0),
      producers: { blacksmith: 30 },
      purchasedUpgrades: ['quality_tools'],
    }
    const track = getProducerUpgradeTrack('blacksmith', state)
    expect(track.tiers.map((t) => t.status)).toEqual(['owned', 'available', 'locked', 'locked', 'locked', 'locked'])
    expect(track.available?.id).toBe('blacksmith_anvils')
    expect(track.nextLocked?.owned).toBe(50)
  })

  it('the bottom strip only holds global upgrades', () => {
    const state = { ...createInitialState(0), producers: { apprentice: 200 }, totalProduced: 1e15 }
    const shelf = getUpgradeShelf(state)
    expect(shelf.available.length).toBe(GLOBAL_UPGRADES.length)
    expect(shelf.available.some(isWorkerUpgrade)).toBe(false)
  })

  it('can be bought from the engine', () => {
    const { engine } = makeEngine()
    const s = engine.debugState as { ingots: number; totalProduced: number; producers: Record<string, number> }
    s.producers = { apprentice: 5 }
    s.ingots = 1e6
    s.totalProduced = 1e6
    expect(engine.buyUpgrade('eager_apprentices')).toBe(true)
    expect(engine.buyUpgrade('apprentice_aprons')).toBe(false) // needs 25 apprentices
    expect(engine.debugState.productionPerSecond).toBeCloseTo(5 * PRODUCER_MAP.apprentice.baseProduction * 2)
  })
})

describe('progression', () => {
  it('Coal is gone: Iron leads straight to Copper', () => {
    expect(MILESTONES.some((m) => m.id === 'coal')).toBe(false)
    expect(MILESTONES[0].id).toBe('iron')
    expect(MILESTONES[1].id).toBe('copper')
    MILESTONES.forEach((m, i) => {
      expect(m.level).toBe(i + 1)
      if (i > 0) expect(m.threshold).toBeGreaterThan(MILESTONES[i - 1].threshold)
    })
  })

  it('materials and achievements follow the longer game', () => {
    expect(MILESTONES[MILESTONES.length - 1].threshold).toBeGreaterThanOrEqual(1e12)
    expect(ACHIEVEMENTS.some((a) => a.condition.type === 'totalProduced' && a.condition.value >= 1e12)).toBe(true)
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
  })

  it('armory orders cost a fraction of the time between two customers', () => {
    const between = BALANCE.armory.reputationSeconds
    for (const c of ORDER_CLIENTS) expect(c.productionMinutes * 60).toBeLessThan(between / 2)
  })
})
