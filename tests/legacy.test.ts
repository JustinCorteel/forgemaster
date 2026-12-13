import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { BALANCE } from '../src/data/balance'
import { LEGACY, MASTER_MAP, MASTERS } from '../src/data/legacy'
import { PRODUCER_MAP, PRODUCERS } from '../src/data/producers'
import { getOrderReward } from '../src/systems/anvil'
import { GameEngine } from '../src/systems/engine'
import {
  canBuyMaster,
  canRetire,
  createLegacy,
  describeMaster,
  getLegacyBoosts,
  getMasterCost,
  getMasterLevel,
  getMasteredWorkers,
  getMasteryEmbers,
  getNextEmberAt,
  getPendingEmbers,
  getRunProduced,
  isLegacyRevealed,
  lifetimeFor,
  totalEmbersFor,
} from '../src/systems/legacy'
import { getMaterialRates } from '../src/systems/materials'
import { getAvailableProducers, getRevealedProducerCount } from '../src/systems/production'
import {
  createInitialState,
  createMemoryStorage,
  parseSave,
  SAVE_VERSION,
  serializeState,
} from '../src/systems/saveSystem'
import type { GameState, LegacyState } from '../src/types/game'

const T0 = 1_700_000_000_000
const PER_DECADE = LEGACY.embersPerDecade

function makeEngine(storage = createMemoryStorage(), start = T0) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.5, attachToDocument: false })
  return { engine, clock }
}

/** The engine's live state (replaced on every recalculation, so read it fresh). */
const live = (engine: GameEngine) => engine.debugState as unknown as GameState

function withLegacy(patch: Partial<LegacyState>, state: Partial<GameState> = {}): GameState {
  const base = createInitialState(T0)
  return { ...base, ...state, legacy: { ...base.legacy, ...patch } }
}

/** A run that just reached `produced` ingots, ready to retire. */
function readyToRetire(engine: GameEngine, produced = LEGACY.unlockAt) {
  const s = live(engine)
  s.producers = { apprentice: 50, blacksmith: 20 }
  s.purchasedUpgrades = ['steel_hammer']
  s.tools = { hammer: 2 }
  s.anvil = 3
  s.materials = { copper: 500 }
  s.goldCoins = 12
  s.totalGoldCoins = 40
  s.ingots = produced / 2
  s.totalProduced = produced
  s.totalClicks = 1234
}

describe('Embers', () => {
  it(`${PER_DECADE} at 1B ingots ever made, then ${PER_DECADE} more each time that grows tenfold`, () => {
    expect(totalEmbersFor(0)).toBe(0)
    expect(totalEmbersFor(LEGACY.emberBase)).toBe(0)
    expect(totalEmbersFor(1e9)).toBe(PER_DECADE)
    expect(totalEmbersFor(0.99e9)).toBe(PER_DECADE - 1)
    expect(totalEmbersFor(1e10)).toBe(2 * PER_DECADE)
    expect(totalEmbersFor(1e12)).toBe(4 * PER_DECADE)
    expect(lifetimeFor(PER_DECADE)).toBeCloseTo(1e9, -3)
    expect(totalEmbersFor(lifetimeFor(37))).toBe(37)
  })

  it('count every run, so an heir has to go further to earn more', () => {
    const fresh = withLegacy({}, { totalProduced: 1e9 })
    expect(getPendingEmbers(fresh)).toBe(PER_DECADE)
    const heir = withLegacy({ pastProduced: 1e9, totalEmbers: PER_DECADE, retirements: 1 }, { totalProduced: 1e9 })
    // 2B in all: log10(20) × 20 = 26.02 → 6 more.
    expect(getPendingEmbers(heir)).toBe(totalEmbersFor(2e9) - PER_DECADE)
    expect(getPendingEmbers({ ...heir, totalProduced: 1e8 })).toBe(0)
  })

  it('the next Ember is announced as a run total', () => {
    const state = withLegacy({}, { totalProduced: 1e9 })
    expect(getNextEmberAt(state)).toBeCloseTo(lifetimeFor(PER_DECADE + 1), -2)
    const heir = withLegacy({ pastProduced: 1e9, totalEmbers: PER_DECADE }, { totalProduced: 0 })
    expect(getNextEmberAt(heir)).toBeCloseTo(lifetimeFor(PER_DECADE + 1) - 1e9, -2)
  })

  it("the heir's purse is never counted", () => {
    const state = withLegacy({ inherited: 1e6 }, { totalProduced: 1e9 + 1e6 })
    expect(getRunProduced(state)).toBeCloseTo(1e9)
    expect(getPendingEmbers(state)).toBe(PER_DECADE)
  })

  it('retiring needs 1B produced in the run and at least one new Ember', () => {
    expect(canRetire(withLegacy({}, { totalProduced: 0.9e9 }))).toBe(false)
    expect(canRetire(withLegacy({}, { totalProduced: 1e9 }))).toBe(true)
    // Past the threshold but not past the line's record yet: nothing new to pass on.
    expect(canRetire(withLegacy({ pastProduced: 1e12, totalEmbers: 4 * PER_DECADE }, { totalProduced: 1e9 }))).toBe(false)
  })

  it('the Legacy tab shows near the first chance, and stays', () => {
    expect(isLegacyRevealed(withLegacy({}, { totalProduced: 1e7 }))).toBe(false)
    expect(isLegacyRevealed(withLegacy({}, { totalProduced: LEGACY.unlockAt * LEGACY.revealShare }))).toBe(true)
    expect(isLegacyRevealed(withLegacy({ retirements: 1 }, { totalProduced: 0 }))).toBe(true)
  })
})

describe('Old Masters', () => {
  it('a new line has no boosts', () => {
    expect(getLegacyBoosts(createLegacy(0))).toEqual({
      perEmber: LEGACY.emberBonus,
      embers: 1,
      production: 1,
      strike: 1,
      workerPrice: 1,
      startIngots: 0,
      offlineSeconds: BALANCE.offline.maxSeconds,
      materials: 1,
      orderCoins: 0,
      luck: 1,
      jackpotPayout: 1,
      rarity: 1,
      guildPrice: 1,
      anvilIron: 1,
    })
  })

  it('every Ember earned and each master add up as described', () => {
    const legacy: LegacyState = {
      ...createLegacy(0),
      embers: 10,
      totalEmbers: 100,
      masters: { foreman: 2, iron_fist: 1, haggler: 2, purse: 3, watchman: 2, alchemist: 1, guildmaster: 2, keeper: 1 },
    }
    const b = getLegacyBoosts(legacy)
    // 3% per Ember + 1% from the Ember Keeper, on all 100 Embers earned (10 in hand, 90 spent).
    expect(b.perEmber).toBeCloseTo(0.04)
    expect(b.embers).toBeCloseTo(5)
    expect(b.production).toBeCloseTo(5 * 1.5)
    expect(b.strike).toBeCloseTo(5 * 1.5)
    expect(b.workerPrice).toBeCloseTo(0.92 ** 2)
    expect(b.startIngots).toBe(100_000)
    expect(b.offlineSeconds).toBe(BALANCE.offline.maxSeconds + 2 * 3600)
    expect(b.materials).toBeCloseTo(1.5)
    expect(b.orderCoins).toBeCloseTo(0.4)
  })

  it('a spent Ember keeps its bonus: learning from a master never weakens the forge', () => {
    let legacy: LegacyState = { ...createLegacy(0), embers: 21, totalEmbers: 21 }
    const before = getLegacyBoosts(legacy)
    expect(before.embers).toBeCloseTo(1 + 21 * LEGACY.emberBonus)
    for (const id of ['foreman', 'foreman', 'iron_fist', 'haggler', 'purse', 'alchemist']) {
      const def = MASTER_MAP[id]
      if (!canBuyMaster(legacy, def)) continue
      const level = getMasterLevel(legacy, id) + 1
      const next = { ...legacy, embers: legacy.embers - getMasterCost(def, level), masters: { ...legacy.masters, [id]: level } }
      const a = getLegacyBoosts(legacy)
      const b = getLegacyBoosts(next)
      expect(b.production).toBeGreaterThanOrEqual(a.production - 1e-9)
      expect(b.strike).toBeGreaterThanOrEqual(a.strike - 1e-9)
      legacy = next
    }
    expect(legacy.embers).toBeLessThan(21)
    expect(getLegacyBoosts(legacy).embers).toBeCloseTo(before.embers)
  })

  it('cost more each level and some stop at a maximum', () => {
    const foreman = MASTER_MAP.foreman
    expect(getMasterCost(foreman, 1)).toBe(1)
    expect(getMasterCost(foreman, 5)).toBe(Math.ceil(1.25 ** 4))
    for (const def of MASTERS) {
      for (let level = 2; level <= 12; level++) expect(getMasterCost(def, level)).toBeGreaterThanOrEqual(getMasterCost(def, level - 1))
    }
    const haggler = MASTER_MAP.haggler
    const maxed = { ...createLegacy(0), embers: 1e9, totalEmbers: 1e9, masters: { haggler: haggler.maxLevel! } }
    expect(canBuyMaster(maxed, haggler)).toBe(false)
    expect(canBuyMaster({ ...maxed, masters: {} }, haggler)).toBe(true)
    expect(canBuyMaster({ ...maxed, embers: 0, masters: {} }, haggler)).toBe(false)
  })

  it('describe themselves in a few words', () => {
    expect(describeMaster(MASTER_MAP.foreman, 3)).toBe('+75% production')
    expect(describeMaster(MASTER_MAP.haggler, 1)).toBe('Workers 8% cheaper')
    expect(describeMaster(MASTER_MAP.purse, 2)).toContain('10')
    expect(describeMaster(MASTER_MAP.watchman, 1).replace(/ /g, ' ')).toBe('Offline limit 3 h')
    expect(describeMaster(MASTER_MAP.keeper, 2)).toBe('Each Ember +5%')
  })

  it('their bonuses reach orders and materials', () => {
    expect(getOrderReward(10, 0, 0.4)).toBe(14)
    const state = { ...createInitialState(0), producers: { improved_furnace: 10 }, totalProduced: 1e6, mine: deepMine() }
    const copper = getMaterialRates(state).copper
    const withYsolde = { ...state, legacy: { ...state.legacy, masters: { alchemist: 2 } } }
    expect(getMaterialRates(withYsolde).copper).toBeCloseTo(copper * 2)
  })
})

describe('passing the forge on', () => {
  it('starts a new run with the Embers, and keeps what a line keeps', () => {
    const { engine } = makeEngine()
    readyToRetire(engine)
    const achievements = [...live(engine).unlockedAchievements]
    expect(engine.retire()).toBe(PER_DECADE)
    const s = live(engine)
    expect(s.ingots).toBe(0)
    expect(s.totalProduced).toBe(0)
    expect(s.producers).toEqual({})
    expect(s.purchasedUpgrades).toEqual([])
    expect(s.tools).toEqual({})
    expect(s.anvil).toBe(0)
    expect(s.materials).toEqual({})
    expect(s.goldCoins).toBe(0)
    expect(s.armory.orders).toEqual([])
    expect(s.totalClicks).toBe(1234)
    expect(s.totalGoldCoins).toBe(40)
    expect(s.unlockedAchievements).toEqual(expect.arrayContaining([...achievements, 'passing_the_hammer']))
    expect(s.legacy).toMatchObject({
      embers: PER_DECADE,
      totalEmbers: PER_DECADE,
      pastProduced: LEGACY.unlockAt,
      retirements: 1,
      bestRun: LEGACY.unlockAt,
      inherited: 0,
      runStartedAt: T0,
    })
    expect(s.clickPower).toBeCloseTo(1 + PER_DECADE * LEGACY.emberBonus)
    expect(engine.getSnapshot().toasts.some((t) => t.kind === 'legacy' && t.title === 'Generation 2')).toBe(true)
    // Nothing more to pass on straight away.
    expect(engine.retire()).toBe(0)
  })

  it('is refused before 1B ingots this run', () => {
    const { engine } = makeEngine()
    readyToRetire(engine, LEGACY.unlockAt * 0.9)
    expect(engine.retire()).toBe(0)
    expect(live(engine).producers).toEqual({ apprentice: 50, blacksmith: 20 })
  })

  it('an uncollected offline reward still counts', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(storage)
    readyToRetire(first.engine, LEGACY.unlockAt * 0.95)
    first.engine.save(first.clock.t)
    // Two hours later: 70 workers' worth of offline production is waiting in the modal.
    const later = makeEngine(storage, first.clock.t + 2 * 3600_000)
    const report = later.engine.getSnapshot().offlineReport
    expect(report).not.toBeNull()
    const s = live(later.engine)
    s.totalProduced += LEGACY.unlockAt * 0.05 - (report?.gain ?? 0) + 1
    expect(later.engine.retire()).toBe(PER_DECADE)
  })

  it("Old Masters' gifts apply at once; Widow Marrow's purse to the next heir", () => {
    const { engine } = makeEngine()
    readyToRetire(engine)
    engine.retire()
    expect(engine.buyMaster('iron_fist')).toBe(true)
    let s = live(engine)
    expect(s.legacy.embers).toBe(PER_DECADE - 1)
    // The spent Ember still counts.
    expect(s.clickPower).toBeCloseTo((1 + PER_DECADE * LEGACY.emberBonus) * 1.5)
    expect(engine.buyMaster('haggler')).toBe(true)
    expect(engine.buyMaster('purse')).toBe(true)
    expect(engine.buyMaster('nobody')).toBe(false)
    s = live(engine)
    expect(s.ingots).toBe(0) // the purse waits for the next heir
    // Hesta: an Apprentice costs 8% less.
    s.ingots = 14
    s.totalProduced = 14
    expect(engine.buyProducer('apprentice', 1)).toBe(true)
    expect(live(engine).ingots).toBeCloseTo(0)
    // Next heir starts with the purse, which never counts towards Embers.
    readyToRetire(engine, 1e10)
    expect(engine.retire()).toBe(totalEmbersFor(1e9 + 1e10) - PER_DECADE)
    s = live(engine)
    expect(s.ingots).toBe(MASTER_MAP.purse.value)
    expect(s.legacy.inherited).toBe(MASTER_MAP.purse.value)
    expect(getPendingEmbers(s)).toBe(0)
  })

  it('cannot spend Embers it does not have', () => {
    const { engine } = makeEngine()
    expect(engine.buyMaster('foreman')).toBe(false)
  })

  it('Old Tom keeps the forge running longer while you are away', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(storage)
    const s = live(first.engine)
    s.legacy = { ...s.legacy, embers: 100, totalEmbers: 100 }
    s.producers = { blacksmith: 1 }
    first.engine.buyMaster('watchman')
    first.engine.buyMaster('watchman')
    first.engine.save(first.clock.t)
    const back = makeEngine(storage, first.clock.t + 2 * 86_400_000)
    const report = back.engine.getSnapshot().offlineReport
    expect(report?.secondsCounted).toBe(BALANCE.offline.maxSeconds + 2 * 3600)
    expect(report?.limitSeconds).toBe(BALANCE.offline.maxSeconds + 2 * 3600)
  })
})

describe('the Phoenix Hearth', () => {
  const phoenix = PRODUCER_MAP.phoenix_hearth

  it('is the last worker, and only heirs can hire it', () => {
    expect(PRODUCERS.at(-1)?.id).toBe('phoenix_hearth')
    expect(phoenix.heirOnly).toBe(true)
    const first = createInitialState(0)
    expect(getAvailableProducers(first).some((p) => p.id === 'phoenix_hearth')).toBe(false)
    const everything = { ...first, totalProduced: 1e15 }
    expect(getRevealedProducerCount(everything)).toBe(PRODUCERS.length - 1)
    const heir = { ...everything, legacy: { ...first.legacy, retirements: 1 } }
    expect(getRevealedProducerCount(heir)).toBe(PRODUCERS.length)
  })

  it('cannot be bought before the forge is passed on', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.ingots = 1e15
    s.totalProduced = 1e15
    expect(engine.buyProducer('phoenix_hearth', 1)).toBe(false)
    readyToRetire(engine)
    engine.retire()
    const h = live(engine)
    h.ingots = 1e15
    h.totalProduced = 1e15
    expect(engine.buyProducer('phoenix_hearth', 1)).toBe(true)
  })
})

describe('legacy saves', () => {
  it('a 0.4 save starts a line with no legacy', () => {
    const v5 = { ...createInitialState(T0), version: 5 } as Record<string, unknown>
    delete v5.legacy
    const { state } = parseSave(JSON.stringify(v5))
    expect(state?.version).toBe(SAVE_VERSION)
    expect(state?.legacy).toEqual(createLegacy(0))
  })

  it('keeps the legacy and rejects impossible ones', () => {
    const base = withLegacy(
      { embers: 12, totalEmbers: 40, pastProduced: 3e9, retirements: 2, masters: { foreman: 3, keeper: 2 }, bestRun: 2e9 },
      { ingots: 10, totalProduced: 10 },
    )
    const saved = parseSave(serializeState(base, T0)!).state
    expect(saved?.legacy).toEqual(base.legacy)
    const bad = (patch: Partial<LegacyState>) => serializeState(withLegacy({ ...base.legacy, ...patch }, base), T0)
    expect(bad({ embers: 50 })).toBeNull() // more in hand than ever earned
    expect(bad({ pastProduced: -1 })).toBeNull()
    expect(bad({ masters: { foreman: 1.5 } })).toBeNull()
    expect(bad({ inherited: 1e6 })).toBeNull() // a purse bigger than the run's production
    // Unknown masters are dropped; levels past the maximum are clamped.
    const odd = parseSave(serializeState(withLegacy({ ...base.legacy, masters: { ghost: 3, haggler: 99 } }, base), T0)!).state
    expect(odd?.legacy.masters).toEqual({ haggler: MASTER_MAP.haggler.maxLevel })
  })
})

describe('mastery (v0.11)', () => {
  it('each kind of worker owned 100 times gives an Ember more when the forge is passed on', () => {
    expect(getMasteryEmbers({})).toBe(0)
    expect(getMasteryEmbers({ apprentice: 99, blacksmith: 250 })).toBe(LEGACY.mastery.embers)
    expect(getMasteredWorkers({ apprentice: 100, blacksmith: 100, furnace: 3 })).toEqual(['apprentice', 'blacksmith'])
    const { engine } = makeEngine()
    readyToRetire(engine)
    live(engine).producers = { apprentice: 120, blacksmith: 100, furnace: 99 }
    engine.tick()
    expect(engine.getSnapshot().legacy.mastery).toBe(2 * LEGACY.mastery.embers)
    expect(engine.retire()).toBe(PER_DECADE + 2 * LEGACY.mastery.embers)
    const legacy = live(engine).legacy
    expect(legacy.totalEmbers).toBe(PER_DECADE + 2)
    expect(legacy.bonusEmbers).toBe(2)
    expect(legacy.history.at(-1)?.embers).toBe(PER_DECADE + 2)
  })

  it('mastery Embers are not taken back from the next heir', () => {
    const { engine } = makeEngine()
    readyToRetire(engine)
    live(engine).producers = { apprentice: 100 }
    engine.retire()
    // Ten times further: the heir gets the next decade's Embers in full.
    const s = live(engine)
    s.totalProduced = LEGACY.unlockAt * 9
    s.ingots = 1
    expect(getPendingEmbers(s)).toBe(PER_DECADE)
    expect(getNextEmberAt(s)).toBeGreaterThan(s.totalProduced)
  })

  it('older saves count Embers beyond production as a gift', () => {
    const old = withLegacy({ embers: 3, totalEmbers: PER_DECADE + 3, pastProduced: LEGACY.unlockAt })
    const raw = JSON.parse(serializeState(old, T0)!)
    delete raw.legacy.bonusEmbers // as a 0.10 save wrote it
    const parsed = parseSave(JSON.stringify(raw)).state
    expect(parsed?.legacy.bonusEmbers).toBe(3)
    expect(getPendingEmbers({ ...parsed!, totalProduced: 0 })).toBe(0)
  })
})
