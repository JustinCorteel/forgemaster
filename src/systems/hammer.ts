import { HAMMER, RUNE_MAP, RUNE_MAX_LEVEL, RUNES, type RuneCost, type RuneDef, type RuneId } from '../data/hammer'
import { L, plural } from '../i18n'
import type { GameState, HammerState } from '../types/game'
import { formatDecimal, formatPercent } from '../utils/format'
import { roundPrice } from './armory'
import { isMaterialDiscovered } from './materials'
import { getToolLevel } from './tools'

// v0.9.1: the hammer's weight and runes (data/hammer.ts). The head is the Hammer tool's level.

export function createHammer(): HammerState {
  return { weight: 0, runes: [], levels: {}, slots: [null, null, null], temper: 0 }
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

function costBlocker(state: Pick<GameState, 'materials' | 'totalProduced'> & { mine?: GameState['mine'] }, cost: RuneCost): 'undiscovered' | 'material' | null {
  if (!isMaterialDiscovered(cost.material, state)) return 'undiscovered'
  if ((state.materials[cost.material] ?? 0) + 1e-9 < cost.amount) return 'material'
  return null
}

/** Why a rune can't be bought right now (null = it can). */
export function getRuneBlocker(state: Pick<GameState, 'hammer' | 'materials' | 'totalProduced' | 'mine'>, def: RuneDef): RuneBlocker | null {
  if (state.hammer.runes.includes(def.id)) return 'owned'
  return costBlocker(state, def.cost)
}

// ------------------------------------------------------------------ rune levels (v0.9.3)

/** A rune's level: 0 if not bought, then 1 to 5. */
export function getRuneLevel(hammer: Pick<HammerState, 'runes' | 'levels'>, id: RuneId): number {
  if (!hammer.runes.includes(id)) return 0
  return Math.max(1, Math.min(RUNE_MAX_LEVEL, Math.floor(hammer.levels?.[id] ?? 1)))
}

/** What a rune does at its level (its level-1 value if not bought, to show what it would do). */
export function getRuneValue(hammer: Pick<HammerState, 'runes' | 'levels'>, id: RuneId): number {
  const def = RUNE_MAP[id]
  return def.values[Math.max(1, getRuneLevel(hammer, id)) - 1]
}

/** What the next level costs, or null at the last level (or before the rune is bought). */
export function getRuneUpgradeCost(hammer: Pick<HammerState, 'runes' | 'levels'>, id: RuneId): RuneCost | null {
  const level = getRuneLevel(hammer, id)
  if (level === 0 || level >= RUNE_MAX_LEVEL) return null
  return RUNE_MAP[id].upgrades[level - 1] ?? null
}

export type RuneUpgradeBlocker = 'notOwned' | 'max' | 'undiscovered' | 'material'

/** Why a rune can't be improved right now (null = it can). */
export function getRuneUpgradeBlocker(state: Pick<GameState, 'hammer' | 'materials' | 'totalProduced' | 'mine'>, id: RuneId): RuneUpgradeBlocker | null {
  if (!state.hammer.runes.includes(id)) return 'notOwned'
  const cost = getRuneUpgradeCost(state.hammer, id)
  if (!cost) return 'max'
  return costBlocker(state, cost)
}

const seconds = (n: number) => L(`${formatDecimal(n, 1)} ${plural(n, 'second', 'seconds')}`, `${formatDecimal(n, 1)} ${plural(n, 'seconde', 'secondes')}`)

/** What a rune does, at a value of its own (data/hammer.ts `values`). */
export function describeRune(id: RuneId, value: number): string {
  switch (id) {
    case 'elan':
      return value >= 1
        ? L('Your workers get all of your combo’s bonus.', 'Vos ouvriers reçoivent tout le bonus de votre combo.')
        : L(`Your workers get ${formatPercent(value)} of your combo’s bonus.`, `Vos ouvriers reçoivent ${formatPercent(value)} du bonus de votre combo.`)
    case 'finisher':
      return L(
        `The strike that reaches White heat is worth ${value} strikes, and the combo falls back to Hot iron.`,
        `Le coup qui atteint « Chauffé à blanc » vaut ${value} coups, puis le combo retombe à « Fer chaud ».`,
      )
    case 'hammering':
      return L(
        `Every strike also forges ${seconds(value)} of the materials your workers make.`,
        `Chaque coup forge aussi ${seconds(value)} des matériaux de vos ouvriers.`,
      )
    case 'temper':
      return L(
        `Every strike stores ${seconds(value)} of heat. Away, your workers spend it at full rate instead of half.`,
        `Chaque coup met ${seconds(value)} de chaleur en réserve. En votre absence, vos ouvriers la dépensent à plein régime au lieu de moitié.`,
      )
  }
}

/** The next level in a few words ("70% of the combo", "worth 18 strikes"…). */
export function describeRuneStep(id: RuneId, value: number): string {
  switch (id) {
    case 'elan':
      return value >= 1 ? L('all of the combo', 'tout le combo') : L(`${formatPercent(value)} of the combo`, `${formatPercent(value)} du combo`)
    case 'finisher':
      return L(`worth ${value} strikes`, `vaut ${value} coups`)
    case 'hammering':
      return L(`${seconds(value)} of materials per strike`, `${seconds(value)} de matériaux par coup`)
    case 'temper':
      return L(`${seconds(value)} stored per strike`, `${seconds(value)} en réserve par coup`)
  }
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
