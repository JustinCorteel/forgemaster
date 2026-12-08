import { BALANCE } from '../data/balance'
import type { ComboState, ComboView } from '../types/game'
import type { ComboModifiers } from './tools'

const { graceMs, decayPerSecond, maxCount, tiers } = BALANCE.combo

export const EMPTY_COMBO: ComboState = { count: 0, lastClickAt: 0 }
const NO_MODS: ComboModifiers = { graceMs: 0, bonus: 0 }

/** Current combo value. It holds during the grace period (longer with bellows), then drains steadily. */
export function getComboCount(combo: ComboState, now: number, mods: ComboModifiers = NO_MODS): number {
  if (combo.count <= 0) return 0
  const idle = now - combo.lastClickAt
  const grace = graceMs + mods.graceMs
  if (idle <= grace) return combo.count
  const lost = ((idle - grace) / 1000) * decayPerSecond
  // Adamantite anvil (v0.7): once the combo has reached the floor, it never drains below it.
  const floor = mods.floor && combo.count >= mods.floor ? mods.floor : 0
  return Math.max(floor, Math.floor(combo.count - lost))
}

export function registerComboClick(combo: ComboState, now: number, mods: ComboModifiers = NO_MODS): ComboState {
  return { count: Math.min(maxCount, getComboCount(combo, now, mods) + 1), lastClickAt: now }
}

/** 1.0, then 1.25 at 25+ and 1.5 at 50+ (plus the bellows bonus once a tier is reached). Strikes only. */
export function getComboMultiplier(count: number, mods: ComboModifiers = NO_MODS): number {
  let bonus = 0
  for (const tier of tiers) if (count >= tier.threshold) bonus = tier.bonus
  return bonus > 0 ? 1 + bonus + mods.bonus : 1
}

export function getComboView(combo: ComboState, now: number, mods: ComboModifiers = NO_MODS): ComboView {
  const count = getComboCount(combo, now, mods)
  let tierName: string | null = null
  let nextThreshold: number | null = null
  for (const tier of tiers) {
    if (count >= tier.threshold) tierName = tier.name
    else if (nextThreshold === null) nextThreshold = tier.threshold
  }
  const top = tiers[tiers.length - 1].threshold
  return {
    count,
    multiplier: getComboMultiplier(count, mods),
    tierName,
    nextThreshold,
    ratio: Math.min(1, count / top),
    draining: count > 0 && now - combo.lastClickAt > graceMs + mods.graceMs,
    floor: mods.floor ?? 0,
    tiers: tiers.map((t) => ({ threshold: t.threshold, bonus: t.bonus + mods.bonus, name: t.name })),
  }
}
