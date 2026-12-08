import { BALANCE } from '../data/balance'
import { TOOL_MAP, TOOLS } from '../data/tools'
import type { GameState, ToolDef, ToolEffect, ToolLevelDef } from '../types/game'
import { canAfford } from './economy'

export interface ComboModifiers {
  /** Extra time (ms) the combo holds before draining. */
  graceMs: number
  /** Added to the bonus of the combo tier reached. */
  bonus: number
  /** Adamantite anvil (v0.7): the combo never drains below this count once reached (0 = none). */
  floor?: number
}

export interface EventModifiers {
  rewardMultiplier: number
  /** >1: events appear more often. */
  frequency: number
  /** >1: event effects last longer. */
  duration: number
}

export interface ToolEffects {
  clickMultiplier: number
  clickProductionShare: number
  combo: ComboModifiers
  events: EventModifiers
  /** Multiplier on the reputation each customer needs (Shop Sign), ≤ 1. */
  reputation: number
  /** Extra order slots on the board (Display Rack). */
  armoryCapacity: number
  /** Chance per strike to drop Gold Coins (Coin Mold). */
  coinChance: number
}

const emptyEffects = (): ToolEffects => ({
  clickMultiplier: 1,
  clickProductionShare: 0,
  combo: { graceMs: 0, bonus: 0 },
  events: { rewardMultiplier: 1, frequency: 1, duration: 1 },
  reputation: 1,
  armoryCapacity: 0,
  coinChance: 0,
})

export const NO_TOOL_EFFECTS: ToolEffects = emptyEffects()

export function getToolLevel(levels: Readonly<Record<string, number>>, id: string): number {
  const def = TOOL_MAP[id]
  const level = levels[id] ?? 0
  return def ? Math.max(0, Math.min(def.levels.length, Math.floor(level))) : 0
}

function applyEffect(fx: ToolEffects, e: ToolEffect): void {
  switch (e.type) {
    case 'clickMultiplier':
      fx.clickMultiplier *= e.value
      break
    case 'clickProductionShare':
      fx.clickProductionShare += e.value
      break
    case 'combo':
      fx.combo.graceMs += e.graceMs
      fx.combo.bonus += e.bonus
      break
    case 'events':
      fx.events.rewardMultiplier *= e.rewardMultiplier
      fx.events.frequency *= e.frequency
      fx.events.duration *= e.duration
      break
    case 'reputation':
      fx.reputation *= 1 - e.value
      break
    case 'capacity':
      fx.armoryCapacity += e.value
      break
    case 'coinChance':
      fx.coinChance += e.value
      break
  }
}

/** Combined effect of every tool level owned. */
export function getToolEffects(levels: Readonly<Record<string, number>>): ToolEffects {
  const fx = emptyEffects()
  for (const def of TOOLS) {
    const level = getToolLevel(levels, def.id)
    for (let i = 0; i < level; i++) applyEffect(fx, def.levels[i].effect)
  }
  return fx
}

export function getNextToolLevel(def: ToolDef, level: number): ToolLevelDef | null {
  return def.levels[level] ?? null
}

export function canUpgradeTool(def: ToolDef, state: Pick<GameState, 'tools' | 'goldCoins'>): boolean {
  const next = getNextToolLevel(def, getToolLevel(state.tools, def.id))
  return next !== null && canAfford(state.goldCoins, next.cost)
}

const pct = (v: number) => `${Math.round(v * 100)}%`
/** "1 strike in 167" */
const oneIn = (chance: number) => `1 strike in ${Math.round(1 / chance)}`
/** Seconds of production between two customers, as "4 min 15 s". */
const every = (factor: number) => {
  const seconds = Math.round(BALANCE.armory.reputationSeconds * factor)
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} s` : `${m} min`
}
const times = (v: number) => `×${Number.isInteger(v) ? v : v.toFixed(2).replace(/0+$/, '')}`

/** What one level adds, e.g. "Base strike ×2". */
export function describeToolEffect(e: ToolEffect): string {
  switch (e.type) {
    case 'clickMultiplier':
      return `Base strike ${times(e.value)}`
    case 'clickProductionShare':
      return `Each strike adds ${pct(e.value)} of your production`
    case 'combo': {
      const parts: string[] = []
      if (e.graceMs) parts.push(`combo holds ${e.graceMs / 1000} s longer`)
      if (e.bonus) parts.push(`combo bonuses +${pct(e.bonus)}`)
      return parts.join(', ').replace(/^./, (c) => c.toUpperCase())
    }
    case 'events': {
      const parts: string[] = []
      if (e.rewardMultiplier !== 1) parts.push(`Blessed Ingots pay ${times(e.rewardMultiplier)}`)
      if (e.frequency !== 1) parts.push(`events ${pct(e.frequency - 1)} more often`)
      if (e.duration !== 1) parts.push(`event effects last ${pct(e.duration - 1)} longer`)
      return parts.join(', ').replace(/^./, (c) => c.toUpperCase())
    }
    case 'reputation':
      return `Customers come ${pct(e.value)} sooner, and their orders cost ${pct(e.value)} less`
    case 'capacity':
      return e.value === 1 ? 'One more order can wait on the board' : `${e.value} more orders can wait on the board`
    case 'coinChance':
      return `+${(e.value * 100).toFixed(1)}% chance per strike to drop Gold Coins`
  }
}

/** Current total of one tool, e.g. "Base strike ×4 in total". */
export function describeToolTotal(def: ToolDef, level: number): string | null {
  if (level === 0) return null
  const fx = getToolEffects({ [def.id]: level })
  switch (def.levels[0].effect.type) {
    case 'clickMultiplier':
      return `Base strike ${times(fx.clickMultiplier)} in total`
    case 'clickProductionShare':
      return `Strikes add ${pct(fx.clickProductionShare)} of production in total`
    case 'combo':
      return `Combo holds ${2 + fx.combo.graceMs / 1000} s${fx.combo.bonus ? `, bonuses +${pct(fx.combo.bonus)}` : ''}`
    case 'events':
      return [
        fx.events.rewardMultiplier !== 1 ? `rewards ${times(fx.events.rewardMultiplier)}` : null,
        fx.events.frequency !== 1 ? `${times(fx.events.frequency)} as often` : null,
        fx.events.duration !== 1 ? `effects ${times(fx.events.duration)} as long` : null,
      ]
        .filter(Boolean)
        .join(', ')
        .replace(/^./, (c) => c.toUpperCase())
    case 'reputation':
      return `A customer every ${every(fx.reputation)} of production, orders ${pct(1 - fx.reputation)} cheaper`
    case 'capacity':
      return `${BALANCE.armory.capacity + fx.armoryCapacity} orders can wait`
    case 'coinChance':
      return `${oneIn(fx.coinChance)} drops Gold Coins`
  }
}
