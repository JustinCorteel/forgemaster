import { ANVIL_MAX_LEVEL } from '../data/anvil'
import { MERCHANT, SCROLLS } from '../data/merchant'
import { MILESTONES } from '../data/milestones'
import { PRODUCERS } from '../data/producers'
import type { GameState, ProducerDef, ScrollDef, ScrollRarity } from '../types/game'
import { formatCompact, formatDuration, formatNumber } from '../utils/format'
import { getAnvilLevelCost } from './anvil'
import { getUnitPrice } from './economy'
import type { RandomFn } from './events'
import { getLegacyBoosts } from './legacy'
import { isMaterialDiscovered } from './materials'
import { getUnlockedClients, isArmoryUnlocked } from './armory'
import { isProducerAvailable } from './production'

type MerchantView = Pick<
  GameState,
  'productionPerSecond' | 'producers' | 'totalProduced' | 'anvil' | 'merchant' | 'legacy' | 'materials'
>

/** Ingots for `minutes` of current production. */
export function scrollIngots(state: MerchantView, minutes: number): number {
  return state.productionPerSecond * minutes * 60
}

/** Gold Coins for `customers` times the best customer's reward. */
export function scrollCoins(state: MerchantView, customers: number): number {
  const clients = getUnlockedClients(state.totalProduced)
  return clients.length ? clients[clients.length - 1].reward * customers : 0
}

/** The material a cart brings: what the next anvil level needs, else the newest one being made. */
export function scrollMaterial(
  state: MerchantView,
  rates: Readonly<Record<string, number>>,
  minutes: number,
): { id: string; amount: number } | null {
  const next = getAnvilLevelCost(state.anvil + 1)
  const candidates = [
    ...(next?.material ? [next.material] : []),
    ...[...MILESTONES].reverse().map((m) => m.id),
  ]
  for (const id of candidates) {
    if (!isMaterialDiscovered(id, state.totalProduced)) continue
    const rate = rates[id] ?? 0
    if (rate > 0) return { id, amount: Math.max(1, Math.ceil(rate * minutes * 60)) }
  }
  return null
}

/** Your newest producing worker, and how many `minutes` of production would buy. */
export function scrollWorkers(state: MerchantView, minutes: number): { def: ProducerDef; count: number } | null {
  const budget = scrollIngots(state, minutes)
  if (!(budget > 0)) return null
  const owned = [...PRODUCERS]
    .reverse()
    .find((p) => (state.producers[p.id] ?? 0) > 0 && p.baseProduction > 0 && isProducerAvailable(p, state))
  if (!owned) return null
  const factor = getLegacyBoosts(state.legacy).workerPrice
  const n = state.producers[owned.id] ?? 0
  let count = 0
  let spent = 0
  for (;;) {
    const price = getUnitPrice(owned.baseCost * factor, n + count)
    if (spent + price > budget || count >= 1000) break
    spent += price
    count++
  }
  return { def: owned, count: Math.max(1, count) }
}

/** Whether a scroll makes sense right now (no cart without materials, no coins before the armory…). */
export function isScrollAvailable(
  def: ScrollDef,
  state: MerchantView,
  rates: Readonly<Record<string, number>>,
): boolean {
  switch (def.effect.type) {
    case 'coins':
      return isArmoryUnlocked(state.totalProduced)
    case 'material':
      return scrollMaterial(state, rates, def.effect.minutes) !== null
    case 'workers':
      return scrollWorkers(state, def.effect.minutes) !== null
    case 'anvilDiscount':
      return state.anvil < ANVIL_MAX_LEVEL && state.merchant.anvilDiscount === 0
    case 'blessing':
      return state.merchant.blessings < def.effect.max
    case 'ingots':
    case 'productionFrenzy':
    case 'wager':
      return state.productionPerSecond > 0
    default:
      return true
  }
}

/** Three different scrolls, each slot rolling its rarity first (falls back to any rarity left). */
export function drawOffer(
  random: RandomFn,
  state: MerchantView,
  rates: Readonly<Record<string, number>>,
): string[] {
  const pool = SCROLLS.filter((s) => isScrollAvailable(s, state, rates))
  const offer: string[] = []
  const w = MERCHANT.rarityWeights
  while (offer.length < MERCHANT.scrollsPerVisit && offer.length < pool.length) {
    const roll = random()
    const rarity: ScrollRarity = roll < w.epic ? 'epic' : roll < w.epic + w.rare ? 'rare' : 'common'
    const left = pool.filter((s) => !offer.includes(s.id))
    const ofRarity = left.filter((s) => s.rarity === rarity)
    const from = ofRarity.length ? ofRarity : left
    offer.push(from[Math.min(from.length - 1, Math.floor(random() * from.length))].id)
  }
  return offer
}

const secs = (s: number) => formatDuration(s)

/** What a scroll does, with today's numbers ("+12.3M ingots now"). */
export function describeScroll(
  def: ScrollDef,
  state: MerchantView,
  rates: Readonly<Record<string, number>>,
): string {
  const e = def.effect
  switch (e.type) {
    case 'productionFrenzy':
      return `Production ×${e.multiplier} for ${secs(e.seconds)}`
    case 'clickFrenzy':
      return `Strikes ×${e.multiplier} for ${secs(e.seconds)}`
    case 'ingots':
      return `+${formatCompact(scrollIngots(state, e.minutes))} ingots now (${e.minutes} min of production)`
    case 'coins':
      return `+${formatNumber(scrollCoins(state, e.customers))} Gold Coins now`
    case 'material': {
      const m = scrollMaterial(state, rates, e.minutes)
      const name = MILESTONES.find((x) => x.id === m?.id)?.resource.toLowerCase() ?? 'material'
      return m ? `+${formatNumber(m.amount)} ${name} now` : 'Nothing to bring yet'
    }
    case 'workers': {
      const w = scrollWorkers(state, e.minutes)
      if (!w) return 'No workers to send yet'
      return `+${w.count} ${w.count > 1 ? (w.def.plural ?? `${w.def.name}s`) : w.def.name}, free`
    }
    case 'comboLock':
      return `Your combo stays at its peak for ${secs(e.seconds)}`
    case 'luck':
      return `Golden Sparks ${e.multiplier}× more likely for ${secs(e.seconds)}`
    case 'wager':
      return `Heads: production ×${e.multiplier} for ${secs(e.seconds)}. Tails: nothing.`
    case 'anvilDiscount':
      return `Your next anvil level costs ${Math.round(e.share * 100)}% less iron`
    case 'blessing':
      return `+${Math.round(e.value * 100)}% production until you pass the forge on (${state.merchant.blessings + 1} of ${e.max})`
  }
}
