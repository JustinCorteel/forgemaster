import { gainParts, gainText } from '../i18n/gain'
import type { Gain } from '../systems/preview'

// v0.9: what a purchase adds, next to its price (words in i18n/gain.ts).

interface Props {
  gain: Gain | null
  /** Only the first part (production, else strike), for tight rows. */
  short?: boolean
  /** Shows the share of the total too: "(+9%)". */
  ratio?: boolean
  testId?: string
}

export function GainTag({ gain, short = false, ratio = true, testId }: Props) {
  const parts = gainParts(gain, short)
  const shown = short ? parts.slice(0, 1) : parts
  if (shown.length === 0) return null
  return (
    <span className="gain" title={gainText(gain)} data-testid={testId}>
      {shown.map((p) => (
        <span key={p.kind} className={`gain__part gain__part--${p.kind}`}>
          {p.amount}
          {ratio && p.ratio && <span className="gain__ratio"> ({p.ratio})</span>}
        </span>
      ))}
    </span>
  )
}
