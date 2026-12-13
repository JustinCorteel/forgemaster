import { useEffect, useLayoutEffect, useRef } from 'react'
import { getLang } from '../i18n'
import { rollDuration, rollValue } from '../utils/rolling'
import { prefersReducedMotion } from './forgeScene'

interface Props {
  value: number
  format: (value: number) => string
  as?: 'div' | 'span' | 'dd'
  className?: string
  testId?: string
}

interface Roll {
  from: number
  to: number
  start: number
  duration: number
}

/**
 * A number that counts to its new value instead of jumping (a jackpot, a delivery, a purchase).
 * The text is written straight into the element on each frame, so React doesn't re-render 60 times
 * a second. `data-value` always holds the real value; `data-rolling` is set while it counts.
 */
export function RollingNumber({ value, format, as: Tag = 'span', className, testId }: Props) {
  const ref = useRef<HTMLElement>(null)
  const shown = useRef(value)
  const roll = useRef<Roll | null>(null)
  const frame = useRef<number | null>(null)
  const formatRef = useRef(format)
  const lang = getLang()

  useLayoutEffect(() => {
    formatRef.current = format
    // v0.12: a number that is not moving is rewritten when the language changes (38.8 → 38,8).
    const el = ref.current
    if (el && !roll.current) el.textContent = format(shown.current)
  }, [format, lang])

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const now = performance.now()
    const current = roll.current
    const from = current ? rollValue(current.from, current.to, now - current.start, current.duration) : shown.current
    const remaining = current ? Math.max(0, current.start + current.duration - now) : 0
    const duration = prefersReducedMotion() ? 0 : Math.max(rollDuration(from, value), remaining)

    if (duration <= 0) {
      roll.current = null
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
      shown.current = value
      el.textContent = formatRef.current(value)
      delete el.dataset.rolling
      return
    }

    roll.current = { from, to: value, start: now, duration }
    el.dataset.rolling = value >= from ? 'up' : 'down'
    if (frame.current !== null) return
    const step = (t: number) => {
      const r = roll.current
      if (!r) {
        frame.current = null
        return
      }
      const v = rollValue(r.from, r.to, t - r.start, r.duration)
      shown.current = v
      el.textContent = formatRef.current(v)
      if (t - r.start >= r.duration) {
        roll.current = null
        frame.current = null
        delete el.dataset.rolling
        return
      }
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }, [value])

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
      roll.current = null
    },
    [],
  )

  return (
    <Tag
      ref={ref as never}
      className={className}
      data-testid={testId}
      data-value={format(value)}
    />
  )
}
