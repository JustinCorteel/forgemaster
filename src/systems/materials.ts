import { BALANCE } from '../data/balance'
import { MILESTONES } from '../data/milestones'
import { PRODUCERS } from '../data/producers'
import type { GameState, LegacyState, MineState, ProducerDef } from '../types/game'
import { getGuildEffects } from './guild'
import { getLegacyBoosts } from './legacy'
import { aggregateEffects } from './upgrades'
import { getMineFlow, getOreSupply, isMinedMaterialFound, MINED_MATERIALS, type MineFlow, type MineMods } from './mine'

// Materials (v0.3): copper, steel, gold, mithril and adamantite are made by specific
// workers once discovered, then spent on armory orders (and gold on Gold Coins).
// v0.12: copper and steel come from the mine. They are found with their layer, and the workers
// that made them smelt the ore that arrives instead (as much as the ore, up to what they could make).

const MILESTONE_BY_ID = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))

/** The workers that make each material. */
export const MATERIAL_SOURCES: Readonly<Record<string, readonly ProducerDef[]>> = PRODUCERS.reduce<
  Record<string, ProducerDef[]>
>((acc, def) => {
  if (def.byproduct) (acc[def.byproduct.material] ??= []).push(def)
  return acc
}, {})

/** What says whether a material is found: total production, and the mine for mined ones (v0.12). */
export interface DiscoveryState {
  totalProduced: number
  mine?: MineState
}

export function isMaterialDiscovered(materialId: string, state: DiscoveryState): boolean {
  if (materialId in MINED_MATERIALS) return isMinedMaterialFound(state.mine, materialId)
  const m = MILESTONE_BY_ID[materialId]
  return m ? state.totalProduced + 1e-9 >= m.threshold : false
}

/** The materials found so far, in the order of the milestones. */
export function getDiscoveredMaterials(state: DiscoveryState): string[] {
  return MILESTONES.filter((m) => isMaterialDiscovered(m.id, state)).map((m) => m.id)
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
    mine?: MineState
  },
  mods: MineMods = {},
  flow: MineFlow | null = state.mine ? getMineFlow({ mine: state.mine, producers: state.producers }, mods) : null,
): Record<string, number> {
  const effects = aggregateEffects(state.purchasedUpgrades)
  // The lineage (Ysolde, the Alchemist's Phial) and the Guild Hall's Assay Office (v0.7).
  const legacy = (state.legacy ? getLegacyBoosts(state.legacy).materials : 1) * getGuildEffects(state.guild ?? {}).materials
  const rates: Record<string, number> = {}
  for (const def of PRODUCERS) {
    const owned = state.producers[def.id] ?? 0
    if (!def.byproduct || owned <= 0) continue
    if (!isMaterialDiscovered(def.byproduct.material, state)) continue
    const rate = owned * def.byproduct.perSecond * (effects.producer[def.id] ?? 1) * (effects.material[def.byproduct.material] ?? 1)
    rates[def.byproduct.material] = (rates[def.byproduct.material] ?? 0) + rate
  }
  // v0.12: what the workers can smelt is capped by the ore the mine sends up.
  for (const id of Object.keys(rates)) {
    if (id in MINED_MATERIALS) rates[id] = Math.min(rates[id], flow ? getOreSupply(flow, id) : 0)
    rates[id] *= legacy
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
