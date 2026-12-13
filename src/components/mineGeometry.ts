import type { MineLayerId } from '../data/mine'

// v0.12: where things sit in the mine's drawing (MineScene), in its own units.

export const MINE_W = 480
export const MINE_H = 400
export const SHAFT = { x: 156, w: 36 }
export const SURFACE = 44
export const TUNNEL_END = 452
export const OUT = '#1a110b'

/** Where each layer's gallery floor sits, and the depth → height of the drawing between them. */
export const FLOOR: Record<MineLayerId, number> = { raw_iron: 112, copper: 204, quality_iron: 296 }
const DEPTHS: [number, number][] = [
  [0, SURFACE],
  [10, FLOOR.raw_iron],
  [40, FLOOR.copper],
  [120, FLOOR.quality_iron],
  [200, 388],
]

export function depthToY(depth: number): number {
  for (let i = 1; i < DEPTHS.length; i++) {
    const [d0, y0] = DEPTHS[i - 1]
    const [d1, y1] = DEPTHS[i]
    if (depth <= d1) return y0 + ((Math.max(d0, depth) - d0) / (d1 - d0)) * (y1 - y0)
  }
  return DEPTHS[DEPTHS.length - 1][1]
}
