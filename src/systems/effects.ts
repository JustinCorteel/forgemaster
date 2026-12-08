import type { ActiveEffect, EffectKind } from '../types/game'

/**
 * Adds an effect. Triggering the same effect again refreshes it instead of stacking; effects of
 * the same kind from different sources (an event and a merchant's scroll) do stack.
 */
export function addEffect(effects: readonly ActiveEffect[], effect: ActiveEffect): ActiveEffect[] {
  return [...effects.filter((e) => e.kind !== effect.kind || e.name !== effect.name), effect]
}

export function pruneEffects(effects: readonly ActiveEffect[], now: number): ActiveEffect[] {
  return effects.filter((e) => e.endsAt > now)
}

export function getTemporaryMultiplier(
  effects: readonly ActiveEffect[],
  kind: EffectKind,
  now: number,
): number {
  let m = 1
  for (const e of effects) if (e.kind === kind && e.endsAt > now) m *= e.multiplier
  return m
}
