import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { JACKPOTS } from '../src/data/luck'
import { MERCHANT, SCROLL_MAP, SCROLLS } from '../src/data/merchant'
import { addEffect } from '../src/systems/effects'
import { GameEngine } from '../src/systems/engine'
import { getJackpotGain, getRecordStep, isMajorRecord, rollJackpot } from '../src/systems/luck'
import {
  describeScroll,
  drawOffer,
  isScrollAvailable,
  scrollIngots,
  scrollMaterial,
  scrollIcon,
  scrollWorkers,
} from '../src/systems/merchant'
import { getBlessingMultiplier } from '../src/systems/production'
import {
  createInitialState,
  createMemoryStorage,
  createRecords,
  parseSave,
  SAVE_VERSION,
  serializeState,
} from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

const T0 = 1_700_000_000_000

function makeEngine(random: () => number = () => 0.5, storage = createMemoryStorage(), start = T0) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState

/** A forge making ~100 ingots/s with copper discovered. */
function busyForge(engine: GameEngine) {
  const s = live(engine)
  s.producers = { apprentice: 30, blacksmith: 40, improved_furnace: 30, mechanical_hammer: 20 }
  s.totalProduced = 2e6 // (a save never holds more than was produced)
  s.ingots = 1e6
  s.totalGoldCoins = 1 // v0.9: the merchant comes once there is gold to spend (the tools are open)
  engine.buyProducer('apprentice', 1) // recalculates production
}

describe('jackpot strikes', () => {
  it('Starfall is rolled first, then Golden Spark; luck multiplies both', () => {
    expect(rollJackpot(() => JACKPOTS.starfall.chance / 2)).toBe('starfall')
    expect(rollJackpot(() => JACKPOTS.starfall.chance + JACKPOTS.spark.chance / 2)).toBe('spark')
    expect(rollJackpot(() => 0.5)).toBeNull()
    const justMissed = JACKPOTS.starfall.chance + JACKPOTS.spark.chance * 1.5
    expect(rollJackpot(() => justMissed)).toBeNull()
    expect(rollJackpot(() => justMissed, 5)).toBe('spark')
  })

  it('pay the best of seconds of production and a multiple of the strike', () => {
    expect(getJackpotGain('spark', 2, 0)).toBe(2 * JACKPOTS.spark.strikes)
    expect(getJackpotGain('spark', 2, 1000)).toBe(1000 * JACKPOTS.spark.seconds)
    expect(getJackpotGain('starfall', 2, 1000)).toBe(1000 * JACKPOTS.starfall.seconds)
  })

  it('a lucky strike in the engine pays out and is counted', () => {
    const { engine, clock } = makeEngine(() => JACKPOTS.starfall.chance + 1e-7)
    busyForge(engine)
    const pps = live(engine).productionPerSecond
    clock.t += 3000
    const strike = engine.click()
    expect(strike.jackpot).toBe('spark')
    expect(strike.gain).toBeCloseTo(Math.max(pps * JACKPOTS.spark.seconds, live(engine).clickPower * JACKPOTS.spark.strikes))
    expect(live(engine).records.sparks).toBe(1)
    expect(live(engine).unlockedAchievements).toContain('golden_touch')
  })

  it('a Starfall gets a toast of its own', () => {
    const { engine, clock } = makeEngine(() => 1e-6)
    clock.t += 3000
    expect(engine.click().jackpot).toBe('starfall')
    expect(live(engine).records.starfalls).toBe(1)
    expect(engine.getSnapshot().toasts.some((t) => t.kind === 'jackpot' && t.title === 'Starfall!')).toBe(true)
  })
})

describe('production records', () => {
  it('step at 1, 2.5 and 5 per second at every power of ten', () => {
    expect(getRecordStep(0.5)).toBe(0)
    expect(getRecordStep(1)).toBe(1)
    expect(getRecordStep(2.4)).toBe(1)
    expect(getRecordStep(2.5)).toBe(2.5)
    expect(getRecordStep(7)).toBe(5)
    expect(getRecordStep(26)).toBe(25)
    expect(getRecordStep(999)).toBe(500)
    expect(getRecordStep(1000)).toBe(1000)
    expect(getRecordStep(3.2e9)).toBe(2.5e9)
    expect(isMajorRecord(1000)).toBe(true)
    expect(isMajorRecord(2500)).toBe(false)
  })

  it('are stamped when production grows, never for what a save already had', () => {
    const storage = createMemoryStorage()
    const { engine } = makeEngine(() => 0.5, storage)
    expect(engine.getSnapshot().record).toBeNull()
    busyForge(engine)
    const record = engine.getSnapshot().record
    expect(record?.step).toBe(getRecordStep(live(engine).productionPerSecond))
    engine.save(T0)
    // Reloading the same forge: no new stamp.
    const again = makeEngine(() => 0.5, storage)
    expect(again.engine.getSnapshot().record).toBeNull()
    expect(live(again.engine).records.bestStep).toBe(record?.step)
  })
})

describe('the wandering merchant', () => {
  it('lays three different scrolls that make sense right now', () => {
    const state = { ...createInitialState(0), productionPerSecond: 100, producers: { furnace: 0, improved_furnace: 5 }, totalProduced: 5e4 }
    const offer = drawOffer(() => 0.3, state, { copper: 1 })
    expect(offer).toHaveLength(MERCHANT.scrollsPerVisit)
    expect(new Set(offer).size).toBe(offer.length)
    expect(offer.every((id) => SCROLL_MAP[id])).toBe(true)
  })

  it('leaves out scrolls that would do nothing', () => {
    const fresh = createInitialState(0)
    expect(isScrollAvailable(SCROLL_MAP.royal_commission, fresh, {})).toBe(false) // no armory yet
    expect(isScrollAvailable(SCROLL_MAP.material_cart, fresh, {})).toBe(false)
    expect(isScrollAvailable(SCROLL_MAP.guild_workers, fresh, {})).toBe(false)
    expect(isScrollAvailable(SCROLL_MAP.bountiful_ore, fresh, {})).toBe(false) // nothing produced yet
    const blessed = { ...fresh, merchant: { ...fresh.merchant, blessings: 3 } }
    expect(isScrollAvailable(SCROLL_MAP.forge_blessing, blessed, {})).toBe(false) // at most 3 per generation
  })

  it('describes scrolls with real numbers', () => {
    const state = { ...createInitialState(0), productionPerSecond: 100, producers: { blacksmith: 10 }, totalProduced: 5e4, mine: deepMine() }
    expect(scrollIngots(state, 3)).toBe(18_000)
    expect(describeScroll(SCROLL_MAP.bountiful_ore, state, {})).toBe('+18K ingots now (3 min of production)')
    const w = scrollWorkers(state, 0.08)
    expect(w?.def.id).toBe('blacksmith')
    expect(w?.count).toBe(1) // 10 blacksmiths, so one more is +10%, the closest to +8%
    expect(describeScroll(SCROLL_MAP.guild_workers, state, {})).toBe('+1 Blacksmith, free: production +10%')
    expect(scrollMaterial(state, { copper: 2 }, 10)).toEqual({ id: 'copper', amount: 1200 })
    expect(describeScroll(SCROLL_MAP.forge_blessing, state, {})).toContain('(1 of 3)')
  })

  it('Guild Workers raise production by about 8% at any stage (v0.7.6)', () => {
    // Late game: plenty of older workers, a single unit of the newest and most expensive kind.
    const producers = { apprentice: 200, blacksmith: 120, forge_golem: 80, enchanted_forge: 30, dwarven_foundry: 1 }
    const state = { ...createInitialState(0), productionPerSecond: 1e5, producers, totalProduced: 2e9 }
    const w = scrollWorkers(state, 0.08)!
    expect(w.def.id).toBe('dwarven_foundry')
    expect(w.count).toBeGreaterThan(1) // it used to be a single foundry here
    // As close to +8% as whole foundries allow: within half a foundry.
    expect(Math.abs(w.gain - 0.08)).toBeLessThanOrEqual(w.gain / w.count / 2 + 1e-9)
  })

  it("a scroll's card shows what it really brings (v0.7.6)", () => {
    const state = { ...createInitialState(0), productionPerSecond: 1e5, producers: { blacksmith: 50, dwarven_foundry: 1 }, totalProduced: 2e9 }
    expect(scrollIcon(SCROLL_MAP.guild_workers, state, {})).toBe('dwarvenFoundry')
    const cart = scrollMaterial(state, { gold: 5 }, 10)
    expect(cart?.id).toBe('gold')
    expect(scrollIcon(SCROLL_MAP.material_cart, state, { gold: 5 })).toBe('gold')
    expect(scrollIcon(SCROLL_MAP.forge_frenzy, state, {})).toBe('flame')
  })

  it('comes with the first new material, and leaves after one scroll', () => {
    const { engine } = makeEngine()
    busyForge(engine)
    engine.tick(T0)
    const offer = engine.getSnapshot().merchant.offer
    expect(offer).toHaveLength(3)
    const pick = offer![0]
    expect(engine.chooseScroll('not_on_the_table')).toBeNull()
    expect(engine.chooseScroll(pick.id)?.name).toBe(pick.name)
    expect(engine.getSnapshot().merchant.offer).toBeNull()
    expect(live(engine).merchant.nextVisitIn).toBe(MERCHANT.visitEverySeconds)
    expect(live(engine).records.scrolls).toBe(1)
  })

  it('comes back after enough time with the forge open', () => {
    const { engine, clock } = makeEngine()
    busyForge(engine)
    engine.tick(T0)
    engine.chooseScroll(engine.getSnapshot().merchant.offer![0].id)
    for (let i = 0; i < MERCHANT.visitEverySeconds / 4 + 2; i++) {
      clock.t += 4000 // short steps: play time, not offline
      engine.tick(clock.t)
    }
    expect(engine.getSnapshot().merchant.offer).not.toBeNull()
  })

  it('scrolls do what they say', () => {
    const { engine } = makeEngine()
    busyForge(engine)
    const s = live(engine)
    const pps = s.productionPerSecond
    // Put chosen scrolls on the table directly.
    const take = (id: string) => {
      live(engine).merchant = { ...live(engine).merchant, offer: [id] }
      return engine.chooseScroll(id)
    }
    const before = live(engine).ingots
    take('bountiful_ore')
    expect(live(engine).ingots - before).toBeCloseTo(pps * 180, -1)
    take('forge_blessing')
    expect(getBlessingMultiplier(live(engine))).toBeCloseTo(1.05)
    expect(live(engine).productionPerSecond).toBeCloseTo(pps * 1.05)
    take('light_hammer')
    expect(live(engine).merchant.anvilDiscount).toBe(0.5)
    take('steady_rhythm')
    expect(engine.getSnapshot().combo.multiplier).toBeGreaterThan(1)
    take('forge_frenzy')
    expect(engine.getSnapshot().effects.some((e) => e.name === 'Forge Frenzy' && e.multiplier === 3)).toBe(true)
  })

  it("the Smith's Wager is a coin toss", () => {
    const heads = makeEngine(() => 0.1)
    busyForge(heads.engine)
    live(heads.engine).merchant = { ...live(heads.engine).merchant, offer: ['smiths_wager'] }
    expect(heads.engine.chooseScroll('smiths_wager')?.won).toBe(true)
    const tails = makeEngine(() => 0.9)
    busyForge(tails.engine)
    live(tails.engine).merchant = { ...live(tails.engine).merchant, offer: ['smiths_wager'] }
    expect(tails.engine.chooseScroll('smiths_wager')?.won).toBe(false)
    expect(tails.engine.getSnapshot().effects).toHaveLength(0)
  })

  it('every scroll has a description', () => {
    const state = { ...createInitialState(0), productionPerSecond: 100, producers: { blacksmith: 10 }, totalProduced: 5e4 }
    for (const def of SCROLLS) expect(describeScroll(def, state, { copper: 1 }).length).toBeGreaterThan(5)
  })
})

describe('effects from different sources', () => {
  it('stack instead of replacing each other', () => {
    const base = { multiplier: 3, startedAt: 0, endsAt: 1000, icon: 'flame' as const }
    let list = addEffect([], { ...base, kind: 'productionFrenzy', name: 'Overheated Furnace' })
    list = addEffect(list, { ...base, kind: 'productionFrenzy', name: 'Forge Frenzy' })
    expect(list).toHaveLength(2)
    list = addEffect(list, { ...base, kind: 'productionFrenzy', name: 'Forge Frenzy', endsAt: 2000 })
    expect(list).toHaveLength(2)
  })
})

describe('v0.6 saves', () => {
  it('a 0.5 save gets empty records and a merchant on his way', () => {
    const v6 = { ...createInitialState(T0), version: 6 } as Record<string, unknown>
    delete v6.records
    delete v6.merchant
    const { state } = parseSave(JSON.stringify(v6))
    expect(state?.version).toBe(SAVE_VERSION)
    expect(state?.records).toEqual(createRecords())
    expect(state?.merchant.offer).toBeNull()
  })

  it('keeps the merchant and rejects nonsense', () => {
    const base = { ...createInitialState(T0), ingots: 10, totalProduced: 10 }
    const withOffer = { ...base, merchant: { ...base.merchant, offer: ['forge_frenzy', 'ghost_scroll'], blessings: 2 } }
    const loaded = parseSave(serializeState(withOffer, T0)!).state
    expect(loaded?.merchant.offer).toEqual(['forge_frenzy'])
    expect(loaded?.merchant.blessings).toBe(2)
    expect(serializeState({ ...base, records: { ...base.records, sparks: -1 } }, T0)).toBeNull()
    expect(serializeState({ ...base, merchant: { ...base.merchant, anvilDiscount: 1.5 } }, T0)).toBeNull()
  })
})
