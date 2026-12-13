import { BALANCE } from '../data/balance'
import { legendFor } from '../data/legends'
import { ORDER_CLIENTS, ORDER_RARITIES } from '../data/orders'
import type { ArmoryOrder, ArmoryState, OrderClientDef, OrderRarityDef } from '../types/game'
import type { RandomFn } from './events'

// Customers come as the forge works: every ingot produced (passive, strikes, events,
// offline) adds reputation, and each strike adds a bonus. When the reputation bar is
// full, a customer arrives with an order. No clock to wait for.

const { unlockAt, capacity, newestClientWeight, reputationSeconds, minimumReputation, strikeBonusSeconds } =
  BALANCE.armory

export const EMPTY_ARMORY: ArmoryState = { orders: [], reputation: 0, reputationTarget: 0, delivered: 0, nextOrderId: 1 }

export function isArmoryUnlocked(totalProduced: number): boolean {
  return totalProduced + 1e-9 >= unlockAt
}

export function getUnlockedClients(totalProduced: number): OrderClientDef[] {
  return ORDER_CLIENTS.filter((c) => totalProduced + 1e-9 >= c.unlockAt)
}

/**
 * v0.12: the customers who can come now. One who asks for a material only comes once the forge
 * makes it (copper waits for the mine's copper vein). The first customer always can.
 */
export function getOrderingClients(totalProduced: number, materialRates: Readonly<Record<string, number>>): OrderClientDef[] {
  const clients = getUnlockedClients(totalProduced).filter((c) => !c.material || (materialRates[c.material.id] ?? 0) > 0)
  return clients.length ? clients : ORDER_CLIENTS.slice(0, 1)
}

/** The newest client tier gets `newestClientWeight` of orders; older tiers share the rest. */
export function pickClient(clients: readonly OrderClientDef[], random: RandomFn): OrderClientDef {
  if (clients.length === 1) return clients[0]
  const roll = random()
  if (roll < newestClientWeight) return clients[clients.length - 1]
  const older = clients.slice(0, -1)
  const index = Math.min(older.length - 1, Math.floor(((roll - newestClientWeight) / (1 - newestClientWeight)) * older.length))
  return older[index]
}

/**
 * Rolls how rare an order is (v0.6.1): half are common, one in fifty is legendary.
 * `luck` (v0.7: Trade Routes, the Merchant Princes' seal) multiplies the weight of every tier
 * above common, so rare orders get more frequent without commons ever disappearing.
 */
export function rollRarity(random: RandomFn, luck = 1): OrderRarityDef {
  const weights = ORDER_RARITIES.map((r) => (r.id === 'common' ? r.chance : r.chance * luck))
  let roll = random() * weights.reduce((sum, w) => sum + w, 0)
  for (let i = 0; i < ORDER_RARITIES.length; i++) {
    if (roll < weights[i]) return ORDER_RARITIES[i]
    roll -= weights[i]
  }
  return ORDER_RARITIES[0]
}

/** Gold Coins an order from this client at this rarity pays, before the anvil and legacy bonuses. */
export function getOrderBaseReward(client: OrderClientDef, rarity: OrderRarityDef): number {
  return Math.max(1, Math.round(client.reward * rarity.reward))
}

/** Rounds up to two significant digits: 12,345 → 13,000. */
export function roundPrice(value: number): number {
  if (value < 100) return Math.ceil(value)
  const magnitude = 10 ** (Math.floor(Math.log10(value)) - 1)
  return Math.ceil(value / magnitude - 1e-9) * magnitude
}

/** `factor`: the Shop Sign brings customers sooner and makes their orders cheaper by as much. */
export function priceOrder(client: OrderClientDef, productionPerSecond: number, factor = 1): number {
  return roundPrice(Math.max(client.minimumCost, client.productionMinutes * 60 * productionPerSecond) * factor)
}

/** Material an order needs: `minutes` of that material's current production, at least `minimum`. */
export function priceOrderMaterial(
  client: OrderClientDef,
  materialRates: Readonly<Record<string, number>>,
  factor = 1,
): number {
  if (!client.material) return 0
  const rate = materialRates[client.material.id] ?? 0
  return roundPrice(Math.max(client.material.minimum, client.material.minutes * 60 * rate) * factor)
}

/** Enough iron and enough of the order's material. */
export function canDeliverOrder(
  order: ArmoryOrder,
  ingots: number,
  materials: Readonly<Record<string, number>>,
): boolean {
  if (ingots + 1e-9 < order.cost) return false
  if (order.material && order.materialAmount) return (materials[order.material] ?? 0) + 1e-9 >= order.materialAmount
  return true
}

/**
 * Reputation needed for the next customer: `reputationSeconds` of passive production,
 * × `factor` (the Shop Sign brings it down).
 */
export function getReputationTarget(productionPerSecond: number, factor = 1): number {
  return roundPrice(Math.max(minimumReputation * factor, reputationSeconds * productionPerSecond * factor))
}

/** Workshop bonuses on the armory (tools tab). */
export interface ArmoryBonus {
  /** Orders that can wait on the board (Display Rack adds to it). */
  capacity?: number
  /**
   * Shop Sign: multiplier on the reputation each customer needs, and on what their orders
   * cost. More customers, but the same iron spent per hour: more Gold Coins, never a tax.
   */
  reputationFactor?: number
  /** Town Crier (v0.7): multiplier on the reputation each customer needs, orders cost the same. */
  customerFactor?: number
  /** Trade Routes and relics (v0.7): rare orders this many times as likely. */
  rarityLuck?: number
}

/**
 * Gold Coins in one Coin Mold drop: a tenth of what the best customer met so far pays
 * (at least 1), so the mold stays worth having as the customers grow richer.
 */
export function getCoinDropValue(totalProduced: number): number {
  const clients = getUnlockedClients(totalProduced)
  const best = clients.length ? clients[clients.length - 1].reward : 0
  return Math.max(1, Math.round(best / 10))
}

/** Extra reputation for one strike on the anvil. */
export function getStrikeReputation(productionPerSecond: number): number {
  return strikeBonusSeconds * productionPerSecond
}

export function createOrder(
  id: number,
  createdAt: number,
  totalProduced: number,
  productionPerSecond: number,
  random: RandomFn,
  materialRates: Readonly<Record<string, number>> = {},
  costFactor = 1,
  rarityLuck = 1,
): ArmoryOrder {
  const client = pickClient(getOrderingClients(totalProduced, materialRates), random)
  const item = client.items[Math.min(client.items.length - 1, Math.floor(random() * client.items.length))]
  // Rarer orders ask for more iron and material, and pay more Gold Coins.
  const rarity = rollRarity(random, rarityLuck)
  const order: ArmoryOrder = {
    id,
    clientId: client.id,
    itemName: item.name,
    icon: item.icon,
    cost: priceOrder(client, productionPerSecond, costFactor * rarity.cost),
    reward: getOrderBaseReward(client, rarity),
    createdAt,
    rarity: rarity.id,
  }
  // A legendary piece has a name of its own (v0.8.4).
  if (rarity.id === 'legendary') {
    const legend = legendFor(item.name, id)
    if (legend) order.legend = legend.id
  }
  if (client.material) {
    order.material = client.material.id
    order.materialAmount = priceOrderMaterial(client, materialRates, costFactor * rarity.cost)
  }
  return order
}

/**
 * Adds reputation and lets customers in while the bar is full and the board has room.
 * When the board is full the bar stops at 100%: that customer waits outside and comes in
 * as soon as an order is delivered. Pure: returns a new state, or the same one if nothing changed.
 */
export function gainReputation(
  armory: ArmoryState,
  amount: number,
  totalProduced: number,
  productionPerSecond: number,
  now: number,
  random: RandomFn,
  materialRates: Readonly<Record<string, number>> = {},
  bonus: ArmoryBonus = {},
): ArmoryState {
  if (!isArmoryUnlocked(totalProduced)) return armory
  const room = bonus.capacity ?? capacity
  const factor = bonus.reputationFactor ?? 1
  const customers = factor * (bonus.customerFactor ?? 1)
  const orders = [...armory.orders]
  let nextOrderId = armory.nextOrderId
  let target = armory.reputationTarget
  let reputation = armory.reputation + Math.max(0, Number.isFinite(amount) ? amount : 0)
  const add = () => {
    orders.push(
      createOrder(nextOrderId, now, totalProduced, productionPerSecond, random, materialRates, factor, bonus.rarityLuck ?? 1),
    )
    nextOrderId += 1
  }

  if (target === 0) {
    // The armory just opened: the first customer is already waiting.
    if (orders.length === 0 && armory.delivered === 0) add()
    target = getReputationTarget(productionPerSecond, customers)
    reputation = 0
  }
  while (reputation >= target && orders.length < room) {
    add()
    reputation -= target
    target = getReputationTarget(productionPerSecond, customers)
  }
  if (orders.length >= room) reputation = Math.min(reputation, target)

  if (
    orders.length === armory.orders.length &&
    reputation === armory.reputation &&
    target === armory.reputationTarget
  ) {
    return armory
  }
  return { ...armory, orders, nextOrderId, reputation, reputationTarget: target }
}

/** Removes a delivered order. Call gainReputation(…, 0) afterwards to let a waiting customer in. */
export function completeOrder(armory: ArmoryState, orderId: number): ArmoryState {
  return {
    ...armory,
    orders: armory.orders.filter((o) => o.id !== orderId),
    delivered: armory.delivered + 1,
  }
}

/** 0..1 progress towards the next customer. */
export function getReputationProgress(armory: ArmoryState): number {
  return armory.reputationTarget > 0 ? Math.min(1, armory.reputation / armory.reputationTarget) : 0
}

export const ARMORY_CAPACITY = capacity
export const ARMORY_UNLOCK_AT = unlockAt
