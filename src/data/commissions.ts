import { ANVIL } from './anvil'
import type { GameState } from '../types/game'

// v0.10: the king's commissions. After the first hour's goals (systems/guide.ts GOALS), ten longer
// ones up to the first legacy (1B: about 3 h 15 for an active player, 7 h 30 casual, simulator), each
// with a reward to collect. The last one is the first legacy itself, and its reward goes to the heir.

export type CommissionReward =
  /** Gold Coins. */
  | { type: 'coins'; amount: number }
  /** This many minutes of every material the workers make, now. */
  | { type: 'materials'; minutes: number }
  /** This many minutes of production, now (the royal purse). */
  | { type: 'ingots'; minutes: number }
  /** The wandering merchant comes at once, three scrolls on his arm. */
  | { type: 'merchant' }
  /** Embers for the lineage: each adds to production and to your blow, forever. */
  | { type: 'embers'; amount: number }

type Progress = Pick<GameState, 'producers' | 'armory' | 'anvil' | 'hammer' | 'legacy' | 'totalProduced' | 'tools'>

export interface CommissionDef {
  id: string
  /** Where it is done. */
  target: number
  progress: (s: Progress) => number
  reward: CommissionReward
}

const owned = (id: string) => (s: Progress) => s.producers[id] ?? 0
/** First level of an anvil form (iron 1, copper 6, steel 11, gilded 16…). */
const formLevel = (index: number) => index * ANVIL.levelsPerForm + 1
const socketsSet = (s: Progress) => s.hammer.slots.filter((id) => id !== null).length

/** In order; each one waits for the one before. Their words: i18n/guide.ts COMMISSION_TEXT. */
export const COMMISSIONS: readonly CommissionDef[] = [
  { id: 'master', target: 1, progress: owned('master_blacksmith'), reward: { type: 'coins', amount: 25 } },
  { id: 'orders', target: 25, progress: (s) => s.armory.delivered, reward: { type: 'materials', minutes: 30 } },
  { id: 'steelAnvil', target: formLevel(2), progress: (s) => s.anvil, reward: { type: 'merchant' } },
  { id: 'golem', target: 1, progress: owned('forge_golem'), reward: { type: 'ingots', minutes: 20 } },
  { id: 'runes', target: 2, progress: socketsSet, reward: { type: 'coins', amount: 60 } },
  { id: 'relic', target: 1, progress: (s) => s.legacy.relics.length, reward: { type: 'materials', minutes: 60 } },
  { id: 'gildedAnvil', target: formLevel(3), progress: (s) => s.anvil, reward: { type: 'coins', amount: 150 } },
  { id: 'hundredMillion', target: 1e8, progress: (s) => s.totalProduced, reward: { type: 'merchant' } },
  { id: 'billion', target: 1e9, progress: (s) => s.totalProduced, reward: { type: 'ingots', minutes: 30 } },
  { id: 'heir', target: 1, progress: (s) => s.legacy.retirements, reward: { type: 'embers', amount: 3 } },
]
