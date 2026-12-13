import type { MineState } from '../../src/types/game'

/**
 * v0.12: a mine dug down to the quality iron, with enough miners and lift that copper and steel
 * come up faster than any test forge smelts them (so the workers' capacity sets the rate).
 */
export function deepMine(): MineState {
  return { open: true, depth: 120, miners: { raw_iron: 10, copper: 300, quality_iron: 300 }, lift: 60, gear: {}, strikes: 0 }
}
