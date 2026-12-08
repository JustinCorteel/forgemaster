// Small one-shot feedback animations ("juice") played on existing elements with the
// Web Animations API. They never change layout, run on the compositor, and are skipped
// (or reduced to a flash) when the player asks for less motion.
import { prefersReducedMotion } from './forgeScene'

type Target = Element | null | undefined

/** Last animation of each kind per element, so the same effect restarts instead of stacking. */
const running = new WeakMap<Element, Map<string, Animation>>()

function play(el: Target, keyframes: Keyframe[], options: KeyframeAnimationOptions, id: string): void {
  if (!el || typeof (el as HTMLElement).animate !== 'function') return
  let byId = running.get(el)
  if (!byId) {
    byId = new Map()
    running.set(el, byId)
  }
  byId.get(id)?.cancel()
  byId.set(id, (el as HTMLElement).animate(keyframes, options))
}

/** Quick scale bump, for numbers that just changed. */
export function pop(el: Target, strength = 1): void {
  if (prefersReducedMotion()) return
  const s = 1 + 0.14 * strength
  play(el, [{ transform: 'scale(1)' }, { transform: `scale(${s})`, offset: 0.3 }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }, 'pop')
}

/** A number going down (spending): a little dip. */
export function dip(el: Target): void {
  if (prefersReducedMotion()) return
  play(el, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(2px) scale(0.94)', offset: 0.35 }, { transform: 'translateY(0) scale(1)' }], { duration: 200, easing: 'ease-out' }, 'dip')
}

/** Warm glow sweeping over a card that was just bought or improved. */
export function flash(el: Target, color = 'rgba(255, 196, 102, 0.55)'): void {
  play(
    el,
    [
      { boxShadow: `0 0 0 2px ${color}, 0 0 22px ${color}` },
      { boxShadow: '0 0 0 0 rgba(0,0,0,0), 0 0 0 rgba(0,0,0,0)' },
    ],
    { duration: 520, easing: 'ease-out' },
    'flash',
  )
}

/** Bounce for icons and chips: squash, stretch, settle. */
export function bounce(el: Target): void {
  if (prefersReducedMotion()) return
  play(
    el,
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.22, 0.86)', offset: 0.2 },
      { transform: 'scale(0.92, 1.12)', offset: 0.45 },
      { transform: 'scale(1.04, 0.97)', offset: 0.7 },
      { transform: 'scale(1)' },
    ],
    { duration: 420, easing: 'ease-out' },
    'bounce',
  )
}

/** Stamped into place (owned upgrades). */
export function stamp(el: Target): void {
  if (prefersReducedMotion()) return flash(el)
  play(
    el,
    [
      { transform: 'scale(1.12) rotate(-2deg)', opacity: 0.6 },
      { transform: 'scale(0.97) rotate(0.5deg)', opacity: 1, offset: 0.45 },
      { transform: 'scale(1) rotate(0)' },
    ],
    { duration: 360, easing: 'cubic-bezier(.2,.8,.3,1)' },
    'stamp',
  )
}

/** Tiny camera shake for big hits. */
export function shake(el: Target, px = 3): void {
  if (prefersReducedMotion()) return
  play(
    el,
    [
      { transform: 'translate(0,0)' },
      { transform: `translate(${px}px, ${-px * 0.6}px)` },
      { transform: `translate(${-px * 0.8}px, ${px * 0.5}px)` },
      { transform: `translate(${px * 0.4}px, ${px * 0.3}px)` },
      { transform: 'translate(0,0)' },
    ],
    { duration: 160, easing: 'linear' },
    'shake',
  )
}

/** Runs after React has painted the change that the click caused. */
export function afterPaint(fn: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(fn))
}

/** Element by data-testid, for feedback on things rendered elsewhere. */
export function byTestId(id: string): Element | null {
  return typeof document === 'undefined' ? null : document.querySelector(`[data-testid="${id}"]`)
}
