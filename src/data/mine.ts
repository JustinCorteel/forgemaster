// v0.12: grandfather's mine.
//
// The forge's own iron is scrap (quality ×1, endless). The mine sends better iron and the ores the
// forge smelts into materials. It is dug layer by layer: each layer reached opens a gallery, whose
// miners extract its ore; one shared lift carries all of it up to the forge, and the slowest link
// sets what arrives. Everything in the mine is bought with ingots: the forge pays for the mine, the
// mine speeds up the forge. Step 1 covers the first three layers (raw iron, copper, quality iron).

export type MineLayerId = 'raw_iron' | 'copper' | 'quality_iron'

export interface MineLayerDef {
  id: MineLayerId
  /** Name of the layer (English; French in i18n). */
  name: string
  /** Name of its ore. */
  ore: string
  description: string
  /** Metres below the surface where the layer starts. */
  depth: number
  /** Ingots for the first miner of its gallery; ×MINE.minerGrowth for each next one. */
  minerCost: number
  /** Ore per second that one miner extracts. */
  minerRate: number
  /** How hard the rock is on the way down to this layer: digging goes this many times slower. */
  hardness: number
  /** Iron layers: the quality the forge gets from this iron (scrap is 1). */
  quality?: number
  /** The material its ore becomes at the forge (copper) or allows (quality iron: steel). */
  material?: string
  icon: string
}

export const MINE_LAYERS: readonly MineLayerDef[] = [
  {
    id: 'raw_iron',
    name: 'Iron Seam',
    ore: 'Raw iron',
    description: 'Real iron, not scrap. Your artisans (Apprentices, Blacksmiths, Furnaces) work it half again as well.',
    depth: 10,
    minerCost: 150,
    minerRate: 0.5,
    hardness: 1,
    quality: 1.5,
    icon: 'iron',
  },
  {
    id: 'copper',
    name: 'Copper Vein',
    ore: 'Copper ore',
    description: 'Green-streaked rock. Your furnaces smelt it into copper.',
    depth: 40,
    minerCost: 1_500,
    minerRate: 0.3,
    hardness: 1,
    material: 'copper',
    icon: 'copper',
  },
  {
    id: 'quality_iron',
    name: 'Deep Iron',
    ore: 'Quality iron',
    description: 'Iron your grandfather was proud of. Your machines need it to run at full strength, and the workshops make steel of it.',
    depth: 120,
    minerCost: 1_000_000,
    minerRate: 0.4,
    hardness: 5,
    quality: 2.5,
    material: 'steel',
    icon: 'steel',
  },
]

export const MINE_LAYER_MAP: Readonly<Record<MineLayerId, MineLayerDef>> = Object.fromEntries(MINE_LAYERS.map((l) => [l.id, l])) as Record<
  MineLayerId,
  MineLayerDef
>

export type MineGearId = 'pickaxes' | 'props' | 'cable'

export interface MineGearDef {
  id: MineGearId
  name: string
  description: string
  maxLevel: number
  /** Ingots for level 1, ×ingotGrowth each level. */
  ingots: number
  ingotGrowth: number
  /** From level 2: a material too, ×materialGrowth each level after that. */
  material?: { id: string; amount: number; growth: number }
  icon: string
}

export const MINE_GEAR: readonly MineGearDef[] = [
  {
    id: 'pickaxes',
    name: 'Forged Pickaxes',
    description: 'Picks from your own forge: miners extract and dig twice as fast per level.',
    maxLevel: 30,
    ingots: 20_000,
    ingotGrowth: 2.5,
    material: { id: 'copper', amount: 150, growth: 1.4 },
    icon: 'doubleHammer',
  },
  {
    id: 'props',
    name: 'Timber Props',
    description: 'Shored galleries: cave-ins come half as often per level, and give more time to shore them.',
    maxLevel: 3,
    ingots: 20_000,
    ingotGrowth: 15,
    material: { id: 'copper', amount: 400, growth: 4 },
    icon: 'tongs',
  },
  {
    id: 'cable',
    name: 'Steel Cable',
    description: 'A steel cable for the lift: it carries twice as much per level.',
    maxLevel: 25,
    ingots: 500_000,
    ingotGrowth: 2.5,
    material: { id: 'steel', amount: 60, growth: 1.4 },
    icon: 'steel',
  },
]

export const MINE_GEAR_MAP: Readonly<Record<MineGearId, MineGearDef>> = Object.fromEntries(MINE_GEAR.map((g) => [g.id, g])) as Record<
  MineGearId,
  MineGearDef
>

export const MINE = {
  /** Price of each next miner of a gallery (like the workers). */
  minerGrowth: 1.15,
  /** Extraction ×2 at each of these miner counts in a gallery. */
  minerTiers: [10, 25, 50, 100, 150, 200, 250, 300, 400, 500] as readonly number[],
  /** The lift: ore per second at level 1, ×growth per level; ingots for level 2, ×costGrowth after. */
  lift: { capacity: 3, growth: 1.5, cost: 500, costGrowth: 2.2 },
  /** Metres per second that each miner of the deepest gallery digs further down. */
  digPerMiner: 0.01,
  /** Metres per pickaxe strike on the rock face. */
  digPerStrike: 0.05,
  /**
   * v0.12.2: the forge's iron follows what it forges. Each worker asks, per second, its own output
   * (its tiers and upgrades counted, not what lifts the whole forge) ÷ this many ingots per iron.
   */
  ingotsPerIron: 4,
  /** Iron of the forge's own scrap. */
  scrapQuality: 1,
  /** Steel made per quality iron (2 quality iron for 1 steel). The iron still counts for the forge. */
  steelPerQualityIron: 0.5,
  /** One strike in `geodeOdds` breaks a geode: this many seconds of production in ingots. */
  geode: { odds: 400, seconds: 120 },
  /** A rich vein sparkles every 5 to 10 minutes; tapped within `window`, its gallery extracts ×3 for 60 s. */
  richVein: { delayMs: [300_000, 600_000] as const, windowMs: 20_000, durationMs: 60_000, multiplier: 3 },
  /** A gallery cracks every 10 to 15 minutes of play; shored within `window` it holds, else it stops 2 min. */
  caveIn: { delayMs: [600_000, 900_000] as const, windowMs: 20_000, downMs: 120_000, propsWindowMs: 10_000 },
} as const
