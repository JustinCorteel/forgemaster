import { L } from '.'
import { isGainShown, type Gain } from '../systems/preview'
import { formatDecimal, formatPercent, formatRate } from '../utils/format'

// v0.9: what a purchase adds, in words: "+0.4/s (+9%)", "+1.2 per strike (+25%)".

/** Small amounts keep two significant digits: a first Apprentice is +0.04/s, not +0. */
export function formatGainAmount(value: number): string {
  if (value >= 0.1) return formatRate(value)
  const digits = Math.min(6, Math.max(2, 1 - Math.floor(Math.log10(value))))
  return formatDecimal(value, digits)
}

export function formatGainRatio(ratio: number): string {
  return formatPercent(ratio, ratio < 0.0995 ? 1 : 0)
}

/** A small side effect next to a big gain (the strikes' share of a production upgrade) is left out. */
function isSideEffect(ratio: number | null, other: number | null): boolean {
  return ratio !== null && ratio < 0.02 && (other === null || other > ratio * 5)
}

/**
 * The gain in words, production first; empty when the purchase changes neither.
 * `compact`: "+0.05/strike" instead of "+0.05 per strike", for tight rows.
 */
export function gainParts(gain: Gain | null, compact = false): { kind: 'second' | 'strike'; amount: string; ratio: string | null }[] {
  if (!gain) return []
  const parts: { kind: 'second' | 'strike'; amount: string; ratio: string | null }[] = []
  const second = isGainShown(gain.perSecond, gain.perSecondRatio)
  const strike = isGainShown(gain.perStrike, gain.perStrikeRatio)
  const both = second && strike
  if (second && !(both && isSideEffect(gain.perSecondRatio, gain.perStrikeRatio))) {
    parts.push({
      kind: 'second',
      amount: L(`+${formatGainAmount(gain.perSecond)}/s`, `+${formatGainAmount(gain.perSecond)}/s`),
      ratio: gain.perSecondRatio === null ? null : `+${formatGainRatio(gain.perSecondRatio)}`,
    })
  }
  if (strike && !(both && isSideEffect(gain.perStrikeRatio, gain.perSecondRatio))) {
    const n = formatGainAmount(gain.perStrike)
    parts.push({
      kind: 'strike',
      amount: compact ? L(`+${n}/strike`, `+${n}/coup`) : L(`+${n} per strike`, `+${n} par coup`),
      ratio: gain.perStrikeRatio === null ? null : `+${formatGainRatio(gain.perStrikeRatio)}`,
    })
  }
  return parts
}

export function gainText(gain: Gain | null): string {
  return gainParts(gain)
    .map((p) => (p.ratio ? `${p.amount} (${p.ratio})` : p.amount))
    .join(', ')
}
