import { ANVIL_MAX_LEVEL } from '../data/anvil'
import { MERCHANT, SCROLLS } from '../data/merchant'
import { MILESTONES } from '../data/milestones'
import { PRODUCERS } from '../data/producers'
import type { GameState, IconId, ProducerDef, ScrollDef, ScrollRarity } from '../types/game'
import { L } from '../i18n'
import { tMaterial, tProducer, tProducerPlural } from '../i18n/data'
import { formatCompact, formatDuration, formatNumber, formatPercent } from '../utils/format'
import { getAnvilLevelCost } from './anvil'
import type { RandomFn } from './events'
import { isMaterialDiscovered } from './materials'
import { getUnlockedClients, isArmoryUnlocked } from './armory'
import { getProducerUnitRate, isProducerAvailable } from './production'
import { aggregateEffects } from './upgrades'

type MerchantView = Pick<
  GameState,
  'productionPerSecond' | 'producers' | 'totalProduced' | 'anvil' | 'merchant' | 'legacy' | 'materials' | 'purchasedUpgrades'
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

/**
 * Guild Workers (v0.7.6): units of your newest producing worker, as many as come closest to raising
 * your production by `gain` (0.08 = +8%), at least one. Measured on production, not on price, so it
 * is worth about the same at every stage of the game (it used to be 6 minutes' worth, often a
 * single unit).
 */
export function scrollWorkers(
  state: MerchantView,
  gain: number,
): { def: ProducerDef; count: number; gain: number } | null {
  const owned = [...PRODUCERS]
    .reverse()
    .find((p) => (state.producers[p.id] ?? 0) > 0 && p.baseProduction > 0 && isProducerAvailable(p, state))
  if (!owned) return null
  const effects = aggregateEffects(state.purchasedUpgrades)
  let production = 0
  for (const def of PRODUCERS) production += (state.producers[def.id] ?? 0) * getProducerUnitRate(def, effects)
  const unit = getProducerUnitRate(owned, effects)
  if (!(production > 0) || !(unit > 0)) return null
  const count = Math.min(1000, Math.max(1, Math.round((gain * production) / unit)))
  return { def: owned, count, gain: (count * unit) / production }
}

/**
 * The picture on a scroll's card (v0.7.6): what it really brings when that depends on your forge,
 * the worker Guild Workers sends or the material a cart carries, rather than a generic picture.
 */
export function scrollIcon(def: ScrollDef, state: MerchantView, rates: Readonly<Record<string, number>>): IconId {
  switch (def.effect.type) {
    case 'workers':
      return scrollWorkers(state, def.effect.gain)?.def.icon ?? def.icon
    case 'material': {
      const m = scrollMaterial(state, rates, def.effect.minutes)
      return (m && MILESTONES.find((x) => x.id === m.id)?.icon) ?? def.icon
    }
    default:
      return def.icon
  }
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
      return scrollWorkers(state, def.effect.gain) !== null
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
      return L(`Production ×${e.multiplier} for ${secs(e.seconds)}`, `Production ×${e.multiplier} pendant ${secs(e.seconds)}`)
    case 'clickFrenzy':
      return L(`Strikes ×${e.multiplier} for ${secs(e.seconds)}`, `Coups ×${e.multiplier} pendant ${secs(e.seconds)}`)
    case 'ingots': {
      const amount = formatCompact(scrollIngots(state, e.minutes))
      return L(
        `+${amount} ingots now (${e.minutes} min of production)`,
        `+${amount} lingots tout de suite (${e.minutes} min de production)`,
      )
    }
    case 'coins': {
      const amount = formatNumber(scrollCoins(state, e.customers))
      return L(`+${amount} Gold Coins now`, `+${amount} pièces d’or tout de suite`)
    }
    case 'material': {
      const m = scrollMaterial(state, rates, e.minutes)
      const def = MILESTONES.find((x) => x.id === m?.id)
      const name = def ? tMaterial(def).resource.toLowerCase() : L('material', 'matériau')
      return m
        ? L(`+${formatNumber(m.amount)} ${name} now`, `+${formatNumber(m.amount)} ${name} tout de suite`)
        : L('Nothing to bring yet', 'Rien à apporter pour l’instant')
    }
    case 'workers': {
      const w = scrollWorkers(state, e.gain)
      if (!w) return L('No workers to send yet', 'Pas encore d’ouvriers à envoyer')
      const who = w.count > 1 ? tProducerPlural(w.def) : tProducer(w.def).name
      return L(
        `+${w.count} ${who}, free: production +${formatPercent(w.gain)}`,
        `+${w.count} ${who}, gratuits : production +${formatPercent(w.gain)}`,
      )
    }
    case 'comboLock':
      return L(`Your combo stays at its peak for ${secs(e.seconds)}`, `Votre combo reste au sommet pendant ${secs(e.seconds)}`)
    case 'luck':
      return L(
        `Golden Sparks ${e.multiplier}× more likely for ${secs(e.seconds)}`,
        `Étincelles dorées ${e.multiplier} fois plus probables pendant ${secs(e.seconds)}`,
      )
    case 'wager':
      return L(
        `Heads: production ×${e.multiplier} for ${secs(e.seconds)}. Tails: nothing.`,
        `Pile : production ×${e.multiplier} pendant ${secs(e.seconds)}. Face : rien.`,
      )
    case 'anvilDiscount':
      return L(
        `Your next anvil level costs ${formatPercent(e.share)} less iron`,
        `Votre prochain niveau d’enclume coûte ${formatPercent(e.share)} de fer en moins`,
      )
    case 'blessing':
      return L(
        `+${formatPercent(e.value)} production until you pass the forge on (${state.merchant.blessings + 1} of ${e.max})`,
        `+${formatPercent(e.value)} de production jusqu’à la transmission de la forge (${state.merchant.blessings + 1} sur ${e.max})`,
      )
  }
}
