// Vibration on phones that allow it (Android browsers; iPhones don't expose vibration to web pages).
// A tick on each strike, longer patterns for the big moments. Off with its own switch.
//
// Browsers refuse to vibrate for a page shown inside another site's page (a cross-origin frame,
// which is how a Claude artifact is shown), and Android stays still in silent mode. The first case
// can be detected: the switch then says vibration is blocked here instead of pretending to work.

export type HapticKind =
  | 'strike'
  | 'crit'
  | 'tier'
  | 'jackpot'
  | 'starfall'
  | 'coin'
  | 'buy'
  | 'collect'
  | 'record'
  | 'achievement'

/**
 * Milliseconds: a number is one pulse, a list alternates vibration and pause.
 * The browser can't set the strength, only the length, and most phone motors barely start
 * under 20 ms: the shortest tick here is 30 ms, so it is felt.
 */
export const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  strike: 30,
  crit: 55,
  tier: [45, 60, 70],
  jackpot: [60, 50, 60, 50, 140],
  starfall: [80, 60, 80, 60, 80, 60, 300],
  coin: [30, 50, 40],
  buy: 40,
  collect: [35, 50, 55],
  record: [40, 70, 80],
  achievement: [30, 60, 40],
}

/** Patterns at most this long are ticks: they never cut off a longer pattern that is still playing. */
const TICK_MS = 40

export function patternLength(pattern: number | number[]): number {
  return Array.isArray(pattern) ? pattern.reduce((sum, ms) => sum + ms, 0) : pattern
}

/**
 * Whether a pattern may start now. Calling vibrate() replaces whatever is playing, so a strike
 * tick in the middle of a jackpot pattern would silence it: ticks wait, longer patterns win.
 */
export function mayVibrate(length: number, now: number, busyUntil: number): boolean {
  return length > TICK_MS || now >= busyUntil
}

/** True when the page runs inside a frame from another site, where browsers block vibration. */
export function isCrossOriginFrame(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.top === window.self) return false
    // Reading the top page's address throws when it belongs to another site.
    return typeof window.top?.location.href !== 'string'
  } catch {
    return true
  }
}

class Haptics {
  enabled = true
  readonly supported: boolean
  /** The phone could vibrate, but the browser won't let this page do it (see above). */
  blocked = false
  private busyUntil = 0
  private readonly listeners = new Set<() => void>()

  constructor() {
    // Desktop Chrome has vibrate() too, but nothing to shake: only touch screens count.
    this.supported =
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches === true
    this.blocked = this.supported && isCrossOriginFrame()
  }

  /** Called when `blocked` changes. Returns the unsubscribe function. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private block(): void {
    if (this.blocked) return
    this.blocked = true
    for (const listener of this.listeners) listener()
  }

  play(kind: HapticKind): void {
    if (!this.enabled || !this.supported || this.blocked) return
    const pattern = HAPTIC_PATTERNS[kind]
    const length = patternLength(pattern)
    const now = performance.now()
    if (!mayVibrate(length, now, this.busyUntil)) return
    let accepted = true
    try {
      accepted = navigator.vibrate(pattern)
    } catch {
      accepted = false
    }
    // Refused (other than before the first tap): this page may not vibrate at all.
    if (!accepted && navigator.userActivation?.hasBeenActive !== false) {
      this.block()
      return
    }
    if (length > TICK_MS) this.busyUntil = now + length
  }
}

export const haptics = new Haptics()
