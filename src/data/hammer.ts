// v0.9.1: the hammer, a section of its own in Upgrades.
//
//   Head    the hammer you hold (the old Hammer tool, 6 levels, Gold Coins). It opens the sockets.
//   Weight  endless levels bought with ingots: each adds a share of production to every strike,
//           so the hammer stays worth improving to the end (it replaces the Resonance upgrades).
//   Runes   one per socket, bought once with materials, swapped freely: they change how you play.

export type RuneId = 'elan' | 'finisher' | 'hammering' | 'temper'

export interface RuneDef {
  id: RuneId
  name: string
  /** What it does, in one line (the numbers come from HAMMER below). */
  description: string
  /** Its colour on the hammer's head and in its card. */
  color: string
  /** Bought once with this material. */
  material: string
  amount: number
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
  /** Drive: the workers get this share of the combo's bonus (0.5 = half: +25% at White heat). */
  elanShare: 0.5,
  /** Final Blow: the strike that reaches the top of the combo is worth this many strikes, and the combo falls back to the first tier. */
  finisherStrikes: 12,
  /** Hammering: every strike also forges this many seconds of the workers' materials. */
  hammeringSeconds: 1,
  /** Trempe: seconds of full-rate time away stored per strike (up to the offline limit). */
  temperPerStrike: 1,
  /** Saves from before 0.9.1: each Resonance upgrade bought becomes this many levels of weight. */
  levelsPerResonance: 2,
  oldResonance: ['ember_resonance', 'molten_resonance', 'starforged_resonance', 'titan_resonance'] as readonly string[],
}

export const RUNES: readonly RuneDef[] = [
  {
    id: 'elan',
    name: 'Rune of Drive',
    description: 'Your workers share your combo: half its bonus goes to their production.',
    color: '#ff9a3d',
    material: 'copper',
    amount: 800,
  },
  {
    id: 'finisher',
    name: 'Rune of the Final Blow',
    description: 'The strike that reaches White heat is worth 12 strikes, and the combo falls back to Hot iron.',
    color: '#f1cc7d',
    material: 'steel',
    amount: 300,
  },
  {
    id: 'hammering',
    name: 'Rune of Hammering',
    description: 'Every strike also forges a second of the materials your workers make.',
    color: '#c97a4a',
    material: 'copper',
    amount: 1500,
  },
  {
    id: 'temper',
    name: 'Rune of Temper',
    description: 'Every strike stores a second of heat. Away, your workers spend it at full rate instead of half.',
    color: '#9fd6d2',
    material: 'gold',
    amount: 200,
  },
]

export const RUNE_MAP: Readonly<Record<RuneId, RuneDef>> = Object.fromEntries(RUNES.map((r) => [r.id, r])) as Record<RuneId, RuneDef>
