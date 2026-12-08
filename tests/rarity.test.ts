import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../src/data/achievements'
import { ORDER_CLIENT_MAP, ORDER_RARITIES, ORDER_RARITY_MAP } from '../src/data/orders'
import { createOrder, getOrderBaseReward, priceOrder, priceOrderMaterial, rollRarity } from '../src/systems/armory'
import { GameEngine } from '../src/systems/engine'
import { createMemoryStorage, parseSave, serializeState } from '../src/systems/saveSystem'
import type { GameState } from '../src/types/game'

const T0 = 1_700_000_000_000

/** Random numbers played back in order (then 0.5 forever). */
function sequence(...values: number[]) {
  let i = 0
  return () => (i < values.length ? values[i++] : 0.5)
}

describe('order rarity (v0.6.1)', () => {
  it('has five tiers whose chances add up to 1, rarer and rarer', () => {
    expect(ORDER_RARITIES.map((r) => r.id)).toEqual(['common', 'uncommon', 'rare', 'epic', 'legendary'])
    expect(ORDER_RARITIES.reduce((sum, r) => sum + r.chance, 0)).toBeCloseTo(1)
    for (let i = 1; i < ORDER_RARITIES.length; i++) {
      const [a, b] = [ORDER_RARITIES[i - 1], ORDER_RARITIES[i]]
      expect(b.chance).toBeLessThan(a.chance)
      expect(b.cost).toBeGreaterThan(a.cost) // costs more
      expect(b.reward).toBeGreaterThan(a.reward) // pays more
      expect(b.reward / b.cost).toBeGreaterThan(a.reward / a.cost) // and is a better deal
    }
  })

  it('keeps the armory about as costly as before, and a little more generous', () => {
    const cost = ORDER_RARITIES.reduce((sum, r) => sum + r.chance * r.cost, 0)
    const reward = ORDER_RARITIES.reduce((sum, r) => sum + r.chance * r.reward, 0)
    expect(cost).toBeGreaterThan(0.95)
    expect(cost).toBeLessThan(1.05)
    expect(reward).toBeGreaterThan(1.1)
    expect(reward).toBeLessThan(1.25)
  })

  it('rolls each tier with its chance', () => {
    expect(rollRarity(() => 0).id).toBe('common')
    expect(rollRarity(() => 0.49).id).toBe('common')
    expect(rollRarity(() => 0.5).id).toBe('uncommon')
    expect(rollRarity(() => 0.8).id).toBe('rare')
    expect(rollRarity(() => 0.93).id).toBe('epic')
    expect(rollRarity(() => 0.99).id).toBe('legendary')
    expect(rollRarity(() => 0.999999).id).toBe('legendary')
  })

  it('a legendary order asks for more iron and material and pays more', () => {
    const soldier = ORDER_CLIENT_MAP.soldier
    const rates = { copper: 1 }
    // client roll (newest tier), item roll, rarity roll
    const order = createOrder(1, 0, 40_000, 1000, sequence(0, 0, 0.995), rates)
    expect(order.clientId).toBe('soldier')
    expect(order.rarity).toBe('legendary')
    expect(order.cost).toBe(priceOrder(soldier, 1000, ORDER_RARITY_MAP.legendary.cost))
    expect(order.materialAmount).toBe(priceOrderMaterial(soldier, rates, ORDER_RARITY_MAP.legendary.cost))
    expect(order.reward).toBe(Math.round(soldier.reward * ORDER_RARITY_MAP.legendary.reward))
    const common = createOrder(2, 0, 40_000, 1000, sequence(0, 0, 0), rates)
    expect(common.rarity).toBe('common')
    expect(order.cost).toBeGreaterThan(common.cost * 4)
    expect(order.reward).toBeGreaterThan(common.reward * 6)
  })

  it('always pays at least one Gold Coin', () => {
    expect(getOrderBaseReward({ ...ORDER_CLIENT_MAP.guard, reward: 1 }, ORDER_RARITY_MAP.common)).toBe(1)
  })

  it('keeps the rarity in saves; an unknown one becomes common; old records start at zero', () => {
    const engine = new GameEngine({ storage: createMemoryStorage(), now: () => T0, random: () => 0.5, attachToDocument: false })
    const state = engine.debugState as unknown as GameState
    state.armory = {
      ...state.armory,
      orders: [
        { id: 1, clientId: 'guard', itemName: "Guard's Sword", icon: 'sword', cost: 500, reward: 21, createdAt: T0, rarity: 'legendary' },
        { id: 2, clientId: 'guard', itemName: 'Belt Dagger', icon: 'dagger', cost: 100, reward: 3, createdAt: T0 },
      ],
      nextOrderId: 3,
    }
    const raw = JSON.parse(serializeState(state, T0) ?? "null")
    raw.armory.orders[1].rarity = 'mythic'
    delete raw.records.legendaryOrders
    const back = parseSave(JSON.stringify(raw)).state
    expect(back?.armory.orders[0].rarity).toBe('legendary')
    expect(back?.armory.orders[1].rarity).toBeUndefined()
    expect(back?.records.legendaryOrders).toBe(0)
  })

  it('delivering a legendary order is counted and unlocks Legend of the Realm', () => {
    expect(ACHIEVEMENTS.some((a) => a.id === 'legend_of_the_realm')).toBe(true)
    const engine = new GameEngine({ storage: createMemoryStorage(), now: () => T0, random: () => 0.5, attachToDocument: false })
    const state = engine.debugState as unknown as GameState
    state.totalProduced = 5_000
    state.ingots = 5_000
    state.armory = {
      ...state.armory,
      orders: [{ id: 1, clientId: 'guard', itemName: "Guard's Sword", icon: 'sword', cost: 500, reward: 21, createdAt: T0, rarity: 'legendary' }],
      reputationTarget: 300,
      nextOrderId: 2,
    }
    expect(engine.deliverOrder(1)?.rarity).toBe('legendary')
    const after = engine.debugState as unknown as GameState
    expect(after.records.legendaryOrders).toBe(1)
    expect(after.goldCoins).toBe(21)
    expect(after.unlockedAchievements).toContain('legend_of_the_realm')
  })
})
