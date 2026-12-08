import { EPSILON } from '../systems/economy'

const SCALES = [
  { value: 1e33, long: 'decillion', short: 'Dc' },
  { value: 1e30, long: 'nonillion', short: 'No' },
  { value: 1e27, long: 'octillion', short: 'Oc' },
  { value: 1e24, long: 'septillion', short: 'Sp' },
  { value: 1e21, long: 'sextillion', short: 'Sx' },
  { value: 1e18, long: 'quintillion', short: 'Qi' },
  { value: 1e15, long: 'quadrillion', short: 'Qa' },
  { value: 1e12, long: 'trillion', short: 'T' },
  { value: 1e9, long: 'billion', short: 'B' },
  { value: 1e6, long: 'million', short: 'M' },
] as const

const grouping = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/**
 * Truncates (never rounds up) so a displayed balance is never more than what you own.
 * `steady` keeps the trailing zeros: "1.200 million" instead of "1.2 million", so a counter that
 * changes ten times a second keeps the same width and doesn't push its neighbours around.
 */
function truncate(n: number, digits: number, steady = false): string {
  const f = 10 ** digits
  const t = Math.floor(n * f + EPSILON) / f
  const text = t.toFixed(digits)
  return steady ? text : text.replace(/\.?0+$/, '')
}

function scaled(value: number, style: 'long' | 'short', steady = false): string {
  const scale = SCALES.find((s) => value >= s.value)
  if (!scale) return grouping.format(Math.floor(value + EPSILON))
  const n = value / scale.value
  const digits = n >= 100 ? 1 : n >= 10 ? 2 : 3
  const text = truncate(n, style === 'short' ? Math.min(digits, 2) : digits, steady)
  return style === 'long' ? `${text} ${scale.long}` : `${text}${scale.short}`
}

/** Whole ingots: 1,234,567 → "1.234 million". */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return grouping.format(Math.floor(v + EPSILON))
  return scaled(v, 'long')
}

/**
 * Like formatNumber, for counters that change all the time (the header): always four figures past a
 * million ("1.200 million", "12.05 million", "120.5 million"), so the text keeps its width.
 */
export function formatSteadyNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return grouping.format(Math.floor(v + EPSILON))
  return scaled(v, 'long', true)
}

/** Phone header (v0.7): the short form with steady width, "5.00M", "12.05B", "120.5T". */
export function formatSteadyShort(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return grouping.format(Math.floor(v + EPSILON))
  return scaled(v, 'short', true)
}

/** Like formatRate, keeping trailing zeros ("0.50", "58.0") for the same reason. */
export function formatSteadyRate(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v === 0) return '0'
  if (v < 10) return truncate(v, 2, true)
  if (v < 100) return truncate(v, 1, true)
  if (v < 1e6) return grouping.format(Math.floor(v + EPSILON))
  return scaled(v, 'long', true)
}

/**
 * Like formatCompact, keeping the trailing zeros ("10.00K", "100.0K", "5.00M") for amounts that keep
 * growing (v0.7.2, the materials column): six characters at most below a quadrillion.
 */
export function formatSteadyCompact(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 10_000) return grouping.format(Math.floor(v + EPSILON))
  if (v < 1e6) return `${truncate(v / 1000, v < 1e5 ? 2 : 1, true)}K`
  return scaled(v, 'short', true)
}

/** Short form for tight spots: 12,345 → "12.34K", 3.2e9 → "3.2B". */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 10_000) return grouping.format(Math.floor(v + EPSILON))
  if (v < 1e6) return `${truncate(v / 1000, v < 1e5 ? 2 : 1)}K`
  return scaled(v, 'short')
}

/** Rates and gains, which can be fractional: 0.1, 2.5, 1,250, 4.2 million. */
export function formatRate(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v === 0) return '0'
  if (v < 10) return truncate(v, 2)
  if (v < 100) return truncate(v, 1)
  if (v < 1e6) return grouping.format(Math.floor(v + EPSILON))
  return scaled(v, 'long')
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  // A no-break space keeps each number with its unit when the line wraps ("2 h", not "2 / h").
  const u = (n: number, unit: string) => `${n}\u00a0${unit}`
  if (d > 0) return h > 0 ? `${u(d, 'd')} ${u(h, 'h')}` : u(d, 'd')
  if (h > 0) return m > 0 ? `${u(h, 'h')} ${u(m, 'min')}` : u(h, 'h')
  if (m > 0) return sec > 0 ? `${u(m, 'min')} ${u(sec, 's')}` : u(m, 'min')
  return u(sec, 's')
}

/** "just now", "12 s ago", "4 min ago", "2 h ago". */
export function formatAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 3) return 'just now'
  if (s < 60) return `${s} s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}
