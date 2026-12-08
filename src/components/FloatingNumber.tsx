import { memo, type CSSProperties } from 'react'

export interface FloatItem {
  id: number
  x: number
  y: number
  text: string
  variant: 'normal' | 'hot' | 'event' | 'tier' | 'crit' | 'auto' | 'coin' | 'jackpot' | 'starfall' | 'ring' | 'resonance'
  /** Size multiplier (hotter strikes give bigger numbers). */
  scale?: number
}

interface Props {
  item: FloatItem
  onDone: (id: number) => void
}

/** "+12" that rises from the strike and fades out. Removes itself when its animation ends. */
export const FloatingNumber = memo(function FloatingNumber({ item, onDone }: Props) {
  return (
    <span
      className={`floating-number floating-number--${item.variant}`}
      style={{ left: item.x, top: item.y, '--fscale': item.scale ?? 1 } as CSSProperties}
      onAnimationEnd={() => onDone(item.id)}
      aria-hidden="true"
    >
      {item.text}
    </span>
  )
})
