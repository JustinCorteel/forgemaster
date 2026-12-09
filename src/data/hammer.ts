// v0.9.1: the hammer, a section of its own in Upgrades.
//
//   Head    the hammer you hold (the old Hammer tool, 6 levels, Gold Coins). It opens the sockets.
//   Weight  endless levels bought with ingots: each adds a share of production to every strike,
//           so the hammer stays worth improving to the end (it replaces the Resonance upgrades).
//   Runes   one per socket, bought with materials, swapped freely: they change how you play.
//           v0.9.3: each rune improves up to level 5, for a lot of rarer materials: each level is
//           about an hour of that material's production when it comes within reach (simulator).

export type RuneId = 'elan' | 'finisher' | 'hammering' | 'temper'

export interface RuneCost {
  material: string
  amount: number
}

export interface RuneDef {
  id: RuneId
  name: string
  /** Its colour on the hammer's head and in its card. */
  color: string
  /** Level 1: the rune itself. */
  cost: RuneCost
  /** Levels 2 to 5. */
  upgrades: readonly RuneCost[]
  /**
   * What it does at each level (index 0 = level 1). Drive: share of the combo's bonus the workers
   * get. Final Blow: strikes the finishing strike is worth. Hammering: seconds of materials forged
   * per strike. Temper: seconds of full-rate time away stored per strike. Words: systems/hammer.ts.
   */
  values: readonly number[]
}

export const HAMMER = {
  weight: {
    /** Share of production added to every strike, per level (0.005 = 0.5%). */
    perLevel: 0.005,
    /** Ingots for level 1; ×growth for each level after that. */
    base: 40_000,
    growth: 3,
  },
  /** Head levels that open the first, second and third socket. */
  socketsAt: [2, 4, 6],
  /** Saves from before 0.9.1: each Resonance upgrade bought becomes this many levels of weight. */
  levelsPerResonance: 2,
  oldResonance: ['ember_resonance', 'molten_resonance', 'starforged_resonance', 'titan_resonance'] as readonly string[],
}

export const RUNES: readonly RuneDef[] = [
  {
    id: 'elan',
    name: 'Rune of Drive',
    color: '#ff9a3d',
    cost: { material: 'copper', amount: 800 },
    upgrades: [
      { material: 'copper', amount: 50_000 },
      { material: 'steel', amount: 30_000 },
      { material: 'magical_crystals', amount: 20_000 },
      { material: 'mithril', amount: 25_000 },
    ],
    values: [0.5, 0.6, 0.7, 0.85, 1],
  },
  {
    id: 'finisher',
    name: 'Rune of the Final Blow',
    color: '#f1cc7d',
    cost: { material: 'steel', amount: 300 },
    upgrades: [
      { material: 'steel', amount: 20_000 },
      { material: 'magical_crystals', amount: 15_000 },
      { material: 'mithril', amount: 15_000 },
      { material: 'adamantite', amount: 5_000 },
    ],
    values: [12, 15, 18, 21, 25],
  },
  {
    id: 'hammering',
    name: 'Rune of Hammering',
    color: '#c97a4a',
    cost: { material: 'copper', amount: 1_500 },
    upgrades: [
      { material: 'copper', amount: 80_000 },
      { material: 'steel', amount: 50_000 },
      { material: 'magical_crystals', amount: 30_000 },
      { material: 'mithril', amount: 30_000 },
    ],
    values: [1, 1.5, 2, 2.5, 3],
  },
  {
    id: 'temper',
    name: 'Rune of Temper',
    color: '#9fd6d2',
    cost: { material: 'gold', amount: 200 },
    upgrades: [
      { material: 'steel', amount: 20_000 },
      { material: 'magical_crystals', amount: 15_000 },
      { material: 'mithril', amount: 15_000 },
      { material: 'adamantite', amount: 5_000 },
    ],
    values: [1, 1.5, 2, 2.5, 3],
  },
]

/** The highest level of a rune. */
export const RUNE_MAX_LEVEL = 5

export const RUNE_MAP: Readonly<Record<RuneId, RuneDef>> = Object.fromEntries(RUNES.map((r) => [r.id, r])) as Record<RuneId, RuneDef>
