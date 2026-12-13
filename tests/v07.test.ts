import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { ANVIL, ANVIL_FORMS } from '../src/data/anvil'
import { BALANCE } from '../src/data/balance'
import { GUILD_MAP, GUILD_UPGRADES } from '../src/data/guild'
import { LEGACY } from '../src/data/legacy'
import { RELIC_DROPS, RELIC_MAP, RELICS, relicChance } from '../src/data/relics'
import { TOOLS } from '../src/data/tools'
import { getAnvilIronCost } from '../src/systems/anvil'
import { gainReputation, getReputationTarget, rollRarity } from '../src/systems/armory'
import { getComboCount, getComboView, registerComboClick } from '../src/systems/combo'
import { GameEngine } from '../src/systems/engine'
import { canBuyGuild, getGuildCost, getGuildEffects, getWorkshopProgress, isGuildOpen } from '../src/systems/guild'
import { createLegacy, getLegacyBoosts } from '../src/systems/legacy'
import { getMaterialRates } from '../src/systems/materials'
import { describeRelic, getRelicBoosts, rollRelic } from '../src/systems/relics'
import { createInitialState, createMemoryStorage, parseSave, serializeState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

const T0 = 1_700_000_000_000

function makeEngine(random: () => number = () => 0.5) {
  const clock = { t: T0 }
  const engine = new GameEngine({ storage: createMemoryStorage(), now: () => clock.t, random, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState
const allTools = () => Object.fromEntries(TOOLS.map((t) => [t.id, t.levels.length]))

describe('Guild Hall (v0.7)', () => {
  it('opens once every tool is fully upgraded', () => {
    const state = createInitialState(T0)
    expect(isGuildOpen(state)).toBe(false)
    expect(getWorkshopProgress({ hammer: 2 }).owned).toBe(2)
    const almost = { ...allTools(), hammer: TOOLS.find((t) => t.id === 'hammer')!.levels.length - 1 }
    expect(isGuildOpen({ ...state, tools: almost })).toBe(false)
    expect(isGuildOpen({ ...state, tools: allTools() })).toBe(true)
  })

  it('never runs out: each level costs more than the last', () => {
    for (const def of GUILD_UPGRADES) {
      let previous = 0
      for (let level = 1; level <= 60; level++) {
        const cost = getGuildCost(def, level)
        expect(cost).toBeGreaterThan(previous)
        expect(Number.isFinite(cost)).toBe(true)
        previous = cost
      }
    }
    expect(getGuildCost(GUILD_MAP.charter, 1, 0.85)).toBe(Math.ceil(GUILD_MAP.charter.cost * 0.85))
  })

  it('adds up level by level', () => {
    const fx = getGuildEffects({ charter: 10, masters_seal: 4, town_crier: 2, trade_routes: 5, assay_office: 3 })
    expect(fx.production).toBeCloseTo(1 + 10 * GUILD_MAP.charter.value)
    expect(fx.strike).toBeCloseTo(1 + 4 * GUILD_MAP.masters_seal.value)
    expect(fx.customers).toBeCloseTo(1 / 1.1)
    expect(fx.rarity).toBeCloseTo(1.4)
    expect(fx.materials).toBeCloseTo(1.15)
    expect(getGuildEffects({})).toEqual({ production: 1, strike: 1, customers: 1, rarity: 1, materials: 1 })
  })

  it('is bought with Gold Coins in the engine, and lifts production at once', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.producers = { blacksmith: 10 }
    s.tools = allTools()
    s.goldCoins = 1000
    s.totalGoldCoins = 1000
    expect(engine.buyProducer('blacksmith', 1)).toBe(false) // no ingots: just to recalculate below
    expect(engine.buyGuild('charter')).toBe(true)
    const before = live(engine).productionPerSecond
    expect(live(engine).guild.charter).toBe(1)
    expect(live(engine).goldCoins).toBe(1000 - GUILD_MAP.charter.cost)
    expect(engine.buyGuild('charter')).toBe(true)
    const step = GUILD_MAP.charter.value
    expect(live(engine).productionPerSecond).toBeCloseTo((before / (1 + step)) * (1 + 2 * step))
    expect(engine.buyGuild('nope')).toBe(false)
  })

  it('stays shut while the workshop is unfinished', () => {
    const { engine } = makeEngine()
    live(engine).goldCoins = 10_000
    live(engine).totalGoldCoins = 10_000
    expect(canBuyGuild(live(engine), GUILD_MAP.charter)).toBe(false)
    expect(engine.buyGuild('charter')).toBe(false)
  })

  it('brings customers sooner without making orders cheaper, and rarer orders more often', () => {
    const plain = gainReputation(
      { orders: [], reputation: 0, reputationTarget: 0, delivered: 1, nextOrderId: 1 },
      0,
      1e6,
      100,
      T0,
      () => 0.5,
    )
    const crier = gainReputation(
      { orders: [], reputation: 0, reputationTarget: 0, delivered: 1, nextOrderId: 1 },
      0,
      1e6,
      100,
      T0,
      () => 0.5,
      {},
      { customerFactor: 0.5 },
    )
    expect(crier.reputationTarget).toBeLessThan(plain.reputationTarget)
    expect(crier.reputationTarget).toBe(getReputationTarget(100, 0.5))
    // Rarity luck: a roll that is common at ×1 becomes uncommon at ×2; commons never vanish.
    expect(rollRarity(() => 0.55).id).toBe('uncommon')
    expect(rollRarity(() => 0.4).id).toBe('common')
    expect(rollRarity(() => 0.4, 2).id).toBe('uncommon')
    expect(rollRarity(() => 0, 100).id).toBe('common')
  })

  it('makes more materials with the Assay Office', () => {
    const state = { ...createInitialState(0), producers: { improved_furnace: 10 }, totalProduced: 1e6, mine: deepMine() }
    const copper = getMaterialRates(state).copper
    expect(getMaterialRates({ ...state, guild: { assay_office: 4 } }).copper).toBeCloseTo(copper * 1.2)
  })

  it('starts over when the forge is passed on', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.tools = allTools()
    s.guild = { charter: 5 }
    s.totalProduced = LEGACY.unlockAt
    s.ingots = 1
    expect(engine.retire()).toBeGreaterThan(0)
    expect(live(engine).guild).toEqual({})
  })
})

describe('relics (v0.7)', () => {
  it('twelve of them, each with a name, a story and a bonus', () => {
    expect(RELICS).toHaveLength(12)
    expect(new Set(RELICS.map((r) => r.id)).size).toBe(12)
    for (const r of RELICS) {
      expect(r.lore.length).toBeGreaterThan(10)
      expect(describeRelic(r).length).toBeGreaterThan(5)
    }
  })

  it('add their bonuses to what the lineage passes on', () => {
    const none = getLegacyBoosts(createLegacy(0))
    const all = getLegacyBoosts({ ...createLegacy(0), relics: RELICS.map((r) => r.id) })
    expect(all.production).toBeCloseTo(none.production * 1.1)
    expect(all.strike).toBeCloseTo(none.strike * 1.15)
    expect(all.luck).toBeCloseTo(1.25)
    expect(all.jackpotPayout).toBeCloseTo(1.5)
    expect(all.orderCoins).toBeCloseTo(0.2)
    expect(all.rarity).toBeCloseTo(1.3)
    expect(all.materials).toBeCloseTo(1.15)
    expect(all.workerPrice).toBeCloseTo(0.95)
    expect(all.offlineSeconds).toBe(none.offlineSeconds + 3600)
    expect(all.guildPrice).toBeCloseTo(0.85)
    expect(all.anvilIron).toBeCloseTo(0.8)
    expect(all.perEmber).toBeCloseTo(none.perEmber + 0.01)
    // A relic counted twice still counts once; an unknown one counts for nothing.
    expect(getRelicBoosts(['fallen_crown', 'fallen_crown', 'ghost']).production).toBeCloseTo(1.1)
  })

  it('are rolled among the missing ones only, and stop once all are found', () => {
    const legacy = { relics: RELICS.slice(0, 11).map((r) => r.id) }
    expect(rollRelic(legacy, 1, () => 0)?.id).toBe(RELICS[11].id)
    expect(rollRelic(legacy, 0.5, () => 0.6)).toBeNull() // the chance failed
    expect(rollRelic({ relics: RELICS.map((r) => r.id) }, 1, () => 0)).toBeNull()
  })

  it('a Starfall can bring one, and the whole lineage keeps it', () => {
    const { engine, clock } = makeEngine(() => 1e-6) // every roll succeeds
    clock.t += 3000
    const result = engine.click()
    expect(result.jackpot).toBe('starfall')
    expect(result.relic).toBe(RELICS[0].id)
    expect(live(engine).legacy.relics).toEqual([RELICS[0].id])
    expect(engine.getSnapshot().relicFound?.id).toBe(RELICS[0].id)
    expect(engine.getSnapshot().toasts.some((t) => t.kind === 'relic')).toBe(true)
    expect(engine.getSnapshot().toasts.some((t) => t.kind === 'jackpot')).toBe(true)
    expect(live(engine).unlockedAchievements).toContain('curiosity')
    // Passing the forge on keeps it.
    live(engine).totalProduced = LEGACY.unlockAt
    expect(engine.retire()).toBeGreaterThan(0)
    expect(live(engine).legacy.relics).toEqual([RELICS[0].id])
  })

  it('drop rates are what the README says, and the very first chance always brings one', () => {
    expect(RELIC_DROPS).toEqual({ legendaryOrder: 0.25, starfall: 0.4 })
    expect(relicChance(0.25, 0)).toBe(1)
    expect(relicChance(0.25, 1)).toBe(0.25)
  })

  it('the Meteor Shard takes iron off the anvil', () => {
    const state = { ...createInitialState(0), anvil: 4 }
    const plain = getAnvilIronCost(state)
    const shard = getAnvilIronCost({ ...state, legacy: { ...state.legacy, relics: ['meteor_shard'] } })
    expect(shard).toBe(Math.ceil(plain * 0.8))
  })

  it('survive a save, unknown ones dropped', () => {
    const state = createInitialState(T0)
    state.legacy = { ...state.legacy, relics: ['wyrm_scale', 'star_nail'] }
    state.guild = { charter: 3 }
    const raw = JSON.parse(serializeState(state, T0) ?? 'null')
    raw.legacy.relics.push('ghost', 'wyrm_scale')
    raw.guild.nope = 2
    const back = parseSave(JSON.stringify(raw)).state
    expect(back?.legacy.relics).toEqual(['wyrm_scale', 'star_nail'])
    expect(back?.guild).toEqual({ charter: 3 })
    expect(RELIC_MAP.wyrm_scale.effect).toBe('luck')
  })

  it('a 0.6 save gets an empty Guild Hall and no relics', () => {
    const state = createInitialState(T0)
    const raw = JSON.parse(serializeState(state, T0) ?? 'null')
    raw.version = 7
    delete raw.guild
    delete raw.legacy.relics
    const back = parseSave(JSON.stringify(raw)).state
    expect(back?.guild).toEqual({})
    expect(back?.legacy.relics).toEqual([])
  })
})

describe('anvil powers (v0.7)', () => {
  const formLevel = (id: string) => ANVIL_FORMS.findIndex((f) => f.id === id) * ANVIL.levelsPerForm + 1

  it('steel: every tenth strike of a steady rhythm rings true', () => {
    const { engine, clock } = makeEngine(() => 0.5)
    live(engine).anvil = formLevel('steel')
    live(engine).ingots = 1000
    expect(engine.buyProducer('apprentice', 1)).toBe(true) // recalculates
    const gains: number[] = []
    const rings: boolean[] = []
    for (let i = 0; i < 20; i++) {
      clock.t += 100
      const r = engine.click()
      gains.push(r.gain)
      rings.push(r.ringing)
    }
    expect(rings.filter(Boolean)).toHaveLength(2)
    expect(rings[9]).toBe(true)
    expect(rings[19]).toBe(true)
    const perk = ANVIL_FORMS.find((f) => f.id === 'steel')!.perk
    expect(gains[9]).toBeCloseTo(gains[8] * (perk.type === 'rhythm' ? perk.multiplier : 0), 5)
    // A pause longer than the combo's grace starts the rhythm over.
    clock.t += BALANCE.combo.graceMs + 500
    for (let i = 0; i < 9; i++) {
      clock.t += 100
      expect(engine.click().ringing).toBe(false)
    }
    clock.t += 100
    expect(engine.click().ringing).toBe(true)
  })

  it('crystal (v0.7.4): full after 40 strikes, it sings and the workers produce ×2 for 10 s', () => {
    const { engine, clock } = makeEngine(() => 0.5)
    const s = live(engine)
    s.anvil = formLevel('crystal')
    s.producers = { blacksmith: 100 }
    s.ingots = 1000
    expect(engine.buyProducer('apprentice', 1)).toBe(true)
    const pps = live(engine).productionPerSecond
    let songs = 0
    for (let i = 0; i < 40; i++) {
      clock.t += 100
      if (engine.click().song) songs++
      if (i === 19) expect(engine.getSnapshot().anvil.charge).toBeCloseTo(0.5)
    }
    expect(songs).toBe(1)
    const singing = engine.getSnapshot()
    expect(singing.anvil.song).toBeCloseTo(1)
    expect(singing.effectiveProduction).toBeCloseTo(2 * pps)
    expect(singing.effects.some((e) => e.name === 'Crystal Song')).toBe(true)

    // While it sings, strikes do not fill it again.
    for (let i = 0; i < 50; i++) {
      clock.t += 100
      expect(engine.click().song).toBe(false)
    }
    expect(engine.getSnapshot().anvil.charge).toBe(0)
    expect(engine.getSnapshot().anvil.song).toBeCloseTo(0.5)

    // Production really is doubled while it lasts…
    const before = live(engine).ingots
    clock.t += 1000
    engine.tick(clock.t)
    expect(live(engine).ingots - before).toBeCloseTo(2 * pps, 0)

    // …and back to normal once the song is over; the crystal fills again.
    clock.t += 5000
    engine.tick(clock.t)
    const after = engine.getSnapshot()
    expect(after.anvil.song).toBe(0)
    expect(after.effectiveProduction).toBeCloseTo(pps)
    clock.t += 100
    engine.click()
    expect(engine.getSnapshot().anvil.charge).toBeCloseTo(1 / 40)
  })

  it('adamantite: once hot, the combo never cools below its first tier', () => {
    const floor = BALANCE.combo.tiers[0].threshold
    let combo = { count: 0, lastClickAt: 0 }
    for (let i = 1; i <= floor + 5; i++) combo = registerComboClick(combo, i * 100, { graceMs: 0, bonus: 0, floor })
    const later = combo.lastClickAt + 60_000
    expect(getComboCount(combo, later, { graceMs: 0, bonus: 0, floor })).toBe(floor)
    expect(getComboCount(combo, later, { graceMs: 0, bonus: 0 })).toBe(0)
    expect(getComboView(combo, later, { graceMs: 0, bonus: 0, floor }).floor).toBe(floor)
    // Below the floor, it still drains to nothing.
    const cold = { count: 10, lastClickAt: 0 }
    expect(getComboCount(cold, 60_000, { graceMs: 0, bonus: 0, floor })).toBe(0)
  })

  it('the engine keeps the combo hot with an adamantite anvil', () => {
    const { engine, clock } = makeEngine(() => 0.5)
    live(engine).anvil = formLevel('adamantite')
    live(engine).ingots = 1000
    expect(engine.buyProducer('apprentice', 1)).toBe(true)
    for (let i = 0; i < 30; i++) {
      clock.t += 100
      engine.click()
    }
    clock.t += 120_000
    engine.tick(clock.t)
    expect(engine.getSnapshot().combo.count).toBe(BALANCE.combo.tiers[0].threshold)
    expect(engine.getSnapshot().combo.tierName).toBe(BALANCE.combo.tiers[0].name)
  })
})
