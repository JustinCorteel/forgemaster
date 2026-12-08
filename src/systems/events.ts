import { BALANCE } from '../data/balance'
import { EVENT_LIST } from '../data/events'
import type { EventKind, SpawnedEvent } from '../types/game'

export type RandomFn = () => number

function between(random: RandomFn, [min, max]: readonly [number, number]): number {
  return min + random() * (max - min)
}

/** `frequency` > 1 (tongs) shortens the wait. */
export function scheduleNextEvent(now: number, random: RandomFn, first = false, frequency = 1): number {
  return now + between(random, first ? BALANCE.events.firstDelayMs : BALANCE.events.delayMs) / frequency
}

export function rollEventKind(random: RandomFn): EventKind {
  const total = EVENT_LIST.reduce((sum, e) => sum + e.weight, 0)
  let roll = random() * total
  for (const e of EVENT_LIST) {
    roll -= e.weight
    if (roll < 0) return e.kind
  }
  return EVENT_LIST[EVENT_LIST.length - 1].kind
}

export function createSpawn(id: number, now: number, random: RandomFn): SpawnedEvent {
  // Keep collectibles inside the stage, away from the edges.
  return {
    id,
    kind: rollEventKind(random),
    x: 0.12 + random() * 0.76,
    y: 0.14 + random() * 0.56,
    spawnedAt: now,
    expiresAt: now + BALANCE.events.lifetimeMs,
  }
}

export function computeBlessedReward(productionPerSecond: number, strikeValue: number, multiplier = 1): number {
  const { productionSeconds, strikeMultiple, minimum } = BALANCE.blessedIngot
  return Math.max(productionPerSecond * productionSeconds, strikeValue * strikeMultiple, minimum) * multiplier
}
