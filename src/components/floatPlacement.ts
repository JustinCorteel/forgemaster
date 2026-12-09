import type { FloatItem } from './FloatingNumber'

/**
 * Where a floating text actually goes (v0.7.2): it stays inside the forge whatever its length and
 * wherever the strike landed, and the big banners (a combo tier, Rings true!, a jackpot…) make room
 * for each other instead of piling up.
 */

/** A placed text: its center and its size at the peak of its animation. */
export interface FloatBox {
  x: number
  y: number
  w: number
  h: number
}

interface Flight {
  /** How far it rises while it can still be read (px). */
  rise: number
  /** Its largest scale during the animation. */
  peak: number
  /** Banners make room for each other; the small numbers of every strike don't. */
  banner: boolean
}

const FLOAT_UP: Flight = { rise: 40, peak: 1.08, banner: false }
const BANNER: Flight = { rise: 34, peak: 1.18, banner: true }

export const FLIGHT: Record<FloatItem['variant'], Flight> = {
  normal: FLOAT_UP,
  hot: FLOAT_UP,
  crit: FLOAT_UP,
  auto: FLOAT_UP,
  coin: { ...FLOAT_UP, banner: true },
  event: { ...FLOAT_UP, banner: true },
  tier: BANNER,
  ring: BANNER,
  song: BANNER,
  finisher: BANNER,
  jackpot: BANNER,
  starfall: BANNER,
}

/** Space kept between a text and the edges of the forge, and between two banners. */
export const EDGE = 6
export const GAP = 4

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

function overlaps(a: FloatBox, b: FloatBox): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w + GAP * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + GAP * 2
}

/**
 * @param want where the text was asked for (center, in forge pixels)
 * @param size its laid-out size, before any animation scale
 * @param area the forge's size
 * @param others the banners still on screen
 */
export function placeFloat(
  want: { x: number; y: number },
  size: { w: number; h: number },
  flight: Flight,
  area: { w: number; h: number },
  others: readonly FloatBox[] = [],
): FloatBox {
  const w = size.w * flight.peak
  const h = size.h * flight.peak
  const minX = w / 2 + EDGE
  const maxX = area.w - w / 2 - EDGE
  // Its whole flight stays on screen: the top of the forge is the edge it would cross.
  const minY = h / 2 + EDGE + flight.rise
  const maxY = area.h - h / 2 - EDGE
  const box: FloatBox = {
    x: minX > maxX ? area.w / 2 : clamp(want.x, minX, maxX),
    y: minY > maxY ? minY : clamp(want.y, minY, maxY),
    w,
    h,
  }
  if (!flight.banner) return box

  // Below the banner in the way, or above it when there is no room left below.
  for (let tries = 0; tries < others.length + 1; tries++) {
    const blocker = others.find((o) => overlaps(box, o))
    if (!blocker) break
    const below = blocker.y + blocker.h / 2 + GAP + h / 2
    const above = blocker.y - blocker.h / 2 - GAP - h / 2
    if (below <= maxY) box.y = below
    else if (above >= minY) box.y = above
    else break
  }
  return box
}

export function readBox(el: Element): FloatBox | null {
  const raw = (el as HTMLElement).dataset.box
  if (!raw) return null
  const [x, y, w, h] = raw.split(',').map(Number)
  return [x, y, w, h].every(Number.isFinite) ? { x, y, w, h } : null
}

export function writeBox(el: HTMLElement, box: FloatBox): void {
  el.dataset.box = [box.x, box.y, box.w, box.h].map((v) => v.toFixed(1)).join(',')
}
