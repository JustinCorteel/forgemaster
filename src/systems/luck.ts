import { JACKPOTS, RECORD_STEPS } from '../data/luck'
import type { RandomFn } from './events'

export type JackpotKind = keyof typeof JACKPOTS

/** Rolls one strike: Starfall first (rarer), then Golden Spark. `luck` multiplies both chances. */
export function rollJackpot(random: RandomFn, luck = 1): JackpotKind | null {
  const roll = random()
  if (roll < JACKPOTS.starfall.chance * luck) return 'starfall'
  if (roll < (JACKPOTS.starfall.chance + JACKPOTS.spark.chance) * luck) return 'spark'
  return null
}

/** What a jackpot strike pays in total: the best of seconds of production and a multiple of the strike. */
export function getJackpotGain(kind: JackpotKind, strikeGain: number, productionPerSecond: number): number {
  const j = JACKPOTS[kind]
  return Math.max(strikeGain * j.strikes, productionPerSecond * j.seconds)
}

// ---------------------------------------------------------------------------
// Production records: 1, 2.5, 5, 10, 25, 50… per second
// ---------------------------------------------------------------------------

/** The highest record step at or below this production (0 below 1/s). */
export function getRecordStep(productionPerSecond: number): number {
  if (!(productionPerSecond >= 1)) return 0
  const decade = 10 ** Math.floor(Math.log10(productionPerSecond) + 1e-12)
  let step = decade
  for (const s of RECORD_STEPS) if (s * decade <= productionPerSecond * (1 + 1e-12)) step = s * decade
  return step
}

/** 1, 10, 100…: a new order of magnitude, stamped bigger. */
export function isMajorRecord(step: number): boolean {
  if (!(step > 0)) return false
  const exponent = Math.log10(step)
  return Math.abs(exponent - Math.round(exponent)) < 1e-9
}
