import { RELIC_MAP, RELICS } from '../data/relics'
import type { LegacyState, RelicDef } from '../types/game'
import { formatDuration } from '../utils/format'
import type { RandomFn } from './events'

// Relics (v0.7): found by the lineage, kept forever, each a small bonus.

/** What all the relics found add up to. Multipliers are 1 when nothing applies. */
export interface RelicBoosts {
  production: number
  strike: number
  luck: number
  jackpotPayout: number
  orderCoins: number
  rarity: number
  materials: number
  workerPrice: number
  offlineSeconds: number
  guildPrice: number
  anvilIron: number
  emberBonus: number
}

export function getRelicBoosts(relics: readonly string[]): RelicBoosts {
  const fx: RelicBoosts = {
    production: 1,
    strike: 1,
    luck: 1,
    jackpotPayout: 1,
    orderCoins: 0,
    rarity: 1,
    materials: 1,
    workerPrice: 1,
    offlineSeconds: 0,
    guildPrice: 1,
    anvilIron: 1,
    emberBonus: 0,
  }
  for (const id of new Set(relics)) {
    const def = RELIC_MAP[id]
    if (!def) continue
    switch (def.effect) {
      case 'production':
      case 'strike':
      case 'luck':
      case 'jackpotPayout':
      case 'rarity':
      case 'materials':
      case 'orderCoins':
      case 'offlineSeconds':
      case 'emberBonus':
        fx[def.effect] += def.value
        break
      case 'workerPrice':
      case 'guildPrice':
      case 'anvilIron':
        fx[def.effect] *= 1 - def.value
        break
    }
  }
  return fx
}

/** Relics the lineage hasn't found yet. */
export function getMissingRelics(legacy: Pick<LegacyState, 'relics'>): RelicDef[] {
  const found = new Set(legacy.relics)
  return RELICS.filter((r) => !found.has(r.id))
}

/**
 * A relic, with probability `chance`, among those not found yet (none once all are found).
 * Uses two random numbers: one for the chance, one for which relic.
 */
export function rollRelic(legacy: Pick<LegacyState, 'relics'>, chance: number, random: RandomFn): RelicDef | null {
  const missing = getMissingRelics(legacy)
  if (missing.length === 0 || random() >= chance) return null
  return missing[Math.min(missing.length - 1, Math.floor(random() * missing.length))]
}

const pct = (x: number) => `${Math.round(x * 100)}%`

/** What a relic does, in a few words. */
export function describeRelic(def: RelicDef): string {
  switch (def.effect) {
    case 'production':
      return `+${pct(def.value)} production`
    case 'strike':
      return `+${pct(def.value)} to your blow`
    case 'luck':
      return `Golden Sparks and Starfalls ${pct(def.value)} more likely`
    case 'jackpotPayout':
      return `Golden Sparks and Starfalls pay ${pct(def.value)} more`
    case 'orderCoins':
      return `+${pct(def.value)} Gold Coins from orders`
    case 'rarity':
      return `Rare orders ${pct(def.value)} more likely`
    case 'materials':
      return `+${pct(def.value)} materials`
    case 'workerPrice':
      return `Workers ${pct(def.value)} cheaper`
    case 'offlineSeconds':
      return `+${formatDuration(def.value)} offline limit`
    case 'guildPrice':
      return `Guild Hall ${pct(def.value)} cheaper`
    case 'anvilIron':
      return `Reforging the anvil takes ${pct(def.value)} less iron`
    case 'emberBonus':
      return `Each Ember +${pct(def.value)} more`
  }
}
