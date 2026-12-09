import { BALANCE } from '../data/balance'
import type { OfflineReport } from '../types/game'

/**
 * OfflineGain = ProductionPerSecond × (OfflineSeconds × 0.5 + SlowSeconds × 0.15)
 * OfflineSeconds is capped (2 hours, more with Old Tom the Night Watchman). v0.10: then the fires
 * burn low for up to 8 hours more (SlowSeconds); after that the forge waits for you, so coming back
 * after two days pays the same as coming back at the end of the low fires.
 * `capSeconds` and `slowCapSeconds` are those limits, minus what back-to-back absences already used.
 * Negative or invalid durations give nothing.
 */
export function computeOfflineGain(
  productionPerSecond: number,
  secondsAway: number,
  capSeconds: number = BALANCE.offline.maxSeconds,
  slowCapSeconds: number = BALANCE.offline.slowSeconds,
): OfflineReport {
  const away = Number.isFinite(secondsAway) && secondsAway > 0 ? secondsAway : 0
  const cap = Number.isFinite(capSeconds) ? Math.max(0, capSeconds) : 0
  const slowCap = Number.isFinite(slowCapSeconds) ? Math.max(0, slowCapSeconds) : 0
  const counted = Math.min(away, cap)
  const slow = Math.min(away - counted, slowCap)
  const pps = Number.isFinite(productionPerSecond) && productionPerSecond > 0 ? productionPerSecond : 0
  const efficiency = BALANCE.offline.efficiency
  const slowEfficiency = BALANCE.offline.slowEfficiency
  return {
    secondsAway: away,
    secondsCounted: counted,
    productionPerSecond: pps,
    efficiency,
    gain: pps * (counted * efficiency + slow * slowEfficiency),
    slowSeconds: slow,
    slowEfficiency,
    slowLimitSeconds: BALANCE.offline.slowSeconds,
  }
}

/**
 * Two absences in a row (e.g. the reward modal is still open) are combined into one report.
 * The second one must have been computed with the cap left by the first, so the sum stays
 * within one cap.
 */
export function mergeOfflineReports(a: OfflineReport, b: OfflineReport): OfflineReport {
  const merged: OfflineReport = {
    secondsAway: a.secondsAway + b.secondsAway,
    secondsCounted: a.secondsCounted + b.secondsCounted,
    productionPerSecond: b.productionPerSecond,
    efficiency: b.efficiency,
    gain: a.gain + b.gain,
    ...(b.limitSeconds !== undefined || a.limitSeconds !== undefined ? { limitSeconds: b.limitSeconds ?? a.limitSeconds } : {}),
    ...(a.temperedSeconds || b.temperedSeconds ? { temperedSeconds: (a.temperedSeconds ?? 0) + (b.temperedSeconds ?? 0) } : {}),
    ...(a.slowSeconds !== undefined || b.slowSeconds !== undefined
      ? {
          slowSeconds: (a.slowSeconds ?? 0) + (b.slowSeconds ?? 0),
          slowEfficiency: b.slowEfficiency ?? a.slowEfficiency,
          slowLimitSeconds: b.slowLimitSeconds ?? a.slowLimitSeconds,
        }
      : {}),
  }
  const materials: Record<string, number> = { ...a.materials }
  for (const [id, amount] of Object.entries(b.materials ?? {})) materials[id] = (materials[id] ?? 0) + amount
  return Object.keys(materials).length ? { ...merged, materials } : merged
}

/** Seconds of offline production still available before the limit, given a pending report. */
export function offlineCapLeft(pending: OfflineReport | null, limitSeconds: number = BALANCE.offline.maxSeconds): number {
  return Math.max(0, limitSeconds - (pending?.secondsCounted ?? 0))
}

/** v0.10: seconds of the low fires still available, given a pending report. */
export function slowCapLeft(pending: OfflineReport | null): number {
  return Math.max(0, BALANCE.offline.slowSeconds - (pending?.slowSeconds ?? 0))
}
