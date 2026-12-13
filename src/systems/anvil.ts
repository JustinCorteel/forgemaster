import { ANVIL, ANVIL_FORMS, ANVIL_MAX_LEVEL, type AnvilFormDef, type AnvilPerk } from '../data/anvil'
import { BALANCE } from '../data/balance'
import { L } from '../i18n'
import type { ActiveEffect, GameState, GuideState, LegacyState, MerchantState } from '../types/game'
import { formatPercent } from '../utils/format'
import { roundPrice } from './armory'
import { isMaterialDiscovered } from './materials'
import { getRelicBoosts } from './relics'

export interface AnvilEffects {
  /** Multiplies your own blow (base strike × upgrades × hammer); Strikers are not affected. */
  strikeMultiplier: number
  /** Multiplies all production. */
  productionMultiplier: number
  /** Share of production per second each strike adds. */
  share: number
  critChance: number
  critMultiplier: number
  /** Extra Gold Coins on deliveries (0.25 = +25%). */
  orderCoins: number
  /** Automatic strikes per second, and their strength (fraction of a strike). */
  autoPerSecond: number
  autoPower: number
  /** Steel (v0.7): every `rhythmEvery`-th strike of a combo hits ×rhythmMultiplier (0 = none). */
  rhythmEvery: number
  rhythmMultiplier: number
  /** Crystal (v0.7.4): full after `songStrikes` strikes, it sings: production ×songMultiplier for songSeconds (0 = none). */
  songStrikes: number
  songSeconds: number
  songMultiplier: number
  /** Adamantite (v0.7): the combo never falls below its first tier once reached. */
  comboFloor: boolean
}

/** The crystal's song (v0.7.4): a production effect under this name, shown with the others. */
export const CRYSTAL_SONG = 'Crystal Song'

/** 0..1 of the song still to play (0 when it is silent). */
export function songLeft(effect: ActiveEffect | undefined, now: number): number {
  if (!effect || effect.endsAt <= now) return 0
  return Math.min(1, (effect.endsAt - now) / (effect.endsAt - effect.startedAt))
}

export interface AnvilLevelCost {
  level: number
  form: AnvilFormDef
  /** True when this level reshapes the anvil into a new form (and grants its perk). */
  newForm: boolean
  iron: number
  material: string | null
  materialAmount: number
  coins: number
}

export function clampAnvilLevel(level: number): number {
  return Math.max(0, Math.min(ANVIL_MAX_LEVEL, Math.floor(Number.isFinite(level) ? level : 0)))
}

/** The form a level belongs to (level 0 is a plain iron anvil). */
export function getAnvilForm(level: number): AnvilFormDef {
  const l = clampAnvilLevel(level)
  return ANVIL_FORMS[l === 0 ? 0 : Math.floor((l - 1) / ANVIL.levelsPerForm)]
}

function applyPerk(fx: AnvilEffects, perk: AnvilPerk): void {
  switch (perk.type) {
    case 'share':
      fx.share += perk.value
      break
    case 'critical':
      fx.critChance += perk.chance
      fx.critMultiplier = Math.max(fx.critMultiplier, perk.multiplier)
      break
    case 'orderCoins':
      fx.orderCoins += perk.value
      break
    case 'autoStrike':
      fx.autoPerSecond += perk.perSecond
      fx.autoPower = Math.max(fx.autoPower, perk.power)
      break
    case 'strike':
      fx.strikeMultiplier *= perk.value
      break
    case 'rhythm':
      fx.rhythmEvery = perk.every
      fx.rhythmMultiplier = perk.multiplier
      break
    case 'song':
      fx.songStrikes = perk.strikes
      fx.songSeconds = perk.seconds
      fx.songMultiplier = perk.multiplier
      break
    case 'comboFloor':
      fx.comboFloor = true
      break
  }
}

/** Everything the anvil gives at a level. */
export function getAnvilEffects(level: number): AnvilEffects {
  const l = clampAnvilLevel(level)
  const fx: AnvilEffects = {
    strikeMultiplier: 1 + ANVIL.strikePerLevel * l,
    productionMultiplier: 1 + ANVIL.productionPerLevel * l,
    share: 0,
    critChance: BALANCE.critical.chance,
    critMultiplier: BALANCE.critical.multiplier,
    orderCoins: 0,
    autoPerSecond: 0,
    autoPower: 0,
    rhythmEvery: 0,
    rhythmMultiplier: 1,
    songStrikes: 0,
    songSeconds: 0,
    songMultiplier: 1,
    comboFloor: false,
  }
  ANVIL_FORMS.forEach((form, index) => {
    if (l >= index * ANVIL.levelsPerForm + 1) applyPerk(fx, form.perk)
  })
  fx.critChance = Math.min(1, fx.critChance)
  return fx
}

/** What it takes to reach `level` (from level - 1), or null past the last level. */
export function getAnvilLevelCost(level: number): AnvilLevelCost | null {
  if (level < 1 || level > ANVIL_MAX_LEVEL) return null
  const formIndex = Math.floor((level - 1) / ANVIL.levelsPerForm)
  const inForm = (level - 1) % ANVIL.levelsPerForm
  const form = ANVIL_FORMS[formIndex]
  return {
    level,
    form,
    newForm: inForm === 0,
    iron: roundPrice(ANVIL.ironBase * ANVIL.ironGrowth ** (level - 1)),
    material: form.material,
    materialAmount: form.material ? form.materialBase * 2 ** inForm : 0,
    coins: form.coins * (inForm + 1),
  }
}

export type AnvilBlocker = 'max' | 'locked' | 'undiscovered' | 'iron' | 'material' | 'coins'

/** Why the next level can't be bought right now (null = it can). */
type AnvilPurse = Pick<GameState, 'anvil' | 'ingots' | 'materials' | 'goldCoins' | 'totalProduced'> & {
  merchant?: Pick<MerchantState, 'anvilDiscount'>
  legacy?: Pick<LegacyState, 'relics'>
  /** v0.9: the anvil opens with the first tool bought. */
  guide?: Pick<GuideState, 'revealed'>
  tools?: GameState['tools']
  /** v0.12: copper and steel are found in the mine. */
  mine?: GameState['mine']
}

/**
 * Iron the next level really costs: the merchant's Light Hammer takes a share off (v0.6), and so
 * does the Meteor Shard relic (v0.7).
 */
export function getAnvilIronCost(state: Pick<AnvilPurse, 'anvil' | 'merchant' | 'legacy'>): number {
  const next = getAnvilLevelCost(state.anvil + 1)
  if (!next) return 0
  const relic = getRelicBoosts(state.legacy?.relics ?? []).anvilIron
  return Math.ceil(next.iron * (1 - (state.merchant?.anvilDiscount ?? 0)) * relic)
}

export function getAnvilBlocker(state: AnvilPurse): AnvilBlocker | null {
  const next = getAnvilLevelCost(state.anvil + 1)
  if (!next) return 'max'
  const toolBought = Object.values(state.tools ?? {}).some((level) => level > 0)
  if (state.guide && state.anvil === 0 && !toolBought && !state.guide.revealed.includes('anvil')) return 'locked'
  if (next.material && !isMaterialDiscovered(next.material, state)) return 'undiscovered'
  if (state.ingots + 1e-9 < getAnvilIronCost(state)) return 'iron'
  if (next.material && (state.materials[next.material] ?? 0) + 1e-9 < next.materialAmount) return 'material'
  if (state.goldCoins < next.coins) return 'coins'
  return null
}

export function canUpgradeAnvil(state: AnvilPurse): boolean {
  return getAnvilBlocker(state) === null
}

/** Gold Coins an order pays with the anvil's bonus and Guildmaster Corwin's (`legacyBonus`). */
export function getOrderReward(reward: number, anvilLevel: number, legacyBonus = 0): number {
  return Math.round(reward * (1 + getAnvilEffects(anvilLevel).orderCoins + legacyBonus))
}

const pct = (v: number) => formatPercent(v)

export function describeAnvilPerk(perk: AnvilPerk): string {
  switch (perk.type) {
    case 'share':
      return L(`Each strike adds ${pct(perk.value)} of your production`, `Chaque coup ajoute ${pct(perk.value)} de votre production`)
    case 'critical':
      return L(
        `Critical strikes: ${pct(perk.chance)} more chance, they hit ×${perk.multiplier}`,
        `Coups critiques : ${pct(perk.chance)} de chances en plus, ils frappent ×${perk.multiplier}`,
      )
    case 'orderCoins':
      return L(`Armory orders pay ${pct(perk.value)} more Gold Coins`, `Les commandes de l’armurerie rapportent ${pct(perk.value)} de pièces d’or en plus`)
    case 'autoStrike':
      return L(
        `Strikes on its own ${perk.perSecond}× per second at ${pct(perk.power)} power (while the forge is open)`,
        `Frappe toute seule ${perk.perSecond} fois par seconde à ${pct(perk.power)} de puissance (quand la forge est ouverte)`,
      )
    case 'strike':
      return L(`Your blow ×${perk.value}`, `Votre frappe ×${perk.value}`)
    case 'rhythm':
      return L(
        `Every ${perk.every}th strike of a combo rings true: ×${perk.multiplier}`,
        `Chaque ${perk.every}e coup d’un combo sonne juste : ×${perk.multiplier}`,
      )
    case 'song':
      return L(
        `Every ${perk.strikes} strikes the crystal sings: your workers produce ×${perk.multiplier} for ${perk.seconds} s`,
        `Tous les ${perk.strikes} coups, le cristal chante : vos ouvriers produisent ×${perk.multiplier} pendant ${perk.seconds}\u00a0s`,
      )
    case 'comboFloor':
      return L(
        'Once your combo is hot, it never cools below its first tier',
        'Une fois votre combo chaud, il ne redescend jamais sous son premier palier',
      )
  }
}
