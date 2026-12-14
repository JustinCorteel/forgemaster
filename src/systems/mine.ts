import {
  MINE,
  MINE_GEAR_MAP,
  MINE_LAYER_MAP,
  MINE_LAYERS,
  type MineGearDef,
  type MineGearId,
  type MineLayerDef,
  type MineLayerId,
} from '../data/mine'
import { PRODUCERS } from '../data/producers'
import type { GameState, IronKind, MineState } from '../types/game'
import { aggregateEffects, type AggregatedEffects } from './upgrades'

// v0.12: grandfather's mine (data/mine.ts says how it plays).
//
// The flow is worked out as a steady state from what the mine holds: each gallery extracts, the
// one lift carries a share of it (all of it when it keeps up), and the forge gets what arrives.
// No pile has to be simulated, so the same numbers hold online, offline and in the simulator.

export function createMine(): MineState {
  return { open: false, depth: 0, miners: {}, lift: 1, gear: {}, strikes: 0 }
}

/** The mine as grandfather left it: open down to the iron seam, one miner at work. */
export function openedMine(): MineState {
  return { open: true, depth: MINE_LAYERS[0].depth, miners: { [MINE_LAYERS[0].id]: 1 }, lift: 1, gear: {}, strikes: 0 }
}

/** As deep as this version goes. */
export const MINE_MAX_DEPTH = MINE_LAYERS[MINE_LAYERS.length - 1].depth

export function isLayerOpen(mine: MineState, layer: MineLayerDef): boolean {
  return mine.open && mine.depth + 1e-9 >= layer.depth
}

export function getOpenLayers(mine: MineState): MineLayerDef[] {
  return MINE_LAYERS.filter((l) => isLayerOpen(mine, l))
}

/** The next layer to dig down to, if any. */
export function getNextLayer(mine: MineState): MineLayerDef | null {
  return MINE_LAYERS.find((l) => !isLayerOpen(mine, l)) ?? null
}

/** The deepest open layer: its miners dig further down. */
export function getDeepestLayer(mine: MineState): MineLayerDef | null {
  const open = getOpenLayers(mine)
  return open[open.length - 1] ?? null
}

// ------------------------------------------------------------------ prices

export function getMinerCost(layer: MineLayerDef, owned: number): number {
  return layer.minerCost * MINE.minerGrowth ** owned
}

export function getMinersCost(layer: MineLayerDef, owned: number, quantity: number): number {
  let total = 0
  for (let i = 0; i < quantity; i++) total += getMinerCost(layer, owned + i)
  return total
}

/** Most miners `budget` pays for. */
export function getMaxMiners(layer: MineLayerDef, owned: number, budget: number): { quantity: number; cost: number } {
  let quantity = 0
  let cost = 0
  while (quantity < 1000) {
    const next = getMinerCost(layer, owned + quantity)
    if (cost + next > budget + 1e-9) break
    cost += next
    quantity++
  }
  return { quantity, cost }
}

/** The lift's price for `level` (level 1 is grandfather's, already there). */
export function getLiftCost(level: number): number {
  return MINE.lift.cost * MINE.lift.costGrowth ** Math.max(0, level - 2)
}

export function getGearLevel(mine: MineState, id: MineGearId): number {
  return mine.gear[id] ?? 0
}

export interface GearCost {
  ingots: number
  material: { id: string; amount: number } | null
}

/** What `level` of a piece of gear costs: ingots, and a material from level 2. */
export function getGearCost(def: MineGearDef, level: number): GearCost {
  const ingots = def.ingots * def.ingotGrowth ** Math.max(0, level - 1)
  const material =
    def.material && level >= 2
      ? { id: def.material.id, amount: Math.round(def.material.amount * def.material.growth ** (level - 2)) }
      : null
  return { ingots, material }
}

// ------------------------------------------------------------------ the flow

/** Extraction ×2 at each tier of miners reached (10, 25, 50, 100). */
export function getMinerTierMultiplier(miners: number): number {
  let m = 1
  for (const at of MINE.minerTiers) if (miners >= at) m *= 2
  return m
}

/** The next tier of a gallery, if any. */
export function getNextMinerTier(miners: number): number | null {
  return MINE.minerTiers.find((at) => miners < at) ?? null
}

export function getPickaxeMultiplier(mine: MineState): number {
  return 2 ** getGearLevel(mine, 'pickaxes')
}

export function getLiftCapacity(mine: MineState): number {
  return MINE.lift.capacity * MINE.lift.growth ** Math.max(0, mine.lift - 1) * 2 ** getGearLevel(mine, 'cable')
}

/** Ore per second one gallery extracts (before the lift). */
export function getGalleryExtraction(mine: MineState, layer: MineLayerDef): number {
  if (!isLayerOpen(mine, layer)) return 0
  const miners = mine.miners[layer.id] ?? 0
  return miners * layer.minerRate * getMinerTierMultiplier(miners) * getPickaxeMultiplier(mine)
}

/** v0.12.1: where each iron comes from: the artisans' raw iron from the seam, the machines' quality iron from the deep. */
export const IRON_LAYER: Record<IronKind, MineLayerId> = { raw: 'raw_iron', quality: 'quality_iron' }

/** What the demand needs of the upgrades: what lifts all production, and each worker's own. */
type WorkerEffects = Pick<AggregatedEffects, 'production' | 'producer'>
const NO_EFFECTS: WorkerEffects = { production: 1, producer: {} }

/**
 * Iron the forge asks for each second, by kind. v0.12.2: each worker asks for what it forges: its
 * own output (its tiers and upgrades, not the anvil, the lineage, the guild or the blessings, which
 * lift the whole forge) ÷ MINE.ingotsPerIron. The forge grows, the mine must follow.
 */
export function getForgeDemand(producers: Readonly<Record<string, number>>, effects: WorkerEffects = NO_EFFECTS): Record<IronKind, number> {
  const demand: Record<IronKind, number> = { raw: 0, quality: 0 }
  for (const def of PRODUCERS) {
    const owned = producers[def.id] ?? 0
    if (!def.iron || owned <= 0) continue
    demand[def.iron] += (owned * def.baseProduction * effects.production * (effects.producer[def.id] ?? 1)) / MINE.ingotsPerIron
  }
  return demand
}

/** One kind of iron at the forge: what its workers ask, what the mine covers, what it gives them. */
export interface IronSupply {
  demand: number
  /** Iron per second of this kind the workers use (scrap fills the rest). */
  used: number
  /** Their production multiplier from it (1 = all scrap). */
  multiplier: number
}

/** What is happening down there right now (the engine's events). */
export interface MineMods {
  /** A rich vein tapped: that gallery extracts more for a while. */
  rich?: { layer: MineLayerId; multiplier: number } | null
  /** Galleries stopped by a cave-in. */
  down?: readonly MineLayerId[]
}

export interface MineFlow {
  open: boolean
  extraction: Record<MineLayerId, number>
  delivered: Record<MineLayerId, number>
  liftCapacity: number
  /** Ore per second the galleries send to the lift. */
  load: number
  /** Share of the load the lift carries (1 when it keeps up). */
  liftShare: number
  /** v0.12.1: the artisans' raw iron and the machines' quality iron, each against its own demand. */
  iron: Record<IronKind, IronSupply>
  /** What the mine's iron does for the whole production (with it / on scrap alone): the header's "Iron ×". */
  ironEffect: number
  /** Copper ore and quality iron per second at the forge (smelted by the workers). */
  copperOre: number
  qualityIron: number
  /** Metres per second the deepest gallery digs (0 at the bottom of this version). */
  digRate: number
}

const ZERO: Record<MineLayerId, number> = { raw_iron: 0, copper: 0, quality_iron: 0 }

/** The state the flow needs: the upgrades set what each worker forges, hence the iron it asks for. */
type FlowState = Pick<GameState, 'mine' | 'producers'> & {
  purchasedUpgrades?: readonly string[]
  /** Their effects, when already worked out (the simulator). */
  effects?: WorkerEffects
}

export function getMineFlow(state: FlowState, mods: MineMods = {}): MineFlow {
  const { mine } = state
  const extraction = { ...ZERO }
  for (const layer of MINE_LAYERS) {
    let rate = getGalleryExtraction(mine, layer)
    if (mods.down?.includes(layer.id)) rate = 0
    if (mods.rich && mods.rich.layer === layer.id) rate *= mods.rich.multiplier
    extraction[layer.id] = rate
  }
  const load = extraction.raw_iron + extraction.copper + extraction.quality_iron
  const liftCapacity = mine.open ? getLiftCapacity(mine) : 0
  const liftShare = load > 0 ? Math.min(1, liftCapacity / load) : 1
  const delivered = {
    raw_iron: extraction.raw_iron * liftShare,
    copper: extraction.copper * liftShare,
    quality_iron: extraction.quality_iron * liftShare,
  }
  // Each kind of worker takes its own iron, as much as it asks; scrap fills the rest.
  const effects = state.effects ?? aggregateEffects(state.purchasedUpgrades ?? [])
  const demand = getForgeDemand(state.producers, effects)
  const supply = (kind: IronKind): IronSupply => {
    const layer = IRON_LAYER[kind]
    const used = Math.min(delivered[layer], demand[kind])
    const quality = MINE_LAYER_MAP[layer].quality ?? 1
    const multiplier = demand[kind] > 0 ? (used * quality + (demand[kind] - used) * MINE.scrapQuality) / demand[kind] : 1
    return { demand: demand[kind], used, multiplier }
  }
  const iron = { raw: supply('raw'), quality: supply('quality') }
  // On the whole production: each worker's output weighed by its multiplier (what multiplies every
  // worker alike, the anvil, the lineage, upgrades to all production, cancels out).
  let base = 0
  let lifted = 0
  for (const def of PRODUCERS) {
    const owned = state.producers[def.id] ?? 0
    if (owned <= 0 || def.baseProduction <= 0) continue
    const out = owned * def.baseProduction * (effects.producer[def.id] ?? 1)
    base += out
    lifted += out * (def.iron ? iron[def.iron].multiplier : 1)
  }
  const ironEffect = base > 0 ? lifted / base : 1
  const deepest = getDeepestLayer(mine)
  const next = getNextLayer(mine)
  const digRate =
    deepest && next && !mods.down?.includes(deepest.id)
      ? ((mine.miners[deepest.id] ?? 0) * MINE.digPerMiner * getPickaxeMultiplier(mine)) / next.hardness
      : 0
  return {
    open: mine.open,
    extraction,
    delivered,
    liftCapacity,
    load,
    liftShare,
    iron,
    ironEffect,
    copperOre: delivered.copper,
    qualityIron: delivered.quality_iron,
    digRate,
  }
}

/** The forge's iron multiplier as things stand (no event). */
/** v0.12.1: each kind of worker's multiplier from its iron (all 1 while the mine is shut). */
export function getIronMultipliers(state: FlowState, mods: MineMods = {}): Record<IronKind, number> {
  if (!state.mine.open) return { raw: 1, quality: 1 }
  const { iron } = getMineFlow(state, mods)
  return { raw: iron.raw.multiplier, quality: iron.quality.multiplier }
}

// ------------------------------------------------------------------ materials from the mine

/** Materials the forge's workers smelt from the mine's ore (instead of making them from nothing). */
export const MINED_MATERIALS: Readonly<Record<string, { layer: MineLayerId; perOre: number }>> = {
  copper: { layer: 'copper', perOre: 1 },
  steel: { layer: 'quality_iron', perOre: MINE.steelPerQualityIron },
}

/** Material per second the ore arriving at the forge allows (before the workers' smelting limit). */
export function getOreSupply(flow: MineFlow, material: string): number {
  const mined = MINED_MATERIALS[material]
  return mined ? flow.delivered[mined.layer] * mined.perOre : 0
}

/** A mined material is found when its layer is reached. */
export function isMinedMaterialFound(mine: MineState | undefined, material: string): boolean {
  const mined = MINED_MATERIALS[material]
  return !!mined && !!mine && isLayerOpen(mine, MINE_LAYER_MAP[mined.layer])
}

// ------------------------------------------------------------------ changes

/** `seconds` of digging (online or away). */
export function digMine(mine: MineState, flow: MineFlow, seconds: number): MineState {
  if (!mine.open || flow.digRate <= 0 || !(seconds > 0)) return mine
  return { ...mine, depth: settleDepth(mine, mine.depth + flow.digRate * seconds) }
}

/** A depth a hair short of a layer is that layer (no layer is reached twice over a rounding error). */
function settleDepth(mine: MineState, depth: number): number {
  const next = getNextLayer(mine)
  const settled = next && depth + 1e-6 >= next.depth ? Math.max(depth, next.depth) : depth
  return Math.min(MINE_MAX_DEPTH, settled)
}

/** One pickaxe strike on the rock face. */
export function strikeRockFace(mine: MineState): MineState {
  const next = getNextLayer(mine)
  const depth = next ? settleDepth(mine, mine.depth + (MINE.digPerStrike * getPickaxeMultiplier(mine)) / next.hardness) : mine.depth
  return { ...mine, depth, strikes: mine.strikes + 1 }
}

export function getGearDef(id: MineGearId): MineGearDef {
  return MINE_GEAR_MAP[id]
}

// ------------------------------------------------------------------ old saves

/**
 * v0.12.1: a mine that covers what the forge asks: for an old save, so that it keeps its production.
 * Each gallery that is open gets the miners its need takes, with the fewest pickaxe levels that keep
 * them to 200 a gallery, and the lift goes up to carry it all. Nothing is ever taken away; it costs
 * nothing.
 */
export function topUpMine(mine: MineState, state: Pick<GameState, 'producers' | 'purchasedUpgrades'>): MineState {
  if (!mine.open) return mine
  const effects = aggregateEffects(state.purchasedUpgrades)
  const capacity = (material: string) => {
    let total = 0
    for (const def of PRODUCERS) {
      if (def.byproduct?.material !== material) continue
      total +=
        (state.producers[def.id] ?? 0) * def.byproduct.perSecond * (effects.producer[def.id] ?? 1) * (effects.material[material] ?? 1)
    }
    return total
  }
  // Raw iron for the artisans; copper for the furnaces; quality iron for the machines and the steel.
  const demand = getForgeDemand(state.producers, effects)
  const needs: Record<MineLayerId, number> = {
    raw_iron: demand.raw,
    copper: capacity('copper'),
    quality_iron: Math.max(demand.quality, capacity('steel') / MINE.steelPerQualityIron),
  }
  const open = MINE_LAYERS.filter((l) => isLayerOpen(mine, l) && needs[l.id] > 0)
  const minersFor = (layer: MineLayerDef, level: number) => {
    let n = 1
    while (n < 2000 && n * layer.minerRate * getMinerTierMultiplier(n) * 2 ** level < needs[layer.id]) n++
    return n
  }
  const pickaxes = MINE_GEAR_MAP.pickaxes
  let level = getGearLevel(mine, 'pickaxes')
  while (level < pickaxes.maxLevel && open.some((l) => minersFor(l, level) > 200)) level++
  const next: MineState = { ...mine, miners: { ...mine.miners }, gear: { ...mine.gear } }
  if (level > 0) next.gear.pickaxes = level
  for (const layer of open) next.miners[layer.id] = Math.max(next.miners[layer.id] ?? 0, minersFor(layer, level))
  const load = MINE_LAYERS.reduce((sum, l) => sum + getGalleryExtraction(next, l), 0)
  while (next.lift < 200 && getLiftCapacity(next) < load) next.lift++
  return next
}

/**
 * A save from before the mine that has copper (and steel) already finds the mine open down to
 * them, with miners and a lift that keep its copper and steel coming as before.
 */
export function mineForOldSave(state: Pick<GameState, 'totalProduced' | 'producers' | 'purchasedUpgrades'>): MineState {
  const OLD_COPPER = 10_000
  const OLD_STEEL = 100_000
  if (state.totalProduced < OLD_COPPER) return createMine()
  const mine = openedMine()
  mine.depth = state.totalProduced >= OLD_STEEL ? MINE_LAYER_MAP.quality_iron.depth : MINE_LAYER_MAP.copper.depth
  return topUpMine(mine, state)
}
