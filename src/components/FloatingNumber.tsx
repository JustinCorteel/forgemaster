import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { FLIGHT, placeFloat, readBox, writeBox, type FloatBox } from './floatPlacement'

export interface FloatItem {
  id: number
  x: number
  y: number
  text: string
  variant: 'normal' | 'hot' | 'event' | 'tier' | 'crit' | 'auto' | 'coin' | 'jackpot' | 'starfall' | 'ring' | 'song' | 'finisher'
  /** Size multiplier (hotter strikes give bigger numbers). */
  scale?: number
}

interface Props {
  item: FloatItem
  onDone: (id: number) => void
}

/**
 * "+12" that rises from the strike and fades out. Removes itself when its animation ends.
 * Before it shows, it moves itself back inside the forge if it would cross an edge, and a banner
 * steps aside from the banners already on screen (v0.7.2).
 */
export const FloatingNumber = memo(function FloatingNumber({ item, onDone }: Props) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    const layer = el?.parentElement
    if (!el || !layer) return
    const flight = FLIGHT[item.variant]
    const others: FloatBox[] = []
    if (flight.banner) {
      for (const sibling of layer.children) {
        const box = sibling === el ? null : readBox(sibling)
        if (box) others.push(box)
      }
    }
    const box = placeFloat(
      { x: item.x, y: item.y },
      { w: el.offsetWidth, h: el.offsetHeight },
      flight,
      { w: layer.clientWidth, h: layer.clientHeight },
      others,
    )
    el.style.left = `${box.x}px`
    el.style.top = `${box.y}px`
    if (flight.banner) writeBox(el, box)
  }, [item])

  return (
    <span
      ref={ref}
      className={`floating-number floating-number--${item.variant}`}
      style={{ left: item.x, top: item.y, '--fscale': item.scale ?? 1 } as CSSProperties}
      onAnimationEnd={() => onDone(item.id)}
      aria-hidden="true"
      data-variant={item.variant}
    >
      {item.text}
    </span>
  )
})
