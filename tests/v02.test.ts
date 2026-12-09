import { describe, expect, it } from 'vitest'
import { BALANCE } from '../src/data/balance'
import {
  completeOrder,
  EMPTY_ARMORY,
  gainReputation,
  getReputationTarget,
  getStrikeReputation,
  priceOrder,
  roundPrice,
} from '../src/systems/armory'
import { getComboCount, getComboMultiplier } from '../src/systems/combo'
import { GameEngine } from '../src/systems/engine'
import { computeBlessedReward, scheduleNextEvent } from '../src/systems/events'
import { computeClickGain, getClickPower, getClickProductionShare } from '../src/systems/production'
import {
  SAVE_KEY,
  SAVE_VERSION,
  createMemoryStorage,
  parseSave,
  serializeState,
  createInitialState,
} from '../src/systems/saveSystem'
import { getToolEffects } from '../src/systems/tools'
import { ORDER_CLIENT_MAP, ORDER_RARITY_MAP } from '../src/data/orders'
import { TOOL_MAP } from '../src/data/tools'

const T0 = 1_700_000_000_000

function makeEngine(start = T0, storage = createMemoryStorage()) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.5, attachToDocument: false })
  return { engine, clock, storage }
}

const v1Save = {
  version: 1,
  gameVersion: '0.1.0',
  ingots: 500,
  totalProduced: 4000,
  totalClicks: 300,
  producers: { apprentice: 6, blacksmith: 2 },
  purchasedUpgrades: ['steel_hammer'],
  unlockedAchievements: ['first_strike', 'apprentice'],
  clickPower: 2,
  productionPerSecond: 2.6,
  lastSavedAt: T0,
}

describe('save format v2', () => {
  it('migrates a 0.1 save without losing anything', () => {
    const { state } = parseSave(JSON.stringify(v1Save))
    expect(state).not.toBeNull()
    expect(state!.version).toBe(SAVE_VERSION)
    expect(state!.producers).toEqual({ apprentice: 6, blacksmith: 2 })
    expect(state!.purchasedUpgrades).toEqual(['steel_hammer'])
    expect(state!.goldCoins).toBe(0)
    expect(state!.tools).toEqual({})
    expect(state!.armory.orders).toEqual([])
  })

  it('a 0.1 save in storage loads into the 0.2 engine', () => {
    const storage = createMemoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(v1Save))
    const { engine } = makeEngine(T0, storage)
    expect(engine.loadResult.source).toBe('primary')
    expect(engine.debugState.totalClicks).toBe(300)
  })

  it('rejects impossible coin, tool and order data', () => {
    const base = { ...createInitialState(T0), ingots: 10, totalProduced: 10 }
    expect(serializeState({ ...base, goldCoins: 50, totalGoldCoins: 20 }, T0)).toBeNull()
    expect(serializeState({ ...base, tools: { hammer: -1 } }, T0)).toBeNull()
    const order = { id: 5, clientId: 'guard', itemName: 'x', icon: 'sword', cost: 1, reward: 3, createdAt: T0 }
    expect(serializeState({ ...base, armory: { ...EMPTY_ARMORY, orders: [order], nextOrderId: 5 } }, T0)).toBeNull()
    expect(serializeState({ ...base, armory: { ...EMPTY_ARMORY, orders: [order], nextOrderId: 6 } }, T0)).not.toBeNull()
  })
})

describe('single active tab', () => {
  it('a suspended engine never writes the save', () => {
    const { engine, storage } = makeEngine()
    engine.click()
    engine.save()
    const before = storage.getItem(SAVE_KEY)
    engine.suspend()
    engine.click()
    expect(engine.save()).toBe(false)
    expect(storage.getItem(SAVE_KEY)).toBe(before)
    expect(engine.getSnapshot().active).toBe(false)
  })

  it('resuming picks up what the other tab saved', () => {
    const storage = createMemoryStorage()
    const a = makeEngine(T0, storage)
    const b = makeEngine(T0, storage)
    b.engine.suspend()
    for (let i = 0; i < 30; i++) {
      a.clock.t += 50
      a.engine.click()
    }
    a.engine.save(a.clock.t)
    b.clock.t = a.clock.t + 100
    b.engine.resume()
    expect(b.engine.debugState.totalClicks).toBe(30)
    b.engine.stop()
  })
})

/** Product of the first `levels` hammer multipliers. */
const hammerUpTo = (levels: number) =>
  TOOL_MAP.hammer.levels
    .slice(0, levels)
    .reduce((m, l) => m * (l.effect.type === 'clickMultiplier' ? l.effect.value : 1), 1)

describe('tool workshop', () => {
  it('stacks levels within a tool and keeps roles separate', () => {
    const fx = getToolEffects({ hammer: 2, bellows: 2, tongs: 3 })
    expect(fx.clickMultiplier).toBe(hammerUpTo(2))
    expect(fx.clickProductionShare).toBe(0) // the share now comes from the Anvil tab
    expect(getToolEffects({ anvil: 5 })).toEqual(getToolEffects({})) // a stray 0.3 anvil level does nothing
    expect(fx.combo).toEqual({ graceMs: 1000, bonus: 0.15 })
    expect(fx.events).toEqual({ rewardMultiplier: 1.5, frequency: 1.25, duration: 1.5 })
    expect(getToolEffects({ hammer: 99 }).clickMultiplier).toBe(hammerUpTo(TOOL_MAP.hammer.levels.length)) // capped at max level
  })

  it('hammers multiply the base strike only; the weight and the anvil add a share of production', () => {
    const purchased = ['steel_hammer']
    const tools = { hammer: 1 }
    const power = 2 * hammerUpTo(1) // 1 × 2 (upgrade) × first hammer
    expect(getClickPower(purchased, tools)).toBe(power)
    expect(getClickProductionShare(purchased, tools, 0, 2)).toBeCloseTo(0.01) // two levels of weight (v0.9.1)
    expect(getClickProductionShare(purchased, tools, 1, 2)).toBeCloseTo(0.02) // + 1% from a level-1 anvil
    const gain = computeClickGain({
      clickPower: power,
      productionPerSecond: 1000,
      productionShare: 0.02,
      comboMultiplier: 1,
      temporaryMultiplier: 1,
    })
    expect(gain).toBe(power + 20) // the hammer did not multiply the 20 from production
  })

  it('bellows extend the combo and raise reached tiers only', () => {
    const mods = { graceMs: 1000, bonus: 0.15 }
    const combo = { count: 30, lastClickAt: 0 }
    expect(getComboCount(combo, 2900, mods)).toBe(30)
    expect(getComboCount(combo, 2900)).toBeLessThan(30)
    expect(getComboMultiplier(10, mods)).toBe(1)
    expect(getComboMultiplier(30, mods)).toBeCloseTo(1.4)
  })

  it('tongs scale rewards and event frequency', () => {
    expect(computeBlessedReward(10, 1, 1.5)).toBe(900)
    const plain = scheduleNextEvent(0, () => 0.5)
    const faster = scheduleNextEvent(0, () => 0.5, false, 1.25)
    expect(faster).toBeCloseTo(plain / 1.25)
  })

  it('upgrading costs Gold Coins and stops at the last level', () => {
    const { engine } = makeEngine()
    expect(engine.upgradeTool('hammer')).toBe(false) // no coins
    const s = engine.debugState as { goldCoins: number; totalGoldCoins: number }
    const levels = TOOL_MAP.hammer.levels.length
    const total = TOOL_MAP.hammer.levels.reduce((sum, l) => sum + l.cost, 0)
    s.goldCoins = total + 50
    s.totalGoldCoins = total + 50
    for (let i = 0; i < levels; i++) expect(engine.upgradeTool('hammer')).toBe(true)
    expect(engine.upgradeTool('hammer')).toBe(false)
    expect(engine.debugState.tools.hammer).toBe(levels)
    expect(engine.debugState.goldCoins).toBe(50)
    expect(engine.debugState.clickPower).toBe(hammerUpTo(levels))
  })
})

describe('armory: customers come as the forge works', () => {
  const random = () => 0.5

  // v0.9: the armory opens at 20,000 ingots produced (it was 1,000), once the forge is going.
  const OPEN = BALANCE.armory.unlockAt

  it('stays closed before its threshold, then opens with one order', () => {
    expect(OPEN).toBe(20_000)
    expect(gainReputation(EMPTY_ARMORY, 500, OPEN - 1, 1, T0, random)).toBe(EMPTY_ARMORY)
    const a = gainReputation(EMPTY_ARMORY, 0, OPEN, 1, T0, random)
    expect(a.orders).toHaveLength(1)
    expect(a.reputationTarget).toBe(getReputationTarget(1))
    expect(a.reputation).toBe(0)
  })

  it('production fills the bar; a full board keeps one customer waiting', () => {
    const pps = 10
    let a = gainReputation(EMPTY_ARMORY, 0, 25_000, pps, T0, random)
    const target = a.reputationTarget
    expect(target).toBe(300 * pps) // five minutes of passive production
    a = gainReputation(a, target - 1, 25_000, pps, T0, random)
    expect(a.orders).toHaveLength(1)
    a = gainReputation(a, 1, 25_000, pps, T0, random)
    expect(a.orders).toHaveLength(2)
    a = gainReputation(a, target * 10, 25_000, pps, T0, random) // a long absence
    expect(a.orders).toHaveLength(3)
    expect(a.reputation).toBe(a.reputationTarget) // bar full: a customer waits outside
    a = completeOrder(a, a.orders[0].id)
    expect(a.orders).toHaveLength(2)
    a = gainReputation(a, 0, 25_000, pps, T0, random)
    expect(a.orders).toHaveLength(3) // the waiting customer came in
    expect(a.delivered).toBe(1)
  })

  it('strikes count extra towards the next customer', () => {
    const { engine, clock } = makeEngine()
    const s = engine.debugState as { ingots: number; totalProduced: number }
    s.ingots = 25_000
    s.totalProduced = 25_000
    engine.buyProducer('blacksmith', 1)
    clock.t += 100
    engine.tick(clock.t)
    const before = engine.debugState.armory.reputation
    const gain = engine.click().gain
    const after = engine.debugState.armory.reputation
    expect(gain).toBeGreaterThan(0)
    expect(after - before).toBeCloseTo(getStrikeReputation(engine.debugState.productionPerSecond), 6)
  })

  it('customers keep coming while the game is closed', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(T0, storage)
    const s = first.engine.debugState as { ingots: number; totalProduced: number }
    s.ingots = 50_000
    s.totalProduced = 50_000
    first.engine.buyProducer('mechanical_hammer', 'max')
    first.clock.t += 100
    first.engine.tick(first.clock.t)
    first.engine.save(first.clock.t)
    const { engine } = makeEngine(first.clock.t + 3 * 3600_000, storage)
    engine.collectOfflineReward()
    expect(engine.debugState.armory.orders).toHaveLength(3)
  })

  it('prices orders on current production, never below the minimum', () => {
    const guard = ORDER_CLIENT_MAP.guard
    expect(priceOrder(guard, 0)).toBe(150)
    expect(priceOrder(guard, 1000)).toBe(roundPrice(guard.productionMinutes * 60 * 1000))
    expect(priceOrder(guard, 1000)).toBe(30_000) // half a minute of 1,000/s
    expect(roundPrice(12_345)).toBe(13_000)
  })

  it('delivering costs iron and pays Gold Coins', () => {
    const { engine, clock } = makeEngine()
    const s = engine.debugState as { ingots: number; totalProduced: number }
    s.ingots = 25_000
    s.totalProduced = 25_000
    clock.t += 100
    engine.tick(clock.t)
    const order = engine.debugState.armory.orders[0]
    expect(order).toBeDefined()
    const delivered = engine.deliverOrder(order.id)
    // The Town Guard's reward, times the order's rarity (v0.6.1).
    const rarity = ORDER_RARITY_MAP[order.rarity ?? 'common']
    expect(delivered?.reward).toBe(Math.max(1, Math.round(ORDER_CLIENT_MAP.guard.reward * rarity.reward)))
    expect(engine.debugState.goldCoins).toBe(delivered?.reward)
    expect(engine.debugState.ingots).toBeCloseTo(25_000 - order.cost, 3)
    expect(engine.deliverOrder(order.id)).toBeNull() // once only
  })

  it('a 0.2.0 save (order timer) keeps its waiting orders', () => {
    const order = { id: 2, clientId: 'guard', itemName: "Guard's Sword", icon: 'sword', cost: 150, reward: 4, createdAt: T0 }
    const v2 = {
      ...v1Save,
      version: 2,
      goldCoins: 4,
      totalGoldCoins: 8,
      tools: { hammer: 1 },
      armory: { orders: [order], nextOrderAt: T0 + 60_000, delivered: 1, nextOrderId: 3 },
    }
    const { state } = parseSave(JSON.stringify(v2))
    expect(state?.version).toBe(SAVE_VERSION)
    expect(state?.armory.orders).toEqual([order])
    expect(state?.armory.reputation).toBe(0)
    expect(state?.tools).toEqual({ hammer: 1 })
  })
})
