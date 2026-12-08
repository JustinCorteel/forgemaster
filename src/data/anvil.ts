// The Anvil tab: the anvil you strike gets better over the whole game.
//
// 40 levels in 8 forms of 5 levels. Every level costs iron and adds to your blow and to
// all production.
// Each form after the first also costs the material it is made of (doubling every level)
// and Gold Coins (×1, ×2 … ×5 of the form's base); the first level of a form changes how
// the anvil looks and grants that form's perk. This is where every resource ends up.

export type AnvilPerk =
  /** Each strike also yields this share of production per second. */
  | { type: 'share'; value: number }
  /** Critical strikes: chance adds up, the multiplier keeps the best one. */
  | { type: 'critical'; chance: number; multiplier: number }
  /** Armory orders pay this much more Gold Coins (0.25 = +25%). */
  | { type: 'orderCoins'; value: number }
  /** The anvil strikes on its own (while the forge is open), at `power` of a strike, no combo. */
  | { type: 'autoStrike'; perSecond: number; power: number }
  /** Your own blow ×value. */
  | { type: 'strike'; value: number }
  /** v0.7: every `every`-th strike of a combo rings true and hits ×multiplier. */
  | { type: 'rhythm'; every: number; multiplier: number }
  /**
   * v0.7: your strikes charge the anvil; every `strikes` strikes it bursts for `seconds` of production,
   * or `minStrikes` times that strike if that is more (like the Golden Spark), so it always counts.
   */
  | { type: 'resonance'; strikes: number; seconds: number; minStrikes: number }
  /** v0.7: once your combo reaches its first tier, it never falls below it. */
  | { type: 'comboFloor' }

export interface AnvilFormDef {
  id: string
  name: string
  /** Material the form is made of (a material id from milestones), null for plain iron. */
  material: string | null
  /** Gold Coins for the first level of this form; each next level of the form costs one more share of it. */
  coins: number
  /** Material needed by the first level of the form; doubles on each of its levels. */
  materialBase: number
  perk: AnvilPerk
  description: string
}

export const ANVIL = {
  levelsPerForm: 5,
  /** Added to your own blow per level (0.05 = +5%). */
  strikePerLevel: 0.05,
  /** Added to all production per level: the anvil is the heart of the forge, idle or not. */
  productionPerLevel: 0.04,
  /** Iron for level 1; ×ironGrowth per level after that. */
  ironBase: 150,
  ironGrowth: 1.9,
}

export const ANVIL_FORMS: readonly AnvilFormDef[] = [
  {
    id: 'iron',
    name: 'Iron Anvil',
    material: null,
    coins: 0,
    materialBase: 0,
    perk: { type: 'share', value: 0.01 },
    description: 'Where every smith starts. A proper face makes every strike ring through the forge.',
  },
  {
    id: 'copper',
    name: 'Copper-Banded Anvil',
    material: 'copper',
    coins: 10,
    materialBase: 300,
    perk: { type: 'critical', chance: 0.03, multiplier: 5 },
    description: 'Copper bands make it sing. Now and then a strike lands perfectly.',
  },
  {
    id: 'steel',
    name: 'Steel Anvil',
    material: 'steel',
    coins: 25,
    materialBase: 120,
    perk: { type: 'rhythm', every: 10, multiplier: 5 },
    description: 'A hardened steel face that rings like a bell. Keep a steady rhythm and every tenth blow rings true.',
  },
  {
    id: 'gilded',
    name: 'Gilded Anvil',
    material: 'gold',
    coins: 60,
    materialBase: 60,
    perk: { type: 'orderCoins', value: 0.25 },
    description: 'Customers pay more when they see where their sword was made.',
  },
  {
    id: 'crystal',
    name: 'Crystal-Veined Anvil',
    material: 'magical_crystals',
    coins: 150,
    materialBase: 60,
    perk: { type: 'resonance', strikes: 40, seconds: 1.5, minStrikes: 5 },
    description: 'Crystals run through the iron and fill with every blow, then burst with the forge\'s whole strength.',
  },
  {
    id: 'mithril',
    name: 'Mithril Anvil',
    material: 'mithril',
    coins: 300,
    materialBase: 100,
    perk: { type: 'autoStrike', perSecond: 1, power: 0.5 },
    description: 'So light it rings on its own: a half-strength strike every second.',
  },
  {
    id: 'adamantite',
    name: 'Adamantite Anvil',
    material: 'adamantite',
    coins: 600,
    materialBase: 30,
    perk: { type: 'comboFloor' },
    description: 'Adamantite never cools. Once the iron is hot, it stays hot.',
  },
  {
    id: 'starmetal',
    name: 'Starmetal Anvil',
    material: 'starmetal',
    coins: 1000,
    materialBase: 5,
    perk: { type: 'strike', value: 3 },
    description: 'Forged from a fallen star. Your blow hits three times as hard.',
  },
]

export const ANVIL_MAX_LEVEL = ANVIL_FORMS.length * ANVIL.levelsPerForm
