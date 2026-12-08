import { BALANCE } from '../data/balance'
import { MILESTONES } from '../data/milestones'
import { PRODUCERS } from '../data/producers'
import type { GameState, LegacyState, ProducerDef } from '../types/game'
import { getGuildEffects } from './guild'
import { getLegacyBoosts } from './legacy'
import { aggregateEffects } from './upgrades'

// Materials (v0.3): copper, steel, gold, mithril and adamantite are made by specific
// workers once discovered, then spent on armory orders (and gold on Gold Coins).

const MILESTONE_BY_ID = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))

/** The workers that make each material. */
export const MATERIAL_SOURCES: Readonly<Record<string, readonly ProducerDef[]>> = PRODUCERS.reduce<
  Record<string, ProducerDef[]>
>((acc, def) => {
  if (def.byproduct) (acc[def.byproduct.material] ??= []).push(def)
  return acc
}, {})

export function isMaterialDiscovered(materialId: string, totalProduced: number): boolean {
  const m = MILESTONE_BY_ID[materialId]
  return m ? totalProduced + 1e-9 >= m.threshold : false
}

/** Material made per second by ONE unit of a worker, with that worker's own upgrades. */
export function getUnitByproductRate(def: ProducerDef, purchasedUpgrades: readonly string[]): number {
  if (!def.byproduct) return 0
  return def.byproduct.perSecond * (aggregateEffects(purchasedUpgrades).producer[def.id] ?? 1)
}

/** Materials made per second right now (only the discovered ones), with Ysolde's bonus. */
export function getMaterialRates(
  state: Pick<GameState, 'producers' | 'purchasedUpgrades' | 'totalProduced'> & {
    legacy?: LegacyState
    guild?: Readonly<Record<string, number>>
  },
): Record<string, number> {
  const effects = aggregateEffects(state.purchasedUpgrades)
  // The lineage (Ysolde, the Alchemist's Phial) and the Guild Hall's Assay Office (v0.7).
  const legacy = (state.legacy ? getLegacyBoosts(state.legacy).materials : 1) * getGuildEffects(state.guild ?? {}).materials
  const rates: Record<string, number> = {}
  for (const def of PRODUCERS) {
    const owned = state.producers[def.id] ?? 0
    if (!def.byproduct || owned <= 0) continue
    if (!isMaterialDiscovered(def.byproduct.material, state.totalProduced)) continue
    const rate =
      owned *
      def.byproduct.perSecond *
      (effects.producer[def.id] ?? 1) *
      (effects.material[def.byproduct.material] ?? 1) *
      legacy
    rates[def.byproduct.material] = (rates[def.byproduct.material] ?? 0) + rate
  }
  return rates
}

/** Returns a new stock with `seconds` of production added (× efficiency, e.g. 50% offline). */
export function addMaterials(
  stock: Readonly<Record<string, number>>,
  rates: Readonly<Record<string, number>>,
  seconds: number,
  efficiency = 1,
): Record<string, number> {
  if (!(seconds > 0)) return { ...stock }
  const next = { ...stock }
  for (const [id, rate] of Object.entries(rates)) {
    const gain = rate * seconds * efficiency
    if (gain > 0 && Number.isFinite(gain)) next[id] = (next[id] ?? 0) + gain
  }
  return next
}

/** Gold Coins the current gold stock can mint. */
export function getMintableCoins(materials: Readonly<Record<string, number>>): number {
  return Math.floor(((materials[BALANCE.mint.material] ?? 0) + 1e-9) / BALANCE.mint.perCoin)
}

/** Whole units available (the stock is fractional, the UI and orders use whole units). */
export function getMaterialStock(materials: Readonly<Record<string, number>>, id: string): number {
  return Math.floor((materials[id] ?? 0) + 1e-9)
}
