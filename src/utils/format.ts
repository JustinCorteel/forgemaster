import { getLang, plural } from '../i18n'
import { EPSILON } from '../systems/economy'

// Numbers, durations and percentages in the player's language (v0.8.5). English: 1,234 · 1.5K ·
// 2.3M · 4.1B · "4.1 billion". French: 1 234 · 1,5 k · 2,3 M · 4,1 Md · "4,1 milliards" (long
// scale: milliard 10⁹, billion 10¹², billiard 10¹⁵…), a decimal comma and a (narrow) no-break
// space before units and %.

const SCALES = [
  { value: 1e33, long: 'decillion', short: 'Dc', frLong: 'quintilliard', frShort: 'Qtd' },
  { value: 1e30, long: 'nonillion', short: 'No', frLong: 'quintillion', frShort: 'Qt' },
  { value: 1e27, long: 'octillion', short: 'Oc', frLong: 'quadrilliard', frShort: 'Qd' },
  { value: 1e24, long: 'septillion', short: 'Sp', frLong: 'quadrillion', frShort: 'Qn' },
  { value: 1e21, long: 'sextillion', short: 'Sx', frLong: 'trilliard', frShort: 'Td' },
  { value: 1e18, long: 'quintillion', short: 'Qi', frLong: 'trillion', frShort: 'Tn' },
  { value: 1e15, long: 'quadrillion', short: 'Qa', frLong: 'billiard', frShort: 'Bd' },
  { value: 1e12, long: 'trillion', short: 'T', frLong: 'billion', frShort: 'Bn' },
  { value: 1e9, long: 'billion', short: 'B', frLong: 'milliard', frShort: 'Md' },
  { value: 1e6, long: 'million', short: 'M', frLong: 'million', frShort: 'M' },
] as const

/** No-break space (between a number and a word) and narrow no-break space (thousands, units, %). */
const NBSP = ' '
const NNBSP = ' '

const groupingEn = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const groupingFr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

const fr = () => getLang() === 'fr'

/** Whole numbers with thousands separators: 1,234,567 or 1 234 567. */
export function formatInteger(value: number): string {
  return (fr() ? groupingFr : groupingEn).format(Math.floor(value + EPSILON))
}

/** A decimal written by toFixed, with the French comma when needed. */
function decimal(text: string): string {
  return fr() ? text.replace('.', ',') : text
}

/** A number with `digits` decimals at most (trailing zeros dropped): 1.5, 1,63. */
export function formatDecimal(value: number, digits: number): string {
  // Trailing zeros go only after a decimal point (v0.12: 30 with no decimals stayed "3").
  const fixed = value.toFixed(digits)
  return decimal(digits > 0 ? fixed.replace(/\.?0+$/, '') || '0' : fixed)
}

/** A number with exactly `digits` decimals: 1.10, 1,10. */
export function formatFixed(value: number, digits: number): string {
  return decimal(value.toFixed(digits))
}

/** A share as a percentage: 0.4 → "40%" / "40 %"; `digits` decimals at most. */
export function formatPercent(share: number, digits = 0): string {
  const n = digits > 0 ? formatDecimal(share * 100, digits) : String(Math.round(share * 100))
  return fr() ? `${n}${NNBSP}%` : `${n}%`
}

/** A multiplier: ×1.5, ×1,5. */
export function formatTimes(value: number, digits = 2): string {
  return `×${formatDecimal(value, digits)}`
}

/**
 * Truncates (never rounds up) so a displayed balance is never more than what you own.
 * `steady` keeps the trailing zeros: "1.200 million" instead of "1.2 million", so a counter that
 * changes ten times a second keeps the same width and doesn't push its neighbours around.
 */
function truncate(n: number, digits: number, steady = false): string {
  const f = 10 ** digits
  const t = Math.floor(n * f + EPSILON) / f
  const text = t.toFixed(digits)
  return decimal(steady ? text : text.replace(/\.?0+$/, ''))
}

function scaled(value: number, style: 'long' | 'short', steady = false): string {
  const scale = SCALES.find((s) => value >= s.value)
  if (!scale) return formatInteger(value)
  const n = value / scale.value
  const digits = n >= 100 ? 1 : n >= 10 ? 2 : 3
  const text = truncate(n, style === 'short' ? Math.min(digits, 2) : digits, steady)
  if (fr()) {
    return style === 'long'
      ? `${text}${NBSP}${plural(n, scale.frLong, `${scale.frLong}s`)}`
      : `${text}${NNBSP}${scale.frShort}`
  }
  return style === 'long' ? `${text} ${scale.long}` : `${text}${scale.short}`
}

/** Thousands below a million in the short forms: "12.34K", "12,34 k". */
function thousands(v: number, steady: boolean): string {
  const text = truncate(v / 1000, v < 1e5 ? 2 : 1, steady)
  return fr() ? `${text}${NNBSP}k` : `${text}K`
}

/** Whole ingots: 1,234,567 → "1.234 million". */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return formatInteger(v)
  return scaled(v, 'long')
}

/**
 * Like formatNumber, for counters that change all the time (the header): always four figures past a
 * million ("1.200 million", "12.05 million", "120.5 million"), so the text keeps its width.
 */
export function formatSteadyNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return formatInteger(v)
  return scaled(v, 'long', true)
}

/** Phone header (v0.7): the short form with steady width, "5.00M", "12.05B", "120.5T". */
export function formatSteadyShort(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 1e6) return formatInteger(v)
  return scaled(v, 'short', true)
}

/** Like formatRate, keeping trailing zeros ("0.50", "58.0") for the same reason. */
export function formatSteadyRate(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v === 0) return '0'
  if (v < 10) return truncate(v, 2, true)
  if (v < 100) return truncate(v, 1, true)
  if (v < 1e6) return formatInteger(v)
  return scaled(v, 'long', true)
}

/**
 * Like formatCompact, keeping the trailing zeros ("10.00K", "100.0K", "5.00M") for amounts that keep
 * growing (v0.7.2, the materials column): six characters at most below a quadrillion.
 */
export function formatSteadyCompact(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 10_000) return formatInteger(v)
  if (v < 1e6) return thousands(v, true)
  return scaled(v, 'short', true)
}

/** Short form for tight spots: 12,345 → "12.34K", 3.2e9 → "3.2B". */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v < 10_000) return formatInteger(v)
  if (v < 1e6) return thousands(v, false)
  return scaled(v, 'short')
}

/** Rates and gains, which can be fractional: 0.1, 2.5, 1,250, 4.2 million. */
export function formatRate(value: number): string {
  if (!Number.isFinite(value)) return '∞'
  const v = Math.max(0, value)
  if (v === 0) return '0'
  if (v < 10) return truncate(v, 2)
  if (v < 100) return truncate(v, 1)
  if (v < 1e6) return formatInteger(v)
  return scaled(v, 'long')
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  // A no-break space keeps each number with its unit when the line wraps ("2 h", not "2 / h").
  const u = (n: number, unit: string) => `${n}${NBSP}${unit}`
  const day = fr() ? 'j' : 'd'
  if (d > 0) return h > 0 ? `${u(d, day)} ${u(h, 'h')}` : u(d, day)
  if (h > 0) return m > 0 ? `${u(h, 'h')} ${u(m, 'min')}` : u(h, 'h')
  if (m > 0) return sec > 0 ? `${u(m, 'min')} ${u(sec, 's')}` : u(m, 'min')
  return u(sec, 's')
}

/** "just now", "12 s ago", "4 min ago", "2 h ago" ("à l'instant", "il y a 12 s"…). */
export function formatAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (fr()) {
    if (s < 3) return "à l'instant"
    if (s < 60) return `il y a ${s}${NBSP}s`
    if (s < 3600) return `il y a ${Math.floor(s / 60)}${NBSP}min`
    return `il y a ${Math.floor(s / 3600)}${NBSP}h`
  }
  if (s < 3) return 'just now'
  if (s < 60) return `${s} s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}

/** A date and time in the player's language. */
export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(fr() ? 'fr-FR' : 'en-GB')
}
