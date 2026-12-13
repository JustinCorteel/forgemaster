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
import type { GameState, MineState } from '../types/game'
import { aggregateEffects } from './upgrades'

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

/** Iron the forge asks for each second: a share for every worker that makes ingots. */
export function getForgeDemand(producers: Readonly<Record<string, number>>): number {
  let workers = 0
  for (const def of PRODUCERS) if (def.baseProduction > 0) workers += producers[def.id] ?? 0
  return workers * MINE.demandPerWorker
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
  /** Iron per second the forge asks for. */
  demand: number
  /** Iron per second the forge uses, by kind (scrap fills what the mine doesn't send). */
  used: { quality: number; raw: number; scrap: number }
  /** The forge's production multiplier from the quality of its iron (1 = all scrap). */
  ironMultiplier: number
  /** Copper ore and quality iron per second at the forge (smelted by the workers). */
  copperOre: number
  qualityIron: number
  /** Metres per second the deepest gallery digs (0 at the bottom of this version). */
  digRate: number
}

const ZERO: Record<MineLayerId, number> = { raw_iron: 0, copper: 0, quality_iron: 0 }

export function getMineFlow(state: Pick<GameState, 'mine' | 'producers'>, mods: MineMods = {}): MineFlow {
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
  const demand = getForgeDemand(state.producers)
  const quality = Math.min(delivered.quality_iron, demand)
  const raw = Math.min(delivered.raw_iron, demand - quality)
  const scrap = Math.max(0, demand - quality - raw)
  const q = (id: MineLayerId) => MINE_LAYER_MAP[id].quality ?? 1
  const ironMultiplier = demand > 0 ? (quality * q('quality_iron') + raw * q('raw_iron') + scrap * MINE.scrapQuality) / demand : 1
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
    demand,
    used: { quality, raw, scrap },
    ironMultiplier,
    copperOre: delivered.copper,
    qualityIron: delivered.quality_iron,
    digRate,
  }
}

/** The forge's iron multiplier as things stand (no event). */
export function getIronMultiplier(state: Pick<GameState, 'mine' | 'producers'>, mods: MineMods = {}): number {
  return state.mine.open ? getMineFlow(state, mods).ironMultiplier : 1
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
 * A save from before the mine that has copper (and steel) already finds the mine open down to
 * them, with miners and a lift that keep its copper and steel coming as before.
 */
export function mineForOldSave(state: Pick<GameState, 'totalProduced' | 'producers' | 'purchasedUpgrades'>): MineState {
  const OLD_COPPER = 10_000
  const OLD_STEEL = 100_000
  if (state.totalProduced < OLD_COPPER) return createMine()
  const mine = openedMine()
  mine.depth = state.totalProduced >= OLD_STEEL ? MINE_LAYER_MAP.quality_iron.depth : MINE_LAYER_MAP.copper.depth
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
  const minersFor = (layer: MineLayerDef, orePerSecond: number) => {
    let n = 1
    while (n < 2000 && n * layer.minerRate * getMinerTierMultiplier(n) < orePerSecond) n++
    return n
  }
  mine.miners.copper = minersFor(MINE_LAYER_MAP.copper, capacity('copper'))
  // Quality iron (or raw iron, before it) enough for the forge's demand: the big machines, which
  // need it since v0.12, keep most of what they made.
  const demand = getForgeDemand(state.producers)
  if (isLayerOpen(mine, MINE_LAYER_MAP.quality_iron)) {
    mine.miners.quality_iron = minersFor(MINE_LAYER_MAP.quality_iron, Math.max(demand, capacity('steel') / MINE.steelPerQualityIron))
  } else {
    mine.miners.raw_iron = minersFor(MINE_LAYER_MAP.raw_iron, demand)
  }
  const load = MINE_LAYERS.reduce((sum, l) => sum + getGalleryExtraction(mine, l), 0)
  while (mine.lift < 80 && getLiftCapacity(mine) < load) mine.lift++
  return mine
}
