import { describe, expect, it } from 'vitest'
import { GameEngine } from '../src/systems/engine'
import { getBulkPrice } from '../src/systems/economy'
import { PRODUCER_MAP } from '../src/data/producers'
import { UPGRADE_MAP } from '../src/data/upgrades'
import { BALANCE } from '../src/data/balance'

const SMITH = PRODUCER_MAP.blacksmith.baseProduction
const STEEL_HAMMER = UPGRADE_MAP.steel_hammer.cost
import {
  BACKUP_KEY,
  CORRUPT_KEY,
  SAVE_KEY,
  createMemoryStorage,
  parseSave,
  type StorageLike,
} from '../src/systems/saveSystem'

const T0 = 1_700_000_000_000

function setup(storage: StorageLike = createMemoryStorage(), start = T0) {
  const clock = { t: start }
  const engine = new GameEngine({
    storage,
    now: () => clock.t,
    random: () => 0.5,
    attachToDocument: false,
  })
  return { engine, clock, storage }
}

/** Advance the fake clock in normal 100 ms ticks. */
function run(engine: GameEngine, clock: { t: number }, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 100) {
    clock.t += 100
    engine.tick(clock.t)
  }
}

/** Strike until the balance reaches `amount`. */
function earn(engine: GameEngine, clock: { t: number }, amount: number) {
  while (engine.debugState.ingots < amount) {
    clock.t += 50
    engine.click()
  }
}

function clickTimes(engine: GameEngine, clock: { t: number }, n: number) {
  for (let i = 0; i < n; i++) {
    clock.t += 50
    engine.click()
  }
}

describe('engine: clicking and buying', () => {
  it('a click gives exactly the click power', () => {
    const { engine } = setup()
    const r = engine.click()
    expect(r.gain).toBe(1)
    expect(engine.debugState.ingots).toBe(1)
    expect(engine.debugState.totalClicks).toBe(1)
    expect(engine.debugState.unlockedAchievements).toContain('first_strike')
  })

  it('buying deducts the price and raises the next price', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 15)
    expect(engine.buyProducer('apprentice', 1)).toBe(true)
    expect(engine.debugState.ingots).toBeCloseTo(0)
    expect(engine.debugState.producers.apprentice).toBe(1)
    expect(engine.debugState.productionPerSecond).toBeCloseTo(PRODUCER_MAP.apprentice.baseProduction)
    // Next one costs 18: 15 ingots are not enough.
    clickTimes(engine, clock, 15)
    expect(engine.buyProducer('apprentice', 1)).toBe(false)
  })

  it('x10 and MAX buy the right quantities', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 400)
    const before = engine.debugState.ingots
    expect(engine.buyProducer('apprentice', 10)).toBe(true)
    expect(engine.debugState.producers.apprentice).toBe(10)
    expect(engine.debugState.ingots).toBeCloseTo(before - getBulkPrice(15, 0, 10))
    const rest = engine.debugState.ingots
    expect(engine.buyProducer('apprentice', 'max')).toBe(true)
    const bought = engine.debugState.producers.apprentice - 10
    expect(getBulkPrice(15, 10, bought)).toBeLessThanOrEqual(rest)
    expect(getBulkPrice(15, 10, bought + 1)).toBeGreaterThan(rest)
  })

  it('upgrades can only be bought once and stack', () => {
    const { engine, clock } = setup()
    earn(engine, clock, STEEL_HAMMER)
    expect(engine.buyUpgrade('steel_hammer')).toBe(true)
    expect(engine.buyUpgrade('steel_hammer')).toBe(false)
    expect(engine.debugState.clickPower).toBe(2)
    expect(engine.debugState.purchasedUpgrades.filter((u) => u === 'steel_hammer')).toHaveLength(1)
  })

  it('locked upgrades cannot be bought', () => {
    const { engine } = setup()
    expect(engine.buyUpgrade('runic_anvil')).toBe(false)
  })
})

describe('engine: production over time', () => {
  it('produces from elapsed time, not tick count', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('blacksmith', 1)
    const start = engine.debugState.ingots
    run(engine, clock, 10_000)
    expect(engine.debugState.ingots - start).toBeCloseTo(10 * SMITH, 5)
    // Irregular ticks give the same total.
    const mid = engine.debugState.ingots
    for (const step of [33, 250, 17, 700, 1000, 4000]) {
      clock.t += step
      engine.tick(clock.t)
    }
    expect(engine.debugState.ingots - mid).toBeCloseTo(6 * SMITH, 5)
  })

  it('never produces when the clock goes backwards', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('blacksmith', 1)
    const before = engine.debugState.ingots
    clock.t -= 60_000
    engine.tick(clock.t)
    expect(engine.debugState.ingots).toBe(before)
  })

  it('treats a long gap as time away (50%) with a reward to collect', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('blacksmith', 1)
    const before = engine.debugState.ingots
    clock.t += 3600_000
    engine.tick(clock.t)
    const report = engine.getSnapshot().offlineReport
    const expected = 3600 * SMITH * 0.5
    expect(report?.gain).toBeCloseTo(expected)
    expect(engine.debugState.ingots).toBe(before) // not yet collected
    expect(engine.collectOfflineReward()).toBeCloseTo(expected)
    expect(engine.debugState.ingots).toBeCloseTo(before + expected)
    expect(engine.collectOfflineReward()).toBe(0) // cannot collect twice
  })
})

describe('engine: saving, loading and offline', () => {
  it('round-trips the state', () => {
    const { engine, clock, storage } = setup()
    earn(engine, clock, STEEL_HAMMER + 15)
    expect(engine.buyProducer('apprentice', 1)).toBe(true)
    expect(engine.buyUpgrade('steel_hammer')).toBe(true)
    engine.save(clock.t)
    const saved = engine.debugState
    const { engine: reloaded } = setup(storage, clock.t)
    expect(reloaded.debugState.ingots).toBeCloseTo(saved.ingots)
    expect(reloaded.debugState.totalClicks).toBe(saved.totalClicks)
    expect(reloaded.debugState.producers).toEqual({ apprentice: 1 })
    expect(reloaded.debugState.purchasedUpgrades).toEqual(['steel_hammer'])
    expect(reloaded.debugState.clickPower).toBe(2)
  })

  it('applies offline production once, up to the limit', () => {
    const LIMIT = BALANCE.offline.maxSeconds
    const { engine, clock, storage } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('blacksmith', 1)
    engine.save(clock.t)
    const savedIngots = engine.debugState.ingots

    const back = clock.t + 2 * 86_400_000 // two days later
    const first = setup(storage, back)
    const report = first.engine.getSnapshot().offlineReport
    // v0.10: 2 h at 50%, then the low fires (8 h at 15%).
    const paid = (LIMIT * 0.5 + BALANCE.offline.slowSeconds * BALANCE.offline.slowEfficiency) * SMITH
    expect(report?.secondsAway).toBe(2 * 86_400)
    expect(report?.secondsCounted).toBe(LIMIT)
    expect(report?.gain).toBeCloseTo(paid)

    // The pending reward is already in the save, stamped "now": reloading again gives nothing extra.
    first.engine.save(back)
    const second = setup(storage, back)
    expect(second.engine.getSnapshot().offlineReport).toBeNull()
    expect(second.engine.debugState.ingots).toBeCloseTo(savedIngots + paid)
  })

  it('absences in a row before collecting share one limit', () => {
    const LIMIT = BALANCE.offline.maxSeconds
    const { engine, clock } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('blacksmith', 1)
    clock.t += 1.5 * 3600_000 // machine asleep
    engine.tick(clock.t)
    clock.t += 3 * 3600_000 // asleep again, reward not collected yet
    engine.tick(clock.t)
    const report = engine.getSnapshot().offlineReport
    expect(report?.secondsAway).toBeCloseTo(4.5 * 3600)
    expect(report?.secondsCounted).toBe(LIMIT)
    expect(report?.slowSeconds).toBeCloseTo(2.5 * 3600)
    expect(report?.gain).toBeCloseTo((LIMIT * 0.5 + 2.5 * 3600 * BALANCE.offline.slowEfficiency) * SMITH)
  })

  it('keeps the previous save when the main slot is corrupted', () => {
    const { engine, clock, storage } = setup()
    clickTimes(engine, clock, 50)
    engine.save(clock.t) // first save
    clickTimes(engine, clock, 50)
    engine.save(clock.t) // second save, first one rotated into the backup
    expect(parseSave(storage.getItem(BACKUP_KEY)!).state?.totalClicks).toBe(50)

    storage.setItem(SAVE_KEY, '{"version":1,"ingots":"lots"')
    const { engine: reloaded } = setup(storage, clock.t)
    expect(reloaded.loadResult.source).toBe('backup')
    expect(reloaded.debugState.totalClicks).toBe(50)
    expect(storage.getItem(CORRUPT_KEY)).toContain('lots')
  })

  it('refuses to write invalid data over a valid save', () => {
    const { engine, clock, storage } = setup()
    clickTimes(engine, clock, 20)
    engine.save(clock.t)
    const good = storage.getItem(SAVE_KEY)
    ;(engine.debugState as { ingots: number }).ingots = Number.NaN
    expect(engine.save(clock.t)).toBe(false)
    expect(storage.getItem(SAVE_KEY)).toBe(good)
  })

  it('reset wipes everything', () => {
    const { engine, clock, storage } = setup()
    clickTimes(engine, clock, 100)
    engine.buyProducer('apprentice', 'max')
    engine.reset()
    expect(engine.debugState.ingots).toBe(0)
    expect(engine.debugState.producers).toEqual({})
    expect(engine.debugState.unlockedAchievements).toEqual([])
    expect(parseSave(storage.getItem(SAVE_KEY)!).state?.totalClicks).toBe(0)
  })
})

describe('engine: combo, events, achievements', () => {
  it('combo bonus only affects strikes', () => {
    const { engine, clock } = setup()
    const gains: number[] = []
    for (let i = 0; i < 50; i++) {
      clock.t += 100
      gains.push(engine.click().gain)
    }
    expect(gains[23]).toBe(1)
    expect(gains[24]).toBe(1.25)
    expect(gains[49]).toBe(1.5)
    expect(engine.getSnapshot().effectiveProduction).toBe(0)
  })

  it('spawns a collectible and applies its outcome', () => {
    const { engine, clock } = setup()
    run(engine, clock, 61_000) // first event after 40–80 s (random fixed at 0.5 → 60 s)
    const spawned = engine.getSnapshot().spawnedEvent
    expect(spawned).not.toBeNull()
    const outcome = engine.collectEvent(spawned!.id)
    expect(outcome).not.toBeNull()
    expect(engine.getSnapshot().spawnedEvent).toBeNull()
    expect(engine.collectEvent(spawned!.id)).toBeNull() // cannot collect twice
  })

  it('unlocks each achievement once', () => {
    const { engine, clock } = setup()
    clickTimes(engine, clock, 120)
    const unlocked = engine.debugState.unlockedAchievements
    expect(unlocked.filter((a) => a === 'first_strike')).toHaveLength(1)
    expect(unlocked).toContain('apprentice')
  })
})
