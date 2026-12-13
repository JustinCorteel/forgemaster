import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import type { MineState } from '../src/types/game'
import { ANVIL, ANVIL_FORMS, ANVIL_MAX_LEVEL } from '../src/data/anvil'
import { MILESTONES } from '../src/data/milestones'
import { PRODUCER_MAP } from '../src/data/producers'
import { TOOLS } from '../src/data/tools'
import {
  getAnvilBlocker,
  getAnvilEffects,
  getAnvilForm,
  getAnvilLevelCost,
  getOrderReward,
} from '../src/systems/anvil'
import { GameEngine } from '../src/systems/engine'
import { getClickPower, getClickProductionShare, getProductionPerSecond } from '../src/systems/production'
import {
  createInitialState,
  createMemoryStorage,
  parseSave,
  SAVE_KEY,
  SAVE_VERSION,
  serializeState,
} from '../src/systems/saveSystem'

const T0 = 1_700_000_000_000

function makeEngine(random = 0.5, storage = createMemoryStorage()) {
  const clock = { t: T0 }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => random, attachToDocument: false })
  return { engine, clock }
}

interface Writable {
  ingots: number
  totalProduced: number
  goldCoins: number
  totalGoldCoins: number
  anvil: number
  materials: Record<string, number>
  mine: MineState
}

/** The engine's live state (it is replaced on every recalculation, so read it fresh). */
const live = (engine: GameEngine) => engine.debugState as unknown as Writable

/** Puts the engine just before `level` with plenty of everything. */
function readyFor(engine: GameEngine, level: number, materials: Record<string, number> = {}) {
  const s = live(engine)
  s.anvil = level - 1
  s.ingots = 1e15
  s.totalProduced = 1e15
  s.goldCoins = 10_000
  s.totalGoldCoins = 10_000
  s.materials = materials
  s.mine = deepMine() // v0.12: copper and steel are found in the mine
}

const firstLevelOf = (formIndex: number) => formIndex * ANVIL.levelsPerForm + 1

describe('anvil forms', () => {
  it('eight forms of five levels, each after the first needing a material found along the way', () => {
    expect(ANVIL_FORMS).toHaveLength(8)
    expect(ANVIL_MAX_LEVEL).toBe(40)
    expect(ANVIL_FORMS[0].material).toBeNull()
    let previous = 0
    for (const form of ANVIL_FORMS.slice(1)) {
      const milestone = MILESTONES.find((m) => m.id === form.material)
      expect(milestone, form.id).toBeDefined()
      expect(milestone!.threshold).toBeGreaterThan(previous) // materials come in discovery order
      previous = milestone!.threshold
    }
  })

  it('levels walk through the forms', () => {
    expect(getAnvilForm(0).id).toBe('iron')
    expect(getAnvilForm(5).id).toBe('iron')
    expect(getAnvilForm(6).id).toBe('copper')
    expect(getAnvilForm(ANVIL_MAX_LEVEL).id).toBe('starmetal')
    expect(getAnvilForm(999).id).toBe('starmetal')
  })

  it('each level costs more iron; material and coins grow within a form', () => {
    for (let level = 2; level <= ANVIL_MAX_LEVEL; level++) {
      expect(getAnvilLevelCost(level)!.iron).toBeGreaterThan(getAnvilLevelCost(level - 1)!.iron)
    }
    expect(getAnvilLevelCost(1)).toMatchObject({ iron: ANVIL.ironBase, material: null, coins: 0, newForm: true })
    const copper = ANVIL_FORMS[1]
    expect(getAnvilLevelCost(6)).toMatchObject({ material: 'copper', materialAmount: copper.materialBase, coins: copper.coins, newForm: true })
    expect(getAnvilLevelCost(7)).toMatchObject({ material: 'copper', materialAmount: copper.materialBase * 2, coins: copper.coins * 2, newForm: false })
    expect(getAnvilLevelCost(0)).toBeNull()
    expect(getAnvilLevelCost(ANVIL_MAX_LEVEL + 1)).toBeNull()
  })
})

describe('anvil effects', () => {
  it('a plain anvil does nothing yet', () => {
    expect(getAnvilEffects(0)).toEqual({
      strikeMultiplier: 1,
      productionMultiplier: 1,
      share: 0,
      critChance: 0,
      critMultiplier: 1,
      orderCoins: 0,
      autoPerSecond: 0,
      autoPower: 0,
      rhythmEvery: 0,
      rhythmMultiplier: 1,
      songStrikes: 0,
      songSeconds: 0,
      songMultiplier: 1,
      comboFloor: false,
    })
  })

  it('every level adds to your blow and to production', () => {
    const fx = getAnvilEffects(10)
    expect(fx.strikeMultiplier).toBeCloseTo(1 + 10 * ANVIL.strikePerLevel)
    expect(fx.productionMultiplier).toBeCloseTo(1 + 10 * ANVIL.productionPerLevel)
  })

  it('each new form adds its perk, and perks stay with you', () => {
    expect(getAnvilEffects(1).share).toBeCloseTo(0.01) // iron
    expect(getAnvilEffects(5).critChance).toBe(0)
    expect(getAnvilEffects(firstLevelOf(1))).toMatchObject({ critChance: 0.03, critMultiplier: 5 }) // copper
    // v0.7: steel rings in rhythm, crystal bursts, adamantite keeps the combo hot.
    expect(getAnvilEffects(firstLevelOf(2))).toMatchObject({ share: 0.01, rhythmEvery: 10, rhythmMultiplier: 5 }) // steel
    expect(getAnvilEffects(firstLevelOf(3)).orderCoins).toBeCloseTo(0.25) // gilded
    expect(getAnvilEffects(firstLevelOf(4))).toMatchObject({ critChance: 0.03, critMultiplier: 5, songStrikes: 40 }) // crystal
    expect(getAnvilEffects(firstLevelOf(5))).toMatchObject({ autoPerSecond: 1, autoPower: 0.5 }) // mithril
    expect(getAnvilEffects(firstLevelOf(6))).toMatchObject({ autoPerSecond: 1, comboFloor: true }) // adamantite
    const star = firstLevelOf(7)
    expect(getAnvilEffects(star).strikeMultiplier).toBeCloseTo((1 + star * ANVIL.strikePerLevel) * 3)
  })

  it('production and your blow include the anvil; Strikers do not', () => {
    const apprentices = 10 * PRODUCER_MAP.apprentice.baseProduction
    expect(getProductionPerSecond({ apprentice: 10 }, [], 10)).toBeCloseTo(apprentices * (1 + 10 * ANVIL.productionPerLevel))
    const strikers = 10 * PRODUCER_MAP.striker.clickBonus!
    expect(getClickPower([], {}, { striker: 10 }, 10)).toBeCloseTo(1 + 10 * ANVIL.strikePerLevel + strikers)
    expect(getClickProductionShare([], {}, 1)).toBeCloseTo(0.01)
  })

  it('a gilded anvil makes armory orders pay more', () => {
    const gilded = firstLevelOf(3)
    expect(getOrderReward(10, gilded - 1)).toBe(10)
    expect(getOrderReward(10, gilded)).toBe(13) // 12.5 rounded
    expect(getOrderReward(8, gilded)).toBe(10)
  })
})

describe('reforging', () => {
  it('says what is missing', () => {
    const fresh = { ...createInitialState(0), ingots: 0 }
    expect(getAnvilBlocker(fresh)).toBe('locked') // v0.9: the anvil opens with the first tool
    const base = { ...fresh, guide: { ...fresh.guide, revealed: ['anvil' as const] } }
    expect(getAnvilBlocker(base)).toBe('iron')
    expect(getAnvilBlocker({ ...base, ingots: 1e9 })).toBeNull() // level 1 needs only iron
    const copper = { ...base, anvil: 5, ingots: 1e9 }
    expect(getAnvilBlocker(copper)).toBe('undiscovered')
    expect(getAnvilBlocker({ ...copper, totalProduced: 1e6 })).toBe('undiscovered') // v0.12: in the mine
    expect(getAnvilBlocker({ ...copper, mine: deepMine() })).toBe('material')
    expect(getAnvilBlocker({ ...copper, mine: deepMine(), materials: { copper: 300 } })).toBe('coins')
    expect(getAnvilBlocker({ ...copper, mine: deepMine(), materials: { copper: 300 }, goldCoins: 10 })).toBeNull()
    expect(getAnvilBlocker({ ...base, anvil: ANVIL_MAX_LEVEL })).toBe('max')
  })

  it('pays iron, the material and Gold Coins, and announces a new form', () => {
    const { engine, clock } = makeEngine()
    readyFor(engine, 6, { copper: 1000 })
    engine.tick(clock.t) // clear the milestone toasts the jump to 1e15 ingots brings
    const cost = getAnvilLevelCost(6)!
    expect(engine.upgradeAnvil()).toBe(true)
    const s = live(engine)
    expect(s.anvil).toBe(6)
    expect(s.ingots).toBeCloseTo(1e15 - cost.iron)
    expect(s.materials.copper).toBe(1000 - cost.materialAmount)
    expect(s.goldCoins).toBe(10_000 - cost.coins)
    expect(engine.debugState.clickPower).toBeCloseTo(1 + 6 * ANVIL.strikePerLevel)
    const toast = engine.getSnapshot().toasts.at(-1)
    expect(toast).toMatchObject({ kind: 'anvil', title: ANVIL_FORMS[1].name })
    // Level 7 fits in the copper left, level 8 does not.
    expect(engine.upgradeAnvil()).toBe(true)
    expect(engine.upgradeAnvil()).toBe(false)
    expect(live(engine).anvil).toBe(7)
  })

  it('stops at the last level', () => {
    const { engine } = makeEngine()
    readyFor(engine, ANVIL_MAX_LEVEL + 1)
    expect(engine.upgradeAnvil()).toBe(false)
    expect(live(engine).anvil).toBe(ANVIL_MAX_LEVEL)
  })

  it('copper and crystal anvils land critical strikes', () => {
    const lucky = makeEngine(0.01)
    readyFor(lucky.engine, 6, { copper: 1000 })
    lucky.engine.upgradeAnvil()
    lucky.clock.t += 3000
    const strike = lucky.engine.click()
    expect(strike.isCritical).toBe(true)
    expect(strike.gain).toBeCloseTo(lucky.engine.debugState.clickPower * 5)

    const unlucky = makeEngine(0.5)
    readyFor(unlucky.engine, 6, { copper: 1000 })
    unlucky.engine.upgradeAnvil()
    unlucky.clock.t += 3000
    expect(unlucky.engine.click().isCritical).toBe(false)
  })

  it('a mithril anvil strikes on its own while the forge is open', () => {
    const { engine, clock } = makeEngine()
    readyFor(engine, firstLevelOf(5), { mithril: 1e6 })
    expect(engine.upgradeAnvil()).toBe(true)
    live(engine).ingots = 0 // at 1e15, a double can't hold the extra 1.15 per strike
    const before = 0
    for (let i = 0; i < 100; i++) {
      clock.t += 100
      engine.tick(clock.t)
    }
    const power = engine.debugState.clickPower
    expect(engine.getSnapshot().anvil.autoStrikes).toBe(10)
    expect(live(engine).ingots - before).toBeCloseTo(10 * power * 0.5)
  })
})

describe('saves', () => {
  it('the Anvil tool left the workshop', () => {
    expect(TOOLS.map((t) => t.id)).toEqual(['hammer', 'bellows', 'tongs', 'shop_sign', 'display_rack', 'coin_mold'])
  })

  it('a 0.3 save gets back the Gold Coins spent on the Anvil tool', () => {
    const v4 = { ...createInitialState(T0), version: 4, tools: { hammer: 2, anvil: 3 }, goldCoins: 7, totalGoldCoins: 200 } as Record<string, unknown>
    delete v4.anvil
    const { state } = parseSave(JSON.stringify(v4))
    expect(state?.version).toBe(SAVE_VERSION)
    expect(state?.tools).toEqual({ hammer: 2 })
    expect(state?.goldCoins).toBe(7 + 5 + 18 + 65)
    expect(state?.anvil).toBe(0)
    const storage = createMemoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(v4))
    const { engine } = makeEngine(0.5, storage)
    expect(engine.loadResult.source).toBe('primary')
    expect(engine.debugState.goldCoins).toBe(95)
  })

  it('keeps the anvil level and rejects nonsense', () => {
    const base = { ...createInitialState(T0), ingots: 10, totalProduced: 10 }
    const saved = serializeState({ ...base, anvil: 12 }, T0)
    expect(parseSave(saved!).state?.anvil).toBe(12)
    expect(serializeState({ ...base, anvil: -1 }, T0)).toBeNull()
    expect(serializeState({ ...base, anvil: Number.NaN }, T0)).toBeNull()
    expect(parseSave(serializeState({ ...base, anvil: 99 }, T0)!).state?.anvil).toBe(ANVIL_MAX_LEVEL)
  })
})
