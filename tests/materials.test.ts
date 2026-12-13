import { describe, expect, it } from 'vitest'
import { deepMine } from './helpers/mine'
import { BALANCE } from '../src/data/balance'
import { ORDER_CLIENT_MAP, ORDER_CLIENTS } from '../src/data/orders'
import { PRODUCER_MAP } from '../src/data/producers'
import { canDeliverOrder, createOrder, priceOrderMaterial } from '../src/systems/armory'
import { GameEngine } from '../src/systems/engine'
import { addMaterials, getMaterialRates, getMintableCoins, isMaterialDiscovered, MATERIAL_SOURCES } from '../src/systems/materials'
import { createInitialState, createMemoryStorage, parseSave, SAVE_KEY, SAVE_VERSION } from '../src/systems/saveSystem'
import { MILESTONES } from '../src/data/milestones'

const T0 = 1_700_000_000_000
const FURNACE = PRODUCER_MAP.improved_furnace.byproduct!.perSecond

function makeEngine(storage = createMemoryStorage(), start = T0) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.1, attachToDocument: false })
  return { engine, clock, storage }
}

function run(engine: GameEngine, clock: { t: number }, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 100) {
    clock.t += 100
    engine.tick(clock.t)
  }
}

describe('materials', () => {
  it('each order material has a worker that makes it, discovered before its client arrives', () => {
    for (const client of ORDER_CLIENTS) {
      if (!client.material) continue
      expect(MATERIAL_SOURCES[client.material.id]?.length, client.id).toBeGreaterThan(0)
      const milestone = MILESTONES.find((m) => m.id === client.material!.id)!
      expect(milestone.threshold).toBeLessThan(client.unlockAt)
    }
    expect(ORDER_CLIENT_MAP.guard.material).toBeUndefined()
  })

  it('workers make their material only once it is discovered, doubled by their upgrades', () => {
    const base = { ...createInitialState(0), producers: { improved_furnace: 10 } }
    // v0.12: copper is found in the mine, not by producing ingots.
    expect(getMaterialRates({ ...base, totalProduced: 1e9 })).toEqual({})
    expect(isMaterialDiscovered('copper', { totalProduced: 0, mine: deepMine() })).toBe(true)
    expect(isMaterialDiscovered('gold', { totalProduced: 1e6 })).toBe(true)
    expect(getMaterialRates({ ...base, mine: deepMine() }).copper).toBeCloseTo(10 * FURNACE)
    expect(
      getMaterialRates({ ...base, mine: deepMine(), purchasedUpgrades: ['optimized_combustion', 'powerful_bellows'] }).copper,
    ).toBeCloseTo(20 * FURNACE) // own upgrade doubles it, global production upgrades don't
  })

  it('stock grows with time and offline efficiency', () => {
    expect(addMaterials({ copper: 1 }, { copper: 2 }, 10)).toEqual({ copper: 21 })
    expect(addMaterials({}, { copper: 2 }, 10, 0.5)).toEqual({ copper: 10 })
  })

  it('orders ask for minutes of the material, never less than the minimum', () => {
    const soldier = ORDER_CLIENT_MAP.soldier
    expect(priceOrderMaterial(soldier, {})).toBe(soldier.material!.minimum)
    expect(priceOrderMaterial(soldier, { copper: 10 })).toBe(10 * 60 * soldier.material!.minutes)
    const order = createOrder(1, 0, soldier.unlockAt, 100, () => 0.01, { copper: 10 })
    expect(order.clientId).toBe('soldier')
    expect(order.material).toBe('copper')
    expect(canDeliverOrder(order, 1e9, { copper: order.materialAmount! - 1 })).toBe(false)
    expect(canDeliverOrder(order, 1e9, { copper: order.materialAmount! })).toBe(true)
    expect(canDeliverOrder(order, 0, { copper: order.materialAmount! })).toBe(false)
  })

  it('the engine makes copper over time and spends it on delivery', () => {
    const { engine, clock } = makeEngine()
    const s = engine.debugState as { producers: Record<string, number>; totalProduced: number; ingots: number }
    s.producers = { improved_furnace: 10 }
    s.totalProduced = 40_000 // soldiers unlocked
    s.ingots = 40_000
    ;(engine.debugState as { mine: unknown }).mine = deepMine() // v0.12: copper from the mine
    engine.buyProducer('improved_furnace', 1) // recalculates rates
    run(engine, clock, 10_000)
    const copper = engine.debugState.materials.copper ?? 0
    expect(copper).toBeCloseTo(11 * FURNACE * 10, 0)
    const st = engine.debugState as { armory: { orders: unknown[] } }
    st.armory.orders = [
      { id: 1, clientId: 'soldier', itemName: 'Round Shield', icon: 'shield', cost: 100, reward: 10, createdAt: 0, material: 'copper', materialAmount: 15 },
    ]
    ;(engine.debugState as { armory: { nextOrderId: number } }).armory.nextOrderId = 2
    const coins = engine.debugState.goldCoins
    expect(engine.deliverOrder(1)).not.toBeNull()
    expect(engine.debugState.materials.copper).toBeCloseTo(copper - 15, 0)
    expect(engine.debugState.goldCoins).toBe(coins + 10)
  })

  it('gold mints into Gold Coins', () => {
    const { engine } = makeEngine()
    const s = engine.debugState as { materials: Record<string, number> }
    const per = BALANCE.mint.perCoin
    s.materials = { gold: per * 3 + 5 }
    expect(getMintableCoins(s.materials)).toBe(3)
    expect(engine.mintCoins(1)).toBe(1)
    expect(engine.mintCoins('all')).toBe(2)
    expect(engine.mintCoins('all')).toBe(0)
    expect(engine.debugState.goldCoins).toBe(3)
    expect(engine.debugState.totalGoldCoins).toBe(3)
    expect(engine.debugState.materials.gold).toBeCloseTo(5)
  })

  it('materials are made while away, at the offline rate', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(storage)
    const s = first.engine.debugState as { producers: Record<string, number>; totalProduced: number; ingots: number }
    s.producers = { improved_furnace: 4 }
    s.totalProduced = 20_000
    s.ingots = 20_000
    ;(first.engine.debugState as { mine: unknown }).mine = deepMine()
    first.engine.buyProducer('improved_furnace', 1)
    first.engine.save(first.clock.t)
    const before = first.engine.debugState.materials.copper ?? 0
    const { engine } = makeEngine(storage, first.clock.t + 3600_000)
    const made = (engine.debugState.materials.copper ?? 0) - before
    expect(made).toBeCloseTo(5 * FURNACE * 3600 * BALANCE.offline.efficiency, 0)
  })

  it('materials made while away follow the same rules as iron (2 h at 50%, then the low fires)', () => {
    const storage = createMemoryStorage()
    const first = makeEngine(storage)
    const s = first.engine.debugState as { producers: Record<string, number>; totalProduced: number; ingots: number }
    s.producers = { improved_furnace: 4 }
    s.totalProduced = 20_000
    s.ingots = 20_000
    ;(first.engine.debugState as { mine: unknown }).mine = deepMine()
    first.engine.buyProducer('improved_furnace', 1)
    first.engine.save(first.clock.t)
    const before = first.engine.debugState.materials.copper ?? 0
    const { engine } = makeEngine(storage, first.clock.t + 2 * 86_400_000)
    const made = (engine.debugState.materials.copper ?? 0) - before
    const o = BALANCE.offline
    expect(made).toBeCloseTo(5 * FURNACE * (o.maxSeconds * o.efficiency + o.slowSeconds * o.slowEfficiency), 0)
    expect(engine.getSnapshot().offlineReport?.materials?.copper).toBeCloseTo(made, 0)
  })

  it('a 0.2 save loads with an empty material stock and stays valid', () => {
    const v3 = { ...createInitialState(T0), version: 3 } as Record<string, unknown>
    delete v3.materials
    const { state } = parseSave(JSON.stringify(v3))
    expect(state?.version).toBe(SAVE_VERSION)
    expect(state?.materials).toEqual({})
    const storage = createMemoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(v3))
    expect(makeEngine(storage).engine.debugState.materials).toEqual({})
  })
})
