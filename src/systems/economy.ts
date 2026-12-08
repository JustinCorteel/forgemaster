import { BALANCE } from '../data/balance'
import type { BuyMode, ProducerDef, PurchaseQuote } from '../types/game'

/** Tolerance used for every affordability check and for displayed balances. */
export const EPSILON = 1e-6

/** Price of the next unit: ceil(BaseCost × 1.15^owned). Prices are whole ingots. */
export function getUnitPrice(baseCost: number, owned: number): number {
  const raw = baseCost * BALANCE.priceGrowth ** owned
  // Guard against float noise turning an exact integer into the next one up.
  return Math.ceil(raw - EPSILON)
}

/** Total price of buying `quantity` units, starting with `owned` already owned. */
export function getBulkPrice(baseCost: number, owned: number, quantity: number): number {
  let total = 0
  for (let i = 0; i < quantity; i++) total += getUnitPrice(baseCost, owned + i)
  return total
}

/** Largest quantity whose total price fits the budget. */
export function getMaxAffordable(
  baseCost: number,
  owned: number,
  budget: number,
  limit = 100_000,
): { quantity: number; cost: number } {
  let quantity = 0
  let cost = 0
  while (quantity < limit) {
    const next = getUnitPrice(baseCost, owned + quantity)
    if (!canAfford(budget, cost + next)) break
    cost += next
    quantity++
  }
  return { quantity, cost }
}

export function canAfford(budget: number, cost: number): boolean {
  return budget + EPSILON >= cost
}

/** What a purchase in the given mode would buy and cost right now. */
/** `priceFactor`: worker price multiplier from the Old Masters (Hesta), 1 by default. */
export function getPurchaseQuote(
  def: ProducerDef,
  owned: number,
  budget: number,
  mode: BuyMode,
  priceFactor = 1,
): PurchaseQuote {
  const baseCost = def.baseCost * priceFactor
  if (mode === 'max') {
    const { quantity, cost } = getMaxAffordable(baseCost, owned, budget)
    if (quantity === 0) {
      // Nothing affordable: show the price of a single unit, disabled.
      return { quantity: 0, cost: getUnitPrice(baseCost, owned), affordable: false }
    }
    return { quantity, cost, affordable: true }
  }
  const cost = getBulkPrice(baseCost, owned, mode)
  return { quantity: mode, cost, affordable: canAfford(budget, cost) }
}
