import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { BALANCE } from '../src/data/balance'
import { HAMMER, RUNE_MAP, RUNE_MAX_LEVEL } from '../src/data/hammer'
import { GLOBAL_UPGRADES } from '../src/data/upgrades'
import { GameEngine } from '../src/systems/engine'
import {
  createHammer,
  getActiveRunes,
  getRuneBlocker,
  getRuneLevel,
  getRuneUpgradeBlocker,
  getRuneUpgradeCost,
  getRuneValue,
  getSocketCount,
  getWeightCost,
  getWeightShare,
  migrateResonance,
} from '../src/systems/hammer'
import { getClickProductionShare } from '../src/systems/production'
import { createInitialState, createMemoryStorage, parseSave, serializeState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

// v0.9.1: the hammer's weight and runes.

const T0 = 1_700_000_000_000

function makeEngine(storage = createMemoryStorage(), start = T0, random: () => number = () => 0.5) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState

/** A forge in the middle game: workers, copper and steel found, a hammer with two sockets. */
function midGame(engine: GameEngine, head = 4) {
  const s = live(engine)
  s.producers = { apprentice: 40, blacksmith: 20, improved_furnace: 20, industrial_workshop: 5 }
  s.totalProduced = 2e6
  s.ingots = 1e6
  s.tools = { hammer: head }
  s.materials = { copper: 5000, steel: 2000, gold: 500 }
  s.mine = deepMine() // v0.12: copper and steel are found in the mine
  engine.buyProducer('apprentice', 1) // recalculates production and material rates
}

/** Strikes in a quick burst (the combo holds between them). */
function strike(engine: GameEngine, clock: { t: number }, n: number) {
  let last = null
  for (let i = 0; i < n; i++) {
    clock.t += 50
    last = engine.click()
  }
  return last!
}

describe('the weight', () => {
  it('costs more each level and adds half a percent of production to every strike', () => {
    expect(getWeightCost(1)).toBe(HAMMER.weight.base)
    expect(getWeightCost(2)).toBeGreaterThan(getWeightCost(1) * 2)
    expect(getWeightShare(4)).toBeCloseTo(0.02)
    expect(getClickProductionShare([], {}, 0, 4)).toBeCloseTo(0.02)
  })

  it('replaces the Resonance upgrades', () => {
    expect(GLOBAL_UPGRADES.some((u) => u.effect.type === 'clickProductionShare')).toBe(false)
  })

  it('is bought with ingots and makes every strike bigger', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    clock.t += 3000 // no combo
    engine.tick(clock.t)
    const before = engine.getSnapshot().strikeValue
    const ingots = live(engine).ingots
    expect(engine.buyWeight()).toBe(true)
    expect(live(engine).hammer.weight).toBe(1)
    expect(live(engine).ingots).toBeCloseTo(ingots - getWeightCost(1))
    const pps = live(engine).productionPerSecond
    expect(engine.getSnapshot().strikeValue - before).toBeCloseTo(pps * HAMMER.weight.perLevel)
  })

  it('needs the ingots', () => {
    const { engine } = makeEngine()
    expect(engine.buyWeight()).toBe(false)
  })
})

describe('sockets and runes', () => {
  it('the head opens a socket at levels 2, 4 and 6', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(getSocketCount)).toEqual([0, 0, 1, 1, 2, 2, 3])
  })

  it('a rune is bought once with its material, and set in the first free socket', () => {
    const { engine } = makeEngine()
    midGame(engine)
    expect(engine.buyRune('elan')).toBe(true)
    expect(live(engine).materials.copper).toBe(5000 - RUNE_MAP.elan.cost.amount)
    expect(live(engine).hammer.slots).toEqual(['elan', null, null])
    expect(engine.buyRune('elan')).toBe(false) // once
    expect(engine.buyRune('finisher')).toBe(true)
    expect(live(engine).hammer.slots).toEqual(['elan', 'finisher', null])
    // Two sockets only at head level 4: the third rune waits.
    expect(engine.buyRune('hammering')).toBe(true)
    expect(live(engine).hammer.runes).toContain('hammering')
    expect(getActiveRunes(live(engine))).toEqual(['elan', 'finisher'])
    expect(engine.equipRune('hammering')).toBe(false)
    // Swapping is free.
    expect(engine.removeRune('elan')).toBe(true)
    expect(engine.equipRune('hammering')).toBe(true)
    expect(live(engine).hammer.slots).toEqual(['hammering', 'finisher', null])
  })

  it('says what is missing', () => {
    const s = createInitialState(0)
    expect(getRuneBlocker(s, RUNE_MAP.elan)).toBe('undiscovered')
    expect(getRuneBlocker({ ...s, mine: deepMine() }, RUNE_MAP.elan)).toBe('material')
    expect(getRuneBlocker({ ...s, mine: deepMine(), materials: { copper: 5000 } }, RUNE_MAP.elan)).toBeNull()
    const owned = { ...s, mine: deepMine(), materials: { copper: 5000 }, hammer: { ...createHammer(), runes: ['elan'] } }
    expect(getRuneBlocker(owned, RUNE_MAP.elan)).toBe('owned')
  })

  it('a rune in a socket the head has not opened does nothing', () => {
    const s = { ...createInitialState(0), tools: { hammer: 1 }, hammer: { ...createHammer(), runes: ['elan'], slots: ['elan', null, null] } }
    expect(getActiveRunes(s)).toEqual([])
  })
})

describe('rune levels (v0.9.3)', () => {
  it('a rune improves up to level 5, for more and rarer materials each time', () => {
    for (const def of Object.values(RUNE_MAP)) {
      expect(def.values).toHaveLength(RUNE_MAX_LEVEL)
      expect(def.upgrades).toHaveLength(RUNE_MAX_LEVEL - 1)
      for (let i = 1; i < def.values.length; i++) expect(def.values[i]).toBeGreaterThan(def.values[i - 1])
      expect(def.upgrades[0].amount).toBeGreaterThan(def.cost.amount * 10)
    }
  })

  it('is bought with materials, level by level, and does more each time', () => {
    const { engine } = makeEngine()
    midGame(engine)
    expect(engine.upgradeRune('elan')).toBe(false) // not bought yet
    engine.buyRune('elan')
    expect(getRuneLevel(live(engine).hammer, 'elan')).toBe(1)
    expect(getRuneUpgradeBlocker(live(engine), 'elan')).toBe('material')
    live(engine).materials = { ...live(engine).materials, copper: 60_000 }
    expect(engine.upgradeRune('elan')).toBe(true)
    expect(live(engine).materials.copper).toBe(60_000 - RUNE_MAP.elan.upgrades[0].amount)
    expect(getRuneLevel(live(engine).hammer, 'elan')).toBe(2)
    expect(getRuneValue(live(engine).hammer, 'elan')).toBe(RUNE_MAP.elan.values[1])
    expect(getRuneUpgradeCost(live(engine).hammer, 'elan')).toEqual(RUNE_MAP.elan.upgrades[1])
  })

  it('stops at level 5', () => {
    const hammer = { ...createHammer(), runes: ['finisher'], levels: { finisher: 5 } }
    expect(getRuneUpgradeCost(hammer, 'finisher')).toBeNull()
    expect(getRuneUpgradeBlocker({ ...createInitialState(0), hammer }, 'finisher')).toBe('max')
  })

  it('a stronger Drive gives the workers more of the combo', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    engine.buyRune('elan')
    live(engine).hammer = { ...live(engine).hammer, levels: { elan: 5 } }
    strike(engine, clock, 30)
    expect(engine.getSnapshot().hammer.elan).toBeCloseTo(1 + BALANCE.combo.tiers[0].bonus * RUNE_MAP.elan.values[4])
  })
})

describe('what the runes do', () => {
  it('Drive: while the combo is lit, the workers get half its bonus', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    engine.buyRune('elan')
    const pps = live(engine).productionPerSecond
    strike(engine, clock, 30) // Hot iron
    const snap = engine.getSnapshot()
    expect(snap.combo.tierName).toBe('Hot iron')
    expect(snap.hammer.elan).toBeCloseTo(1 + BALANCE.combo.tiers[0].bonus * RUNE_MAP.elan.values[0])
    expect(snap.effectiveProduction).toBeCloseTo(pps * snap.hammer.elan)
    clock.t += 60_000 // the combo is gone
    engine.tick(clock.t)
    expect(engine.getSnapshot().hammer.elan).toBe(1)
  })

  it('Final Blow: the strike that reaches White heat is worth 12, the combo falls back to Hot iron', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    engine.buyRune('finisher')
    const top = BALANCE.combo.tiers[1].threshold
    const before = strike(engine, clock, top - 1)
    expect(before.finisher).toBe(false)
    const blow = strike(engine, clock, 1)
    expect(blow.finisher).toBe(true)
    // Worth 12 strikes at White heat (a lucky roll of 0.5 never crits or jackpots).
    expect(blow.gain / blow.comboMultiplier).toBeCloseTo((before.gain / before.comboMultiplier) * RUNE_MAP.finisher.values[0], 3)
    expect(engine.getSnapshot().combo.count).toBe(BALANCE.combo.tiers[0].threshold)
  })

  it('Hammering: every strike forges a second of materials', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    engine.buyRune('hammering')
    const rates = engine.getSnapshot().materialRates
    expect(rates.copper).toBeGreaterThan(0)
    const copper = live(engine).materials.copper
    clock.t += 1 // as little production time as possible
    engine.click()
    expect(live(engine).materials.copper - copper).toBeCloseTo(rates.copper * RUNE_MAP.hammering.values[0], 1)
  })

  it('Temper: strikes store heat, spent at full rate while away', () => {
    const storage = createMemoryStorage()
    const { engine, clock } = makeEngine(storage)
    midGame(engine)
    engine.buyRune('temper')
    strike(engine, clock, 600)
    expect(live(engine).hammer.temper).toBe(600 * RUNE_MAP.temper.values[0])
    engine.save(clock.t)
    const pps = live(engine).productionPerSecond
    // Back an hour later: 10 minutes at full rate, the rest at half.
    const back = makeEngine(storage, clock.t + 3600_000).engine
    const report = back.getSnapshot().offlineReport!
    expect(report.temperedSeconds).toBe(600)
    expect(report.gain).toBeCloseTo(pps * (3600 * BALANCE.offline.efficiency + 600 * (1 - BALANCE.offline.efficiency)), -2)
    expect(live(back).hammer.temper).toBe(0)
  })

  it('Temper holds no more than the offline limit', () => {
    const { engine, clock } = makeEngine()
    midGame(engine)
    engine.buyRune('temper')
    live(engine).hammer = { ...live(engine).hammer, temper: BALANCE.offline.maxSeconds - 1 }
    strike(engine, clock, 5)
    expect(live(engine).hammer.temper).toBe(BALANCE.offline.maxSeconds)
  })
})

describe('saves', () => {
  it('a save from before 0.9.1 turns its Resonance upgrades into weight', () => {
    expect(migrateResonance(['steel_hammer', 'ember_resonance', 'molten_resonance'])).toEqual({ purchased: ['steel_hammer'], weight: 4 })
    const s = createInitialState(T0)
    const raw = JSON.parse(serializeState({ ...s, totalProduced: 1e6 }, T0)!)
    delete raw.hammer
    raw.purchasedUpgrades = ['steel_hammer', 'ember_resonance']
    const { state } = parseSave(JSON.stringify(raw))
    expect(state?.purchasedUpgrades).toEqual(['steel_hammer'])
    expect(state?.hammer).toEqual({ ...createHammer(), weight: 2 })
  })

  it('keep the hammer, and drop runes they do not know', () => {
    const s = createInitialState(T0)
    const hammer = { weight: 7, runes: ['elan', 'temper'], levels: { temper: 3 }, slots: ['temper', null, 'elan'], temper: 120 }
    const { state } = parseSave(serializeState({ ...s, hammer }, T0)!)
    expect(state?.hammer).toEqual(hammer)
    const raw = JSON.parse(serializeState({ ...s, hammer }, T0)!)
    raw.hammer.runes.push('made_up')
    raw.hammer.slots[1] = 'made_up'
    expect(parseSave(JSON.stringify(raw)).state?.hammer).toEqual(hammer)
  })

  it('an heir starts with a bare hammer', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.totalProduced = 1e12
    s.ingots = 1e12
    s.hammer = { weight: 9, runes: ['elan'], levels: { elan: 2 }, slots: ['elan', null, null], temper: 50 }
    expect(engine.retire()).toBeGreaterThan(0)
    expect(live(engine).hammer).toEqual(createHammer())
  })
})
