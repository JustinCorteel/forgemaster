import { describe, expect, it } from 'vitest'
import { LEGEND_MAP, LEGENDS, getOrderLegend, legendFor } from '../src/data/legends'
import { ORDER_CLIENTS } from '../src/data/orders'
import { createOrder } from '../src/systems/armory'
import { GameEngine } from '../src/systems/engine'
import { createMemoryStorage, parseSave, serializeState } from '../src/systems/saveSystem'
import type { ArmoryOrder, GameState } from '../src/types/game'

const T0 = 1_700_000_000_000

/** Random numbers played back in order (then 0.5 forever). */
function sequence(...values: number[]) {
  let i = 0
  return () => (i < values.length ? values[i++] : 0.5)
}

const sword = (over: Partial<ArmoryOrder> = {}): ArmoryOrder => ({
  id: 1,
  clientId: 'guard',
  itemName: "Guard's Sword",
  icon: 'sword',
  cost: 500,
  reward: 21,
  createdAt: T0,
  rarity: 'legendary',
  ...over,
})

describe('legendary pieces have names (v0.8.4)', () => {
  it('every item any customer orders has three legends, each name used once, each story short', () => {
    const items = ORDER_CLIENTS.flatMap((c) => c.items.map((i) => i.name))
    expect(new Set(items).size).toBe(items.length) // item names are unique, so they can key the legends
    for (const item of items) expect(LEGENDS[item]?.length, item).toBe(3)
    expect(Object.keys(LEGENDS).sort()).toEqual([...items].sort())
    const all = Object.values(LEGENDS).flat()
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length)
    expect(new Set(all.map((l) => l.name)).size).toBe(all.length)
    for (const l of all) {
      expect(l.lore.length, l.name).toBeLessThan(80)
      expect(LEGEND_MAP[l.id]).toBe(l)
    }
  })

  it('a new legendary order gets a legend for its item; other rarities do not', () => {
    // client roll, item roll, rarity roll
    const legendary = createOrder(7, 0, 40_000, 1000, sequence(0, 0, 0.995), { copper: 1 })
    expect(legendary.rarity).toBe('legendary')
    expect(legendary.legend).toBe(legendFor(legendary.itemName, 7)?.id)
    expect(LEGENDS[legendary.itemName].map((l) => l.id)).toContain(legendary.legend)
    const epic = createOrder(8, 0, 40_000, 1000, sequence(0, 0, 0.95), { copper: 1 })
    expect(epic.rarity).toBe('epic')
    expect(epic.legend).toBeUndefined()
    // Consecutive orders of the same item get different names.
    expect(legendFor("Guard's Sword", 1)?.id).not.toBe(legendFor("Guard's Sword", 2)?.id)
  })

  it('saves keep the legend; legendary orders from older saves get one; others never do', () => {
    const engine = new GameEngine({ storage: createMemoryStorage(), now: () => T0, random: () => 0.5, attachToDocument: false })
    const state = engine.debugState as unknown as GameState
    state.armory = {
      ...state.armory,
      orders: [
        sword({ id: 1, legend: 'lanternbright' }),
        sword({ id: 2 }), // from 0.8.3: no legend yet
        sword({ id: 3, legend: 'no_such_legend' }),
        sword({ id: 4, rarity: 'epic', legend: 'curfew' }),
      ],
      nextOrderId: 5,
    }
    const back = parseSave(serializeState(state, T0) ?? '').state
    const orders = back?.armory.orders ?? []
    expect(orders[0].legend).toBe('lanternbright')
    expect(orders[1].legend).toBe(legendFor("Guard's Sword", 2)?.id)
    expect(orders[2].legend).toBe(legendFor("Guard's Sword", 3)?.id)
    expect(orders[3].legend).toBeUndefined()
    expect(getOrderLegend(orders[3])).toBeUndefined()
  })

  it('the customer arrives and leaves with the piece called by its name', () => {
    const engine = new GameEngine({ storage: createMemoryStorage(), now: () => T0, random: () => 0.5, attachToDocument: false })
    const state = engine.debugState as unknown as GameState
    state.totalProduced = 5_000
    state.ingots = 5_000
    state.armory = { ...state.armory, orders: [sword({ legend: 'curfew' })], reputationTarget: 300, nextOrderId: 2 }
    expect(engine.deliverOrder(1)?.legend).toBe('curfew')
    const toast = engine.getSnapshot().toasts.find((t) => t.kind === 'legend')
    expect(toast?.title).toBe('Curfew')
    expect(toast?.text).toBe(LEGEND_MAP.curfew.lore)
    expect(toast?.rarity).toBe('legendary')
  })
})
