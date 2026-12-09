import { HAMMER, RUNE_MAP, RUNES, type RuneDef, type RuneId } from '../data/hammer'
import type { GameState, HammerState } from '../types/game'
import { roundPrice } from './armory'
import { isMaterialDiscovered } from './materials'
import { getToolLevel } from './tools'

// v0.9.1: the hammer's weight and runes (data/hammer.ts). The head is the Hammer tool's level.

export function createHammer(): HammerState {
  return { weight: 0, runes: [], slots: [null, null, null], temper: 0 }
}

/** Ingots for weight level `level` (1 = the first). */
export function getWeightCost(level: number): number {
  return roundPrice(HAMMER.weight.base * HAMMER.weight.growth ** (Math.max(1, level) - 1))
}

/** Share of production every strike adds, from the weight. */
export function getWeightShare(weight: number): number {
  return Math.max(0, weight) * HAMMER.weight.perLevel
}

export function getHeadLevel(state: Pick<GameState, 'tools'>): number {
  return getToolLevel(state.tools, 'hammer')
}

/** Sockets the head has opened (0 to 3). */
export function getSocketCount(headLevel: number): number {
  return HAMMER.socketsAt.filter((level) => headLevel >= level).length
}

/** Runes at work: in a socket the head has opened. */
export function getActiveRunes(state: Pick<GameState, 'tools' | 'hammer'>): RuneId[] {
  const open = getSocketCount(getHeadLevel(state))
  return state.hammer.slots.slice(0, open).filter((id): id is RuneId => id !== null && id in RUNE_MAP)
}

export function hasRune(state: Pick<GameState, 'tools' | 'hammer'>, id: RuneId): boolean {
  return getActiveRunes(state).includes(id)
}

export type RuneBlocker = 'owned' | 'undiscovered' | 'material'

/** Why a rune can't be bought right now (null = it can). */
export function getRuneBlocker(state: Pick<GameState, 'hammer' | 'materials' | 'totalProduced'>, def: RuneDef): RuneBlocker | null {
  if (state.hammer.runes.includes(def.id)) return 'owned'
  if (!isMaterialDiscovered(def.material, state.totalProduced)) return 'undiscovered'
  if ((state.materials[def.material] ?? 0) + 1e-9 < def.amount) return 'material'
  return null
}

/** The first open socket with nothing in it, or -1. */
export function freeSocket(state: Pick<GameState, 'tools' | 'hammer'>): number {
  const open = getSocketCount(getHeadLevel(state))
  for (let i = 0; i < open; i++) if (!state.hammer.slots[i]) return i
  return -1
}

/** Puts a rune in a socket (the first free one): the hammer as it would be, or null if it can't. */
export function withRuneEquipped(state: Pick<GameState, 'tools' | 'hammer'>, id: RuneId): HammerState | null {
  if (!state.hammer.runes.includes(id) || state.hammer.slots.includes(id)) return null
  const socket = freeSocket(state)
  if (socket < 0) return null
  const slots = [...state.hammer.slots]
  slots[socket] = id
  return { ...state.hammer, slots }
}

export function withRuneRemoved(hammer: HammerState, id: RuneId): HammerState | null {
  const socket = hammer.slots.indexOf(id)
  if (socket < 0) return null
  const slots = [...hammer.slots]
  slots[socket] = null
  return { ...hammer, slots }
}

/**
 * A save from before 0.9.1: the Resonance upgrades it bought become weight (each one 1% of
 * production per strike, so two levels of 0.5%), and leave the list of upgrades.
 */
export function migrateResonance(purchased: readonly string[]): { purchased: string[]; weight: number } {
  const old = purchased.filter((id) => HAMMER.oldResonance.includes(id))
  return {
    purchased: purchased.filter((id) => !HAMMER.oldResonance.includes(id)),
    weight: old.length * HAMMER.levelsPerResonance,
  }
}

/** Every rune, in order. */
export const ALL_RUNES = RUNES
