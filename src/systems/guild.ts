import { GUILD_UPGRADES } from '../data/guild'
import { TOOLS } from '../data/tools'
import type { GameState, GuildUpgradeDef } from '../types/game'
import { L } from '../i18n'
import { formatDecimal, formatPercent } from '../utils/format'
import { getToolLevel } from './tools'

// The Guild Hall (v0.7): endless upgrades bought with Gold Coins once the workshop is complete.

export interface GuildEffects {
  /** Production multiplier (1 + 3% per Charter level). */
  production: number
  /** Multiplier on your blow. */
  strike: number
  /** Multiplier on the reputation each customer needs (≤ 1: they come sooner). */
  customers: number
  /** Multiplier on the chance of uncommon and rarer orders (≥ 1). */
  rarity: number
  /** Materials multiplier. */
  materials: number
}

export const NO_GUILD: GuildEffects = { production: 1, strike: 1, customers: 1, rarity: 1, materials: 1 }

export function getGuildLevel(guild: Readonly<Record<string, number>>, id: string): number {
  return Math.max(0, Math.floor(guild[id] ?? 0))
}

/** Gold Coins for level `level` (1-based), × `discount` (the Founders' Charter relic). */
export function getGuildCost(def: GuildUpgradeDef, level: number, discount = 1): number {
  return Math.max(1, Math.ceil(def.cost * def.growth ** (level - 1) * discount - 1e-9))
}

/** Tool levels bought, and how many there are in all. */
export function getWorkshopProgress(tools: Readonly<Record<string, number>>): { owned: number; total: number } {
  let owned = 0
  let total = 0
  for (const def of TOOLS) {
    owned += getToolLevel(tools, def.id)
    total += def.levels.length
  }
  return { owned, total }
}

/** The Guild Hall opens once every tool is fully upgraded, and stays open for the rest of the run. */
export function isGuildOpen(state: Pick<GameState, 'tools' | 'guild'>): boolean {
  const { owned, total } = getWorkshopProgress(state.tools)
  return owned >= total || Object.values(state.guild).some((l) => l > 0)
}

export function canBuyGuild(
  state: Pick<GameState, 'tools' | 'guild' | 'goldCoins'>,
  def: GuildUpgradeDef,
  discount = 1,
): boolean {
  if (!isGuildOpen(state)) return false
  return state.goldCoins + 1e-9 >= getGuildCost(def, getGuildLevel(state.guild, def.id) + 1, discount)
}

export function getGuildEffects(guild: Readonly<Record<string, number>>): GuildEffects {
  const fx = { ...NO_GUILD }
  for (const def of GUILD_UPGRADES) {
    const level = getGuildLevel(guild, def.id)
    if (level === 0) continue
    switch (def.effect) {
      case 'production':
        fx.production += def.value * level
        break
      case 'strike':
        fx.strike += def.value * level
        break
      case 'customers':
        fx.customers = 1 / (1 + def.value * level)
        break
      case 'rarity':
        fx.rarity += def.value * level
        break
      case 'materials':
        fx.materials += def.value * level
        break
    }
  }
  return fx
}

const pct = (x: number) => formatPercent(x)

/** What an upgrade gives at a level, in a few words. */
export function describeGuild(def: GuildUpgradeDef, level: number): string {
  if (level <= 0) return L('Nothing yet', 'Rien pour l’instant')
  switch (def.effect) {
    case 'production':
      return `+${pct(def.value * level)} production`
    case 'strike':
      return L(`+${pct(def.value * level)} to your blow`, `+${pct(def.value * level)} à votre frappe`)
    case 'customers':
      return L(
        `Customers come ${pct(1 - 1 / (1 + def.value * level))} sooner`,
        `Les clients viennent ${pct(1 - 1 / (1 + def.value * level))} plus tôt`,
      )
    case 'rarity': {
      // v0.8.5: two decimals (it showed "×1" through formatCompact, which drops them under 10,000)
      const times = `×${formatDecimal(1 + def.value * level, 2)}`
      return L(`Rare orders ${times} as likely`, `Commandes rares ${times} plus probables`)
    }
    case 'materials':
      return L(`+${pct(def.value * level)} materials`, `+${pct(def.value * level)} de matériaux`)
  }
}

/** What the next level adds, in a few words. */
export function describeGuildStep(def: GuildUpgradeDef): string {
  switch (def.effect) {
    case 'production':
      return `+${pct(def.value)} production`
    case 'strike':
      return L(`+${pct(def.value)} to your blow`, `+${pct(def.value)} à votre frappe`)
    case 'customers':
      return L('Customers come a little sooner', 'Les clients viennent un peu plus tôt')
    case 'rarity':
      return L('Rarer orders a little more often', 'Des commandes plus rares un peu plus souvent')
    case 'materials':
      return L(`+${pct(def.value)} materials`, `+${pct(def.value)} de matériaux`)
  }
}
