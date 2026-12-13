import { describe, expect, it } from 'vitest'
import { COMMISSIONS } from '../src/data/commissions'
import { LEGACY } from '../src/data/legacy'
import { getPendingEmbers, totalEmbersFor } from '../src/systems/legacy'
import { getGuideTopics, getLineage, getLineageStats, unrecordedGenerations } from '../src/i18n/journal'
import { GameEngine } from '../src/systems/engine'
import { currentCommission, firstCommission, GOALS } from '../src/systems/guide'
import { createInitialState, createMemoryStorage, parseSave, SAVE_KEY, serializeState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

// v0.10: the king's commissions after the first hour, the stats and the lineage's history.

const T0 = 1_700_000_000_000

/** An engine started from this state (saved, then loaded as a player would). */
function engineWith(change: (s: GameState) => void) {
  const state = createInitialState(T0)
  change(state)
  const storage = createMemoryStorage()
  storage.setItem(SAVE_KEY, serializeState(state, T0)!)
  const clock = { t: T0 }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.5, attachToDocument: false })
  return { engine, clock, storage }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState
const index = (id: string) => COMMISSIONS.findIndex((c) => c.id === id)
const afterGoals = (s: GameState) => {
  s.guide = { ...s.guide, goal: GOALS.length, tips: ['all'] }
}

describe('the king’s commissions', () => {
  it('wait for the first hour’s goals', () => {
    const s = createInitialState(T0)
    expect(currentCommission(s)).toBeNull()
    expect(currentCommission({ ...s, guide: { ...s.guide, goal: GOALS.length } })?.def.id).toBe('master')
  })

  it('are ten, the last one being the first heir', () => {
    expect(COMMISSIONS).toHaveLength(10)
    expect(COMMISSIONS[COMMISSIONS.length - 1].id).toBe('heir')
    expect(new Set(COMMISSIONS.map((c) => c.id)).size).toBe(COMMISSIONS.length)
  })

  it('an heir already passed on does not get them', () => {
    expect(firstCommission({ legacy: { retirements: 0 } })).toBe(0)
    expect(firstCommission({ legacy: { retirements: 2 } })).toBe(COMMISSIONS.length)
  })

  it('cannot be collected before it is done, then pays and moves to the next', () => {
    const { engine } = engineWith((s) => {
      afterGoals(s)
      s.goldCoins = 10
      s.totalGoldCoins = 10
      s.totalProduced = 2e6
    })
    expect(engine.collectCommission()).toBeNull()
    expect(live(engine).guide.commission).toBe(0)

    const { engine: done } = engineWith((s) => {
      afterGoals(s)
      s.goldCoins = 10
      s.totalGoldCoins = 10
      s.totalProduced = 2e6
      s.producers = { master_blacksmith: 1 }
    })
    expect(done.collectCommission()).toEqual(COMMISSIONS[0].reward)
    expect(live(done).goldCoins).toBe(35)
    expect(live(done).totalGoldCoins).toBe(35)
    expect(live(done).guide.commission).toBe(1)
    // Collected once only.
    expect(done.collectCommission()).toBeNull()
    expect(live(done).goldCoins).toBe(35)
  })

  it('the merchant’s visit waits while he is already at the workbench', () => {
    const at = index('steelAnvil')
    const { engine } = engineWith((s) => {
      afterGoals(s)
      s.guide = { ...s.guide, commission: at }
      s.totalProduced = 5e7
      s.anvil = COMMISSIONS[at].target
    })
    expect(currentCommission(live(engine))?.done).toBe(true)
    expect(engine.collectCommission()?.type).toBe('merchant')
    expect(live(engine).merchant.offer).not.toBeNull()
    expect(live(engine).guide.commission).toBe(at + 1)

    // A second merchant reward while the scrolls are still on the table: refused, kept for later.
    const later = index('hundredMillion')
    const { engine: busy } = engineWith((s) => {
      afterGoals(s)
      s.guide = { ...s.guide, commission: later }
      s.totalProduced = 2e8
    })
    expect(busy.collectCommission()?.type).toBe('merchant')
    const again = engineWith((s) => {
      Object.assign(s, structuredClone(live(busy)))
      s.guide = { ...s.guide, commission: later }
    })
    expect(live(again.engine).merchant.offer).not.toBeNull()
    expect(again.engine.collectCommission()).toBeNull()
    expect(live(again.engine).guide.commission).toBe(later)
  })

  it('the last one is collected by the heir: Embers that count at once', () => {
    const heir = index('heir')
    const { engine } = engineWith((s) => {
      afterGoals(s)
      s.guide = { ...s.guide, commission: heir }
      s.totalProduced = LEGACY.unlockAt * 1.5
      s.ingots = 1e6
    })
    expect(currentCommission(live(engine))?.done).toBe(false)
    expect(engine.retire()).toBeGreaterThan(0)
    const before = live(engine).legacy
    const view = currentCommission(live(engine))
    expect(view?.def.id).toBe('heir')
    expect(view?.done).toBe(true)
    const strikeBefore = engine.getSnapshot().strikeValue
    expect(engine.collectCommission()).toEqual({ type: 'embers', amount: 3 })
    expect(live(engine).legacy.embers).toBe(before.embers + 3)
    expect(live(engine).legacy.totalEmbers).toBe(before.totalEmbers + 3)
    expect(engine.getSnapshot().strikeValue).toBeGreaterThan(strikeBefore)
    expect(currentCommission(live(engine))).toBeNull()
    // v0.11: a gift, not an advance: the next Legacy still counts every Ember of production.
    expect(live(engine).legacy.bonusEmbers).toBe(3)
    expect(getPendingEmbers(live(engine))).toBe(0)
    const s = live(engine)
    s.totalProduced = s.legacy.inherited + LEGACY.unlockAt * 10
    s.ingots = 1e6
    const lifetime = s.legacy.pastProduced + LEGACY.unlockAt * 10
    expect(engine.retire()).toBe(totalEmbersFor(lifetime) - before.totalEmbers)
  })
})

describe('stats and the lineage’s history', () => {
  it('time at the forge counts for the run and the lineage, strikes keep the best one', () => {
    const { engine, clock } = engineWith((s) => afterGoals(s))
    for (let i = 0; i < 60; i++) {
      clock.t += 1000
      engine.tick()
    }
    engine.click()
    const s = live(engine)
    expect(s.records.playedSeconds).toBeGreaterThanOrEqual(59)
    expect(s.legacy.runPlayed).toBeCloseTo(s.records.playedSeconds, 5)
    expect(s.records.bestStrike).toBeGreaterThan(0)
  })

  it('passing the forge on writes the run down and restarts the heir’s clock', () => {
    const { engine } = engineWith((s) => {
      afterGoals(s)
      s.totalProduced = LEGACY.unlockAt * 2
      s.legacy = { ...s.legacy, runPlayed: 3600 }
      s.records = { ...s.records, playedSeconds: 5000 }
    })
    const gained = engine.retire()
    const { legacy, records } = live(engine)
    expect(legacy.runPlayed).toBe(0)
    expect(records.playedSeconds).toBeGreaterThanOrEqual(5000)
    expect(legacy.history).toHaveLength(1)
    expect(legacy.history[0]).toMatchObject({ generation: 1, embers: gained })
    expect(legacy.history[0].played).toBeGreaterThanOrEqual(3600)
    expect(legacy.history[0].produced).toBeCloseTo(LEGACY.unlockAt * 2, -3)
  })

  it('the new numbers survive a save, and an older save starts them at zero', () => {
    const s = createInitialState(T0)
    s.records = { ...s.records, playedSeconds: 1234, bestStrike: 99, eventsCaught: 7, ordersDelivered: 12 }
    s.legacy = {
      ...s.legacy,
      retirements: 1,
      runPlayed: 321,
      history: [{ generation: 1, played: 4000, produced: 2e9, embers: 26, endedAt: T0 }],
    }
    s.guide = { ...s.guide, commission: 4 }
    const back = parseSave(serializeState(s, T0)!).state!
    expect(back.records).toMatchObject({ playedSeconds: 1234, bestStrike: 99, eventsCaught: 7, ordersDelivered: 12 })
    expect(back.legacy.runPlayed).toBe(321)
    expect(back.legacy.history).toEqual(s.legacy.history)
    expect(back.guide.commission).toBe(4)

    const raw = JSON.parse(serializeState(createInitialState(T0), T0)!)
    for (const key of ['playedSeconds', 'bestStrike', 'eventsCaught', 'ordersDelivered']) delete raw.records[key]
    delete raw.legacy.runPlayed
    delete raw.legacy.history
    const old = parseSave(JSON.stringify(raw)).state!
    expect(old.records.playedSeconds).toBe(0)
    expect(old.records.bestStrike).toBe(0)
    expect(old.legacy.runPlayed).toBe(0)
    expect(old.legacy.history).toEqual([])
  })

  it('a broken history entry is dropped, not the save', () => {
    const raw = JSON.parse(serializeState(createInitialState(T0), T0)!)
    raw.legacy.retirements = 2
    raw.legacy.history = [{ generation: 1, played: 10, produced: 2e9, embers: 20, endedAt: T0 }, { generation: 'two' }, null]
    const state = parseSave(JSON.stringify(raw)).state!
    expect(state.legacy.history).toHaveLength(1)
  })
})

describe('the journal', () => {
  it('a new forge’s guide speaks only of what is open', () => {
    const { engine } = engineWith(() => {})
    const ids = getGuideTopics(engine.getSnapshot()).map((t) => t.id)
    expect(ids).toEqual(['strike', 'workers', 'away'])
  })

  it('more topics as the forge grows, each with lines', () => {
    const { engine } = engineWith((s) => {
      afterGoals(s)
      s.guide = { ...s.guide, revealed: ['upgrades', 'stock', 'armory', 'hammer', 'tools', 'anvil'] }
      s.totalProduced = 5e8
    })
    const topics = getGuideTopics(engine.getSnapshot())
    for (const id of ['upgrades', 'materials', 'armory', 'hammer', 'tools', 'merchant', 'anvil', 'legacy']) {
      expect(topics.map((t) => t.id)).toContain(id)
    }
    for (const t of topics) expect(t.lines.length).toBeGreaterThan(0)
  })

  it('the lineage reads newest first, with the run in progress on top', () => {
    const { engine } = engineWith((s) => {
      s.legacy = {
        ...s.legacy,
        retirements: 3,
        history: [
          { generation: 2, played: 100, produced: 2e9, embers: 20, endedAt: 1 },
          { generation: 3, played: 200, produced: 3e10, embers: 15, endedAt: 2 },
        ],
      }
    })
    const snapshot = engine.getSnapshot()
    expect(getLineage(snapshot).map((r) => [r.generation, r.current])).toEqual([
      [4, true],
      [3, false],
      [2, false],
    ])
    // Not allowed to pass the forge on yet: no Embers shown for the run in progress.
    expect(getLineage(snapshot)[0].embers).toBe(0)
    expect(unrecordedGenerations(snapshot)).toBe(1)
    expect(getLineageStats(snapshot).map((r) => r.id)).toContain('heirs')
  })
})
