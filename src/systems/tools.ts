import { BALANCE } from '../data/balance'
import { TOOL_MAP, TOOLS } from '../data/tools'
import { L } from '../i18n'
import type { GameState, ToolDef, ToolEffect, ToolLevelDef } from '../types/game'
import { formatDecimal, formatPercent } from '../utils/format'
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

const pct = (v: number) => formatPercent(v)
/** "1 strike in 167" */
const oneIn = (chance: number) => L(`1 strike in ${Math.round(1 / chance)}`, `1 coup sur ${Math.round(1 / chance)}`)
/** Seconds of production between two customers, as "4 min 15 s". */
const every = (factor: number) => {
  const seconds = Math.round(BALANCE.armory.reputationSeconds * factor)
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return L(s ? `${m} min ${s} s` : `${m} min`, s ? `${m}\u00a0min ${s}\u00a0s` : `${m}\u00a0min`)
}
const times = (v: number) => `×${formatDecimal(v, 2)}`
const secs = (v: number) => L(`${formatDecimal(v, 1)} s`, `${formatDecimal(v, 1)}\u00a0s`)
const capital = (text: string) => text.replace(/^./, (c) => c.toUpperCase())

/** What one level adds, e.g. "Base strike ×2". */
export function describeToolEffect(e: ToolEffect): string {
  switch (e.type) {
    case 'clickMultiplier':
      return L(`Base strike ${times(e.value)}`, `Coup de base ${times(e.value)}`)
    case 'clickProductionShare':
      return L(`Each strike adds ${pct(e.value)} of your production`, `Chaque coup ajoute ${pct(e.value)} de votre production`)
    case 'combo': {
      const parts: string[] = []
      if (e.graceMs) parts.push(L(`combo holds ${secs(e.graceMs / 1000)} longer`, `le combo tient ${secs(e.graceMs / 1000)} de plus`))
      if (e.bonus) parts.push(L(`combo bonuses +${pct(e.bonus)}`, `bonus de combo +${pct(e.bonus)}`))
      return capital(parts.join(', '))
    }
    case 'events': {
      const parts: string[] = []
      if (e.rewardMultiplier !== 1)
        parts.push(L(`Blessed Ingots pay ${times(e.rewardMultiplier)}`, `les Lingots bénis rapportent ${times(e.rewardMultiplier)}`))
      if (e.frequency !== 1) parts.push(L(`events ${pct(e.frequency - 1)} more often`, `événements ${pct(e.frequency - 1)} plus fréquents`))
      if (e.duration !== 1)
        parts.push(L(`event effects last ${pct(e.duration - 1)} longer`, `effets des événements ${pct(e.duration - 1)} plus longs`))
      return capital(parts.join(', '))
    }
    case 'reputation':
      return L(
        `Customers come ${pct(e.value)} sooner, and their orders cost ${pct(e.value)} less`,
        `Les clients viennent ${pct(e.value)} plus tôt, et leurs commandes coûtent ${pct(e.value)} de moins`,
      )
    case 'capacity':
      return e.value === 1
        ? L('One more order can wait on the board', 'Une commande de plus peut attendre au tableau')
        : L(`${e.value} more orders can wait on the board`, `${e.value} commandes de plus peuvent attendre au tableau`)
    case 'coinChance':
      return L(
        `+${formatPercent(e.value, 1)} chance per strike to drop Gold Coins`,
        `+${formatPercent(e.value, 1)} de chances par coup de faire tomber des pièces d’or`,
      )
  }
}

/** Current total of one tool, e.g. "Base strike ×4 in total". */
export function describeToolTotal(def: ToolDef, level: number): string | null {
  if (level === 0) return null
  const fx = getToolEffects({ [def.id]: level })
  switch (def.levels[0].effect.type) {
    case 'clickMultiplier':
      return L(`Base strike ${times(fx.clickMultiplier)} in total`, `Coup de base ${times(fx.clickMultiplier)} au total`)
    case 'clickProductionShare':
      return L(
        `Strikes add ${pct(fx.clickProductionShare)} of production in total`,
        `Les coups ajoutent ${pct(fx.clickProductionShare)} de la production au total`,
      )
    case 'combo': {
      const bonus = fx.combo.bonus ? `, ${L('bonuses', 'bonus')} +${pct(fx.combo.bonus)}` : ''
      return L(`Combo holds ${secs(2 + fx.combo.graceMs / 1000)}${bonus}`, `Le combo tient ${secs(2 + fx.combo.graceMs / 1000)}${bonus}`)
    }
    case 'events':
      return capital(
        [
          fx.events.rewardMultiplier !== 1 ? L(`rewards ${times(fx.events.rewardMultiplier)}`, `gains ${times(fx.events.rewardMultiplier)}`) : null,
          fx.events.frequency !== 1 ? L(`${times(fx.events.frequency)} as often`, `fréquence ${times(fx.events.frequency)}`) : null,
          fx.events.duration !== 1 ? L(`effects ${times(fx.events.duration)} as long`, `durée des effets ${times(fx.events.duration)}`) : null,
        ]
          .filter(Boolean)
          .join(', '),
      )
    case 'reputation':
      return L(
        `A customer every ${every(fx.reputation)} of production, orders ${pct(1 - fx.reputation)} cheaper`,
        `Un client toutes les ${every(fx.reputation)} de production, commandes ${pct(1 - fx.reputation)} moins chères`,
      )
    case 'capacity':
      return L(
        `${BALANCE.armory.capacity + fx.armoryCapacity} orders can wait`,
        `${BALANCE.armory.capacity + fx.armoryCapacity} commandes peuvent attendre`,
      )
    case 'coinChance':
      return L(`${oneIn(fx.coinChance)} drops Gold Coins`, `${oneIn(fx.coinChance)} fait tomber des pièces d’or`)
  }
}
