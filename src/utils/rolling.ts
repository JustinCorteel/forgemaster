// Rolling counters: a number that changes a lot counts up (or down) to its new value
// instead of jumping. Small steps, like a production tick, still land at once.

export const ROLL = {
  /** Changes smaller than this share of the number jump straight there. */
  minShare: 0.02,
  /** Counting up, from a small change to a change that multiplies the number. */
  upMs: [280, 950] as const,
  /** Counting down (a purchase) is quicker: the cost is already known. */
  downMs: [200, 450] as const,
}

/** How long the counter takes to go from `from` to `to`; 0 means jump. */
export function rollDuration(from: number, to: number): number {
  const delta = to - from
  if (!Number.isFinite(delta) || delta === 0) return 0
  const scale = Math.max(Math.abs(from), Math.abs(to), 1)
  const share = Math.abs(delta) / scale
  if (share < ROLL.minShare) return 0
  const [short, long] = delta > 0 ? ROLL.upMs : ROLL.downMs
  const t = (share - ROLL.minShare) / (1 - ROLL.minShare)
  return Math.round(short + (long - short) * Math.min(1, t))
}

export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/** The value shown `elapsed` ms into a roll. */
export function rollValue(from: number, to: number, elapsed: number, duration: number): number {
  if (duration <= 0 || elapsed >= duration) return to
  return from + (to - from) * easeOutCubic(Math.max(0, elapsed) / duration)
}
