import { describe, expect, it } from 'vitest'
import { BALANCE } from '../src/data/balance'
import { ORDER_CLIENTS } from '../src/data/orders'
import { TOOL_MAP } from '../src/data/tools'
import {
  createOrder,
  EMPTY_ARMORY,
  gainReputation,
  getCoinDropValue,
  getReputationTarget,
  priceOrder,
} from '../src/systems/armory'
import { GameEngine } from '../src/systems/engine'
import { createMemoryStorage } from '../src/systems/saveSystem'
import { describeToolTotal, getToolEffects } from '../src/systems/tools'
import type { GameState } from '../src/types/game'

const T0 = 1_700_000_000_000

function makeEngine(random = 0.5) {
  const clock = { t: T0 }
  const engine = new GameEngine({ storage: createMemoryStorage(), now: () => clock.t, random: () => random, attachToDocument: false })
  return { engine, clock }
}

const live = (engine: GameEngine) => engine.debugState as unknown as GameState

describe('armory tools (v0.5.2)', () => {
  it('add up level by level', () => {
    const fx = getToolEffects({ shop_sign: 2, display_rack: 2, coin_mold: 3 })
    expect(fx.reputation).toBeCloseTo(0.85 ** 2)
    expect(fx.armoryCapacity).toBe(2)
    expect(fx.coinChance).toBeCloseTo(0.006)
    expect(getToolEffects({})).toMatchObject({ reputation: 1, armoryCapacity: 0, coinChance: 0 })
  })

  it('say what they do in the workshop', () => {
    expect(describeToolTotal(TOOL_MAP.shop_sign, 1)).toBe('A customer every 4 min 15 s of production, orders 15% cheaper')
    expect(describeToolTotal(TOOL_MAP.display_rack, 2)).toBe(`${BALANCE.armory.capacity + 2} orders can wait`)
    expect(describeToolTotal(TOOL_MAP.coin_mold, 3)).toBe('1 strike in 167 drops Gold Coins')
  })
})

describe('Shop Sign', () => {
  it('brings customers sooner and makes their orders cheaper by as much', () => {
    expect(getReputationTarget(100, 0.5)).toBe(getReputationTarget(100) / 2)
    const guard = ORDER_CLIENTS[0]
    expect(priceOrder(guard, 1000, 0.5)).toBe(priceOrder(guard, 1000) / 2)
    const order = createOrder(1, 0, BALANCE.armory.unlockAt, 1000, () => 0, {}, 0.5)
    // A roll of 0 is a common order: ×0.7 on top of the sign's ×0.5.
    expect(order.rarity).toBe('common')
    expect(order.cost).toBe(priceOrder(guard, 1000, 0.5 * 0.7))
  })

  it('works at once in the engine, on the customer already on the way', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.totalProduced = 1e6
    s.ingots = 1e6
    s.producers = { blacksmith: 50 }
    engine.buyProducer('blacksmith', 1) // recalculates production
    engine.tick(T0) // opens the armory
    const before = live(engine).armory.reputationTarget
    expect(before).toBeGreaterThan(0)
    live(engine).goldCoins = 100
    live(engine).totalGoldCoins = 100
    expect(engine.upgradeTool('shop_sign')).toBe(true)
    expect(live(engine).armory.reputationTarget).toBeLessThan(before)
  })
})

describe('Display Rack', () => {
  it('lets more orders wait on the board', () => {
    const open = gainReputation(EMPTY_ARMORY, 0, 1e6, 10, 0, () => 0) // the first customer walks in
    const full = gainReputation(open, 1e9, 1e6, 10, 0, () => 0)
    expect(full.orders).toHaveLength(BALANCE.armory.capacity)
    const bigger = gainReputation(open, 1e9, 1e6, 10, 0, () => 0, {}, { capacity: BALANCE.armory.capacity + 2 })
    expect(bigger.orders).toHaveLength(BALANCE.armory.capacity + 2)
  })

  it('lets the customer waiting outside in as soon as it is bought', () => {
    const { engine } = makeEngine()
    const s = live(engine)
    s.totalProduced = 1e6
    engine.tick(T0)
    // Fill the board and the bar.
    live(engine).armory = gainReputation(live(engine).armory, 1e9, 1e6, 0, T0, () => 0)
    expect(live(engine).armory.orders).toHaveLength(BALANCE.armory.capacity)
    live(engine).goldCoins = 100
    live(engine).totalGoldCoins = 100
    expect(engine.upgradeTool('display_rack')).toBe(true)
    expect(live(engine).armory.orders).toHaveLength(BALANCE.armory.capacity + 1)
    expect(engine.getSnapshot().armory.capacity).toBe(BALANCE.armory.capacity + 1)
  })
})

describe('Coin Mold', () => {
  it('drops a tenth of what your best customer pays, at least one coin', () => {
    expect(getCoinDropValue(0)).toBe(1)
    expect(getCoinDropValue(1e4)).toBe(1) // guards pay 4
    expect(getCoinDropValue(1e8)).toBe(4) // nobles pay 36
    expect(getCoinDropValue(1e12)).toBe(10) // dragon slayers pay 95
  })

  it('drops coins on a lucky strike, and never without the mold', () => {
    const lucky = makeEngine(0.001)
    expect(lucky.engine.click().coins).toBe(0) // no mold yet
    live(lucky.engine).goldCoins = 20
    live(lucky.engine).totalGoldCoins = 20
    expect(lucky.engine.upgradeTool('coin_mold')).toBe(true)
    lucky.clock.t += 3000
    const strike = lucky.engine.click()
    expect(strike.coins).toBe(1)
    expect(live(lucky.engine).goldCoins).toBe(20 - 15 + 1)
    expect(live(lucky.engine).totalGoldCoins).toBe(21)

    const unlucky = makeEngine(0.5)
    live(unlucky.engine).goldCoins = 20
    live(unlucky.engine).totalGoldCoins = 20
    unlucky.engine.upgradeTool('coin_mold')
    expect(unlucky.engine.click().coins).toBe(0)
  })
})
