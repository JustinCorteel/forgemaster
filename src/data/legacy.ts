import type { MasterDef } from '../types/game'

/**
 * Passing the forge on (v0.5), inspired by Clicker Heroes' ascension.
 * The run starts over; Embers, the Old Masters and achievements stay.
 */
export const LEGACY = {
  /**
   * Embers earned over all runs = floor(embersPerDecade × log10(ingots produced over all runs / emberBase)):
   * 20 Embers at 1B, then 20 more each time everything your line ever made is multiplied by 10.
   * Counted over every run, not per run, and logarithmic: an heir only earns more by going
   * further than the smiths before them, so runs don't shrink to minutes as the bonus grows.
   * (A square root was tried first: runs collapsed to a few minutes by the fourth heir.)
   */
  emberBase: 1e8,
  embersPerDecade: 20,
  /** A run must produce this much before the forge can be passed on. */
  unlockAt: 1e9,
  /** v0.11: each kind of worker owned this many times when passing the forge on is mastered: +embers. */
  mastery: { owned: 100, embers: 1 },
  /** The Legacy tab appears once a run reaches this share of unlockAt. */
  revealShare: 0.1,
  /**
   * Each Ember ever earned adds this much to production and to your blow, spent or not (v0.8.2).
   * Until 0.8.1 only the Embers in hand counted (+10% each): a spent Ember lost its bonus, so most
   * Old Master levels cost more than they gave and the best play was not to spend. 3% of every
   * Ember earned keeps the pace of a player who kept the right share (scripts/simulate-legacy.ts).
   */
  emberBonus: 0.03,
}

export const MASTERS: MasterDef[] = [
  {
    id: 'foreman',
    name: 'Aldric the Tireless',
    title: 'Ran a hundred forges and never once sat down.',
    effect: 'production',
    value: 0.25,
    cost: 1,
    growth: 1.25,
    icon: 'blacksmith',
  },
  {
    id: 'iron_fist',
    name: 'Brann Iron-Fist',
    title: 'Shaped his first anvil with his bare hands, they say.',
    effect: 'strike',
    value: 0.5,
    cost: 1,
    growth: 1.25,
    icon: 'masterHammer',
  },
  {
    id: 'haggler',
    name: 'Hesta the Haggler',
    title: 'No guild ever got a fair price out of her.',
    effect: 'workerPrice',
    value: 0.08,
    cost: 3,
    growth: 1.6,
    maxLevel: 10,
    icon: 'scroll',
  },
  {
    id: 'purse',
    name: 'Widow Marrow',
    title: 'Kept a purse for the family, and kept it full.',
    effect: 'startIngots',
    value: 1000,
    cost: 2,
    growth: 2,
    maxLevel: 8,
    icon: 'goldCoin',
  },
  {
    id: 'watchman',
    name: 'Old Tom',
    title: 'The night watchman. Kept the fires lit while the forge slept.',
    effect: 'offlineSeconds',
    value: 3600,
    cost: 5,
    growth: 2,
    maxLevel: 6,
    icon: 'lantern',
  },
  {
    id: 'alchemist',
    name: 'Ysolde the Alchemist',
    title: 'Could coax copper out of a river stone.',
    effect: 'materials',
    value: 0.5,
    cost: 2,
    growth: 1.5,
    icon: 'crystal',
  },
  {
    id: 'guildmaster',
    name: 'Guildmaster Corwin',
    title: 'Every knight in the kingdom owed him a favour.',
    effect: 'orderCoins',
    value: 0.2,
    cost: 2,
    growth: 1.5,
    icon: 'seal',
  },
  {
    id: 'keeper',
    name: 'The Ember Keeper',
    title: 'Tends the coals of every smith who came before you.',
    effect: 'emberBonus',
    value: 0.01,
    cost: 10,
    growth: 2,
    maxLevel: 10,
    icon: 'ember',
  },
]

export const MASTER_MAP: Record<string, MasterDef> = Object.fromEntries(MASTERS.map((m) => [m.id, m]))
