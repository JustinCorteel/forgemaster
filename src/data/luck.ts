/**
 * Rare jackpot strikes (v0.6). Only your own strikes roll for them, not the anvil's.
 * Each pays the best of: some seconds of production, or a multiple of the strike itself,
 * so they feel big at every stage of the game.
 */
export const JACKPOTS = {
  spark: {
    name: 'Golden Spark',
    chance: 1 / 1_000,
    seconds: 30,
    strikes: 40,
  },
  starfall: {
    name: 'Starfall',
    chance: 1 / 20_000,
    seconds: 300,
    strikes: 500,
  },
} as const

/** Production records worth a stamp: 1, 2.5 and 5 per second at every power of ten. */
export const RECORD_STEPS = [1, 2.5, 5]
