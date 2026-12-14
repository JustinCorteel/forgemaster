import type { MineLayerId } from '../data/mine'
import { FLOOR, MINE_H, OUT, SHAFT, SURFACE, TUNNEL_END } from './mineGeometry'

// v0.12.1: grandfather's mine, drawn like the forge (backdropArt.ts), in three passes: materials on every
// surface (strata with their stones, bedding and ore veins; the headframe, the winding house and the spoil
// heap above; a timbered shaft; galleries hewn in the rock with their sets, rails, cart and tools), then the
// light (dusk and a moon above, an oil lamp and a candle in each gallery, the dark growing with depth and
// away from the works), then directed grime (water seeping down beside the shaft, rust bleeding under the
// iron, soot over the lamps).
// Each part is an SVG image the browser rasterises once: drawn inline, hundreds of stones would be
// repainted with every swing of a pick. Only what moves or changes stays inline (MineScene.tsx).
// Everything is placed by seeded generators: the same mine every time.

/** Mulberry32: a small seeded generator. */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (x: number) => (Math.round(x * 10) / 10).toString()
const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]
/** An SVG data URL, escaped only where a URL needs it (half the size of encodeURIComponent). */
const image = (viewBox: string, defs: string, body: string) =>
  `data:image/svg+xml,${`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none"><defs>${defs}</defs>${body}</svg>`
    .replace(/\n/g, '')
    .replace(/"/g, "'")
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')}`

/** The rock is generated over this width (every frame shape fits in it), then cut to the frame. */
const X0 = -620
const X1 = 1100
const Y_END = 1000
const STEP = 8

/** The sky goes this high above the ground line: the frame opens above y = 0 (MineScene). */
const SKY_TOP = -120

const WOOD = '#6b4529'
const WOOD_DARK = '#4a2f1b'
const WOOD_LIGHT = '#94653d'
const IRON = '#5c6368'
const IRON_LIGHT = '#a9b2b8'

// ------------------------------------------------------------------ the strata

interface Ore {
  dark: string
  mid: string
  light: string
  glint: string
  veins: number
  nodules: number
  glints: number
}

/** The ore of each layer: its veins in the rock, the load of the carts, the chunks at the face. */
export const ORE: Record<MineLayerId | 'deep', Ore> = {
  raw_iron: { dark: '#4a2416', mid: '#7a3d25', light: '#b06a40', glint: '#eaa070', veins: 4, nodules: 34, glints: 40 },
  copper: { dark: '#1b3f2f', mid: '#33694f', light: '#64a383', glint: '#f2a15e', veins: 4, nodules: 34, glints: 44 },
  quality_iron: { dark: '#232b35', mid: '#46586a', light: '#8399ae', glint: '#e4f0fb', veins: 4, nodules: 30, glints: 50 },
  deep: { dark: '#1c1a20', mid: '#2b2731', light: '#4a4258', glint: '#8a7aa8', veins: 2, nodules: 12, glints: 16 },
}

/** A wavy line across the whole width, around `y0`. */
function wave(y0: number, seed: number, amp = 1): (x: number) => number {
  const r = seeded(seed)
  const p = [r() * 6.28, r() * 6.28, r() * 6.28]
  return (x) => y0 + amp * (2.6 * Math.sin(x / 43 + p[0]) + 1.4 * Math.sin(x / 16 + p[1]) + 0.6 * Math.sin(x / 6.3 + p[2]))
}

const groundWave = wave(SURFACE, 20, 0.8)
/** The ground: flat where the works stand, rolling further out. */
const ground = (x: number) => SURFACE + (groundWave(x) - SURFACE) * Math.min(1, Math.max(0, (Math.abs(x - 190) - 150) / 120))
const b60 = wave(60, 21)
const b152 = wave(152, 22)
const b244 = wave(244, 23)
const b336 = wave(336, 24, 1.3)
const end = () => Y_END

interface Stratum {
  key: MineLayerId | 'soil' | 'deep'
  top: (x: number) => number
  bottom: (x: number) => number
  y0: number
  y1: number
  light: string
  dark: string
  tones: string[]
  pebble: string
  seed: number
  ore?: Ore
}

const STRATA: Stratum[] = [
  {
    key: 'soil',
    top: ground,
    bottom: b60,
    y0: SURFACE,
    y1: 60,
    light: '#45321f',
    dark: '#2f2117',
    tones: ['#4a3624', '#3a2a1c', '#52402c', '#2e2117'],
    pebble: '#5a4634',
    seed: 100,
  },
  {
    key: 'raw_iron',
    top: b60,
    bottom: b152,
    y0: 60,
    y1: 152,
    light: '#4b352a',
    dark: '#2c1e18',
    tones: ['#553c30', '#45302a', '#5c4235', '#3a2822', '#4e3a2f'],
    pebble: '#6a4a3a',
    seed: 200,
    ore: ORE.raw_iron,
  },
  {
    key: 'copper',
    top: b152,
    bottom: b244,
    y0: 152,
    y1: 244,
    light: '#3b372f',
    dark: '#22201b',
    tones: ['#433e35', '#36322b', '#4a453b', '#2e2a24', '#3e3a31'],
    pebble: '#55503f',
    seed: 300,
    ore: ORE.copper,
  },
  {
    key: 'quality_iron',
    top: b244,
    bottom: b336,
    y0: 244,
    y1: 336,
    light: '#31323b',
    dark: '#1b1c21',
    tones: ['#383a44', '#2c2d34', '#40434e', '#26272d', '#34363f'],
    pebble: '#4a4d58',
    seed: 400,
    ore: ORE.quality_iron,
  },
  {
    key: 'deep',
    top: b336,
    bottom: end,
    y0: 336,
    y1: 520,
    light: '#201f23',
    dark: '#0d0c0e',
    tones: ['#252328', '#1c1b1f', '#2a282e', '#18171a'],
    pebble: '#302d34',
    seed: 500,
    ore: ORE.deep,
  },
]

/** A band between two lines, over the whole width or from `xa` to `xb`. */
function band(top: (x: number) => number, bottom: (x: number) => number, xa = X0, xb = X1): string {
  const a = X0 + Math.floor((xa - X0) / STEP) * STEP
  const there: string[] = []
  for (let x = a; x <= xb + STEP; x += STEP) there.push(`${n(x)} ${n(top(x))}`)
  const back: string[] = []
  for (let x = a + Math.ceil((xb - a) / STEP + 1) * STEP; x >= a; x -= STEP) back.push(`${n(x)} ${n(bottom(x))}`)
  return `M${there.join(' L')} L${back.join(' L')} Z`
}

/** The ore layers' shapes, for the shade over the ones not reached yet. */
export const STRATA_PATHS: Record<MineLayerId, string> = {
  raw_iron: band(b60, b152),
  copper: band(b152, b244),
  quality_iron: band(b244, b336),
}

/** A rounded stone: an irregular polygon, flattened. */
function stone(r: () => number, x: number, y: number, rad: number, flat: number, sides = 7): string {
  const rot = (r() - 0.5) * 0.6
  const pts: string[] = []
  for (let j = 0; j < sides; j++) {
    const a = (j / sides) * Math.PI * 2 + (r() - 0.5) * 0.5 + rot
    const rr = rad * (0.72 + r() * 0.4)
    pts.push(`${n(x + Math.cos(a) * rr)} ${n(y + Math.sin(a) * rr * flat)}`)
  }
  return `M${pts.join(' L')} Z`
}

/** A four-pointed glint. */
function glint(x: number, y: number, s: number): string {
  const k = s * 0.26
  return `M${n(x)} ${n(y - s)}L${n(x + k)} ${n(y - k)}L${n(x + s)} ${n(y)}L${n(x + k)} ${n(y + k)}L${n(x)} ${n(y + s)}L${n(x - k)} ${n(y + k)}L${n(x - s)} ${n(y)}L${n(x - k)} ${n(y - k)}Z`
}

type Inside = (x: number, y: number) => boolean

function strata(inside: Inside, xa: number, xb: number): string {
  const out: string[] = []
  STRATA.forEach((s, i) => {
    out.push(`<path d="${band(s.top, s.bottom, xa, xb)}" fill="url(#st${i})"/>`)
  })
  // Bedding: the rock's layers, broken lines that follow each band
  const bed: string[] = []
  const bedLight: string[] = []
  STRATA.forEach((s) => {
    const r = seeded(s.seed + 1)
    for (const f of [0.22, 0.45, 0.68, 0.86]) {
      const phase = r() * 6.28
      const pts: string[] = []
      for (let x = X0 + Math.floor((xa - X0) / STEP) * STEP; x <= xb + STEP; x += STEP) {
        const y0 = s.top(x)
        const y1 = s.key === 'deep' ? y0 + (s.y1 - s.y0) : s.bottom(x)
        pts.push(`${n(x)} ${n(y0 + (y1 - y0) * f + 1.4 * Math.sin(x / 27 + phase))}`)
      }
      const dash = `${n(20 + r() * 50)} ${n(6 + r() * 14)} ${n(10 + r() * 30)} ${n(4 + r() * 10)}`
      bed.push(`<path d="M${pts.join(' L')}" stroke-dasharray="${dash}"/>`)
      bedLight.push(`<path d="M${pts.join(' L')}" stroke-dasharray="${dash}" transform="translate(0 1.2)"/>`)
    }
  })
  out.push(`<g fill="none" stroke="#000" stroke-opacity=".24" stroke-width="1">${bed.join('')}</g>`)
  out.push(`<g fill="none" stroke="#fff3de" stroke-opacity=".04" stroke-width="1">${bedLight.join('')}</g>`)
  // Stones and pebbles
  const tops: string[] = []
  const bottoms: string[] = []
  const cracks: string[] = []
  STRATA.forEach((s) => {
    const r = seeded(s.seed + 2)
    const thick = s.y1 - s.y0
    const count = Math.round(((X1 - X0) * thick) / (s.key === 'soil' ? 500 : 760))
    const pebbles: string[] = []
    const pits: string[] = []
    for (let k = 0; k < count; k++) {
      const x = X0 + r() * (X1 - X0)
      const y = s.y0 + 5 + r() * (thick - 10)
      const big = r() < 0.14
      const rad = s.key === 'soil' ? 1.2 + r() * 2.4 : big ? 6 + r() * 5 : 1.8 + r() * 4
      const flat = 0.5 + r() * 0.3
      const d = stone(r, x, y, rad, flat)
      const fill = pick(r, s.tones)
      const crack = big && r() < 0.4
      const px = X0 + r() * (X1 - X0)
      const py = s.y0 + 4 + r() * (thick - 8)
      const pit = r() < 0.2
      if (inside(px, py)) (pit ? pits : pebbles).push(`M${n(px)} ${n(py)}h.01`)
      if (!inside(x, y)) continue
      out.push(`<path d="${d}" fill="${fill}"/>`)
      tops.push(`M${n(x - rad * 0.6)} ${n(y - rad * flat * 0.45)}Q${n(x)} ${n(y - rad * flat * 1.05)} ${n(x + rad * 0.5)} ${n(y - rad * flat * 0.55)}`)
      bottoms.push(`M${n(x - rad * 0.55)} ${n(y + rad * flat * 0.5)}Q${n(x)} ${n(y + rad * flat)} ${n(x + rad * 0.6)} ${n(y + rad * flat * 0.45)}`)
      if (crack) cracks.push(`M${n(x - rad * 0.2)} ${n(y - rad * flat * 0.6)}l${n(rad * 0.15)} ${n(rad * flat * 0.5)}l${n(-rad * 0.1)} ${n(rad * flat * 0.6)}`)
    }
    out.push(`<path d="${pebbles.join('')}" stroke="${s.pebble}" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>`)
    out.push(`<path d="${pits.join('')}" stroke="#0a0807" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>`)
  })
  out.push(`<path d="${tops.join('')}" fill="none" stroke="#fff2dc" stroke-opacity=".09" stroke-width="1.1"/>`)
  out.push(`<path d="${bottoms.join('')}" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="1.3"/>`)
  out.push(`<path d="${cracks.join('')}" fill="none" stroke="#0b0807" stroke-width=".8"/>`)
  // Faults: dark zigzags through the rock
  const faults: string[] = []
  STRATA.slice(1).forEach((s) => {
    const r = seeded(s.seed + 3)
    for (let k = 0; k < 12; k++) {
      let x = X0 + r() * (X1 - X0)
      let y = s.y0 + 6 + r() * (s.y1 - s.y0 - 26)
      const keep = inside(x, y)
      let d = `M${n(x)} ${n(y)}`
      const steps = 3 + Math.floor(r() * 3)
      for (let j = 0; j < steps; j++) {
        x += (r() - 0.5) * 12
        y += 3 + r() * 5
        d += `L${n(x)} ${n(y)}`
      }
      if (keep) faults.push(d)
    }
  })
  out.push(`<path d="${faults.join('')}" fill="none" stroke="#0b0807" stroke-opacity=".8" stroke-width=".9" stroke-linejoin="round"/>`)
  out.push(`<path d="${faults.join('')}" fill="none" stroke="#fff3de" stroke-opacity=".05" stroke-width="1" transform="translate(.9 .3)"/>`)
  return out.join('')
}

/**
 * Ore in the rock: lenses that swell and taper along a few broken runs (not cables across the screen),
 * thin stringers between them, nodules, and a few glints.
 */
function ores(inside: Inside): string {
  const out: string[] = []
  STRATA.forEach((s) => {
    const ore = s.ore
    if (!ore) return
    const r = seeded(s.seed + 4)
    const thick = s.y1 - s.y0
    const lenses: string[] = []
    const shine: string[] = []
    const stringers: string[] = []
    const glints: string[] = []
    const rust: string[] = []
    for (let v = 0; v < ore.veins; v++) {
      let x = X0 - r() * 120
      let y = s.y0 + 14 + r() * (thick - 28)
      while (x < X1) {
        // A lens: a run of 40 to 150 units, thickest in its middle
        const len = 22 + r() * 80
        const w = 2.6 + r() * 4.4
        const slope = (r() - 0.5) * 0.6
        const steps = Math.max(4, Math.round(len / 7))
        const top: string[] = []
        const low: string[] = []
        const mid: [number, number][] = []
        let py = y
        for (let j = 0; j <= steps; j++) {
          const u = j / steps
          const px = x + u * len
          py = Math.min(s.y1 - 9, Math.max(s.y0 + 9, py + slope * (len / steps) + (r() - 0.5) * 2.4))
          const t = (w * Math.pow(Math.sin(Math.PI * u), 0.8)) / 2 + (j > 0 && j < steps ? r() * 0.6 : 0)
          top.push(`${n(px)} ${n(py - t)}`)
          low.unshift(`${n(px)} ${n(py + t)}`)
          mid.push([px, py - t * 0.55])
        }
        const keep = inside(x + len / 2, py)
        if (keep) {
          lenses.push(`M${top.join(' L')} L${low.join(' L')} Z`)
          shine.push(`M${mid
            .slice(1, -1)
            .map(([a, b]) => `${n(a)} ${n(b)}`)
            .join(' L')}`)
          if (r() < 0.7) glints.push(glint(x + len * (0.3 + r() * 0.4), py + (r() - 0.5) * w * 0.4, 1.1 + r() * 1))
          if (s.key === 'raw_iron' && r() < 0.5) rust.push(`<ellipse cx="${n(x + len / 2)}" cy="${n(py + 7)}" rx="${n(len * 0.35)}" ry="${n(5 + r() * 5)}"/>`)
        }
        // A thin stringer to the next lens, sometimes
        const gap = 30 + r() * 130
        const nextY = Math.min(s.y1 - 10, Math.max(s.y0 + 10, py + (r() - 0.5) * 16))
        if (r() < 0.55 && inside(x + len + gap / 2, py))
          stringers.push(`M${n(x + len)} ${n(py)} Q${n(x + len + gap / 2)} ${n((py + nextY) / 2 + (r() - 0.5) * 6)} ${n(x + len + gap)} ${n(nextY)}`)
        x += len + gap
        y = nextY
      }
    }
    // Nodules, and a few loose glints in the rock
    const nodules: string[] = []
    const lit: string[] = []
    for (let k = 0; k < Math.round((ore.nodules * (X1 - X0)) / 1100); k++) {
      const x = X0 + r() * (X1 - X0)
      const y = s.y0 + 6 + r() * (thick - 12)
      const rad = 1.4 + r() * 2.4
      const d = stone(r, x, y, rad, 0.8, 6)
      if (!inside(x, y)) continue
      nodules.push(d)
      lit.push(`M${n(x - rad * 0.5)} ${n(y - rad * 0.35)}L${n(x + rad * 0.2)} ${n(y - rad * 0.55)}`)
    }
    for (let k = 0; k < Math.round((ore.glints * (X1 - X0)) / 2400); k++) {
      const x = X0 + r() * (X1 - X0)
      const y = s.y0 + 4 + r() * (thick - 8)
      if (inside(x, y)) glints.push(glint(x, y, 0.7 + r() * 0.9))
    }
    out.push(`<g fill="url(#rust)">${rust.join('')}</g>`)
    out.push(`<path d="${stringers.join('')}" fill="none" stroke="${ore.mid}" stroke-opacity=".55" stroke-width="1"/>`)
    out.push(`<path d="${lenses.join('')}" fill="${ore.mid}" stroke="${ore.dark}" stroke-opacity=".8" stroke-width=".9"/>`)
    out.push(`<path d="${shine.join('')}" fill="none" stroke="${ore.light}" stroke-opacity=".38" stroke-width=".8"/>`)
    out.push(`<path d="${nodules.join('')}" fill="${ore.mid}" stroke="${ore.dark}" stroke-width=".8"/>`)
    out.push(`<path d="${lit.join('')}" fill="none" stroke="${ore.light}" stroke-opacity=".55" stroke-width=".8"/>`)
    out.push(`<path d="${glints.join('')}" fill="${ore.glint}" fill-opacity=".75"/>`)
  })
  return `<g stroke-linejoin="round" stroke-linecap="round">${out.join('')}</g>`
}

// ------------------------------------------------------------------ above ground

function sky(x: number, w: number): string {
  const r = seeded(600)
  const stars: string[] = []
  const bright: string[] = []
  for (let k = 0; k < 300; k++) {
    const sx = X0 + r() * (X1 - X0)
    const sy = -60 + r() * 86
    const b = r() < 0.25
    if (sx < x - 4 || sx > x + w + 4 || Math.hypot(sx - 412, sy - 12) < 10) continue
    ;(b ? bright : stars).push(`M${n(sx)} ${n(sy)}h.01`)
  }
  const far: string[] = []
  const near: string[] = []
  for (let px = X0; px <= X1; px += STEP) {
    far.push(`${n(px)} ${n(31 + 3.2 * Math.sin(px / 71 + 1) + 2.2 * Math.sin(px / 29 + 3))}`)
    near.push(`${n(px)} ${n(37.5 + 2.2 * Math.sin(px / 53 + 2) + 1.2 * Math.sin(px / 17))}`)
  }
  // Pines on the near hills, away from the works
  const pines: string[] = []
  for (let k = 0; k < 70; k++) {
    const px = X0 + r() * (X1 - X0)
    const h = 5 + r() * 7
    if (px > 30 && px < 330) continue
    const base = 37.5 + 2.2 * Math.sin(px / 53 + 2) + 1.2 * Math.sin(px / 17) + 1
    const hw = h * 0.28
    pines.push(
      `M${n(px - hw)} ${n(base)}L${n(px)} ${n(base - h * 0.62)}L${n(px + hw)} ${n(base)}Z M${n(px - hw * 0.8)} ${n(base - h * 0.4)}L${n(px)} ${n(base - h)}L${n(px + hw * 0.8)} ${n(base - h * 0.4)}Z`,
    )
  }
  return `<rect x="${X0}" y="${SKY_TOP}" width="${X1 - X0}" height="${SURFACE + 4 - SKY_TOP}" fill="url(#sky)"/>
<circle cx="412" cy="12" r="36" fill="url(#moon)"/>
<path d="${stars.join('')}" stroke="#f2ead8" stroke-opacity=".38" stroke-width=".9" stroke-linecap="round"/>
<path d="${bright.join('')}" stroke="#f2ead8" stroke-opacity=".8" stroke-width="1.3" stroke-linecap="round"/>
<circle cx="412" cy="12" r="4.4" fill="#efe6cc"/>
<circle cx="410.6" cy="10.8" r="1.1" fill="#d6cdb2"/><circle cx="413.8" cy="13.6" r=".8" fill="#d6cdb2"/>
<path d="M${far.join(' L')} L${X1} ${SURFACE + 2} L${X0} ${SURFACE + 2} Z" fill="#1a1922"/>
<path d="M${near.join(' L')} L${X1} ${SURFACE + 2} L${X0} ${SURFACE + 2} Z" fill="#1f1b21"/>
<path d="${pines.join('')}" fill="#15141a"/>`
}

/** Grass where nobody walks, roots in the soil, trodden earth around the works. */
function turf(x: number, w: number): string {
  const r = seeded(700)
  const top: string[] = []
  for (let px = X0; px <= X1; px += 4) top.push(`${n(px)} ${n(ground(px) - 1.6)}`)
  const blades: string[] = []
  for (let px = X0; px <= X1; px += 2 + r() * 3) {
    const h = 1.4 + r() * 2.6
    const lean = (r() - 0.5) * 2
    if (px > 62 && px < 312) continue
    if (px < x - 6 || px > x + w + 6) continue
    blades.push(`M${n(px)} ${n(ground(px))}l${n(lean)} ${n(-h)}`)
  }
  const roots: string[] = []
  for (let k = 0; k < 90; k++) {
    let px = X0 + r() * (X1 - X0)
    let py = ground(px) + 2
    const keep = px > x - 10 && px < x + w + 10 && (px < 66 || px > 308)
    let d = `M${n(px)} ${n(py)}`
    for (let j = 0; j < 4; j++) {
      px += (r() - 0.5) * 6
      py += 2 + r() * 2.6
      d += `L${n(px)} ${n(py)}`
    }
    if (keep) roots.push(d)
  }
  const trodden: string[] = []
  for (let px = 60; px <= 314; px += 4) trodden.push(`${n(px)} ${n(SURFACE - 0.4 + (r() - 0.5) * 0.8)}`)
  return `<path d="M${top.join(' L')} L${X1} ${SURFACE + 3} L${X0} ${SURFACE + 3} Z" fill="#2f4526"/>
<path d="M60 ${SURFACE + 3} L${trodden.join(' L')} L314 ${SURFACE + 3} Z" fill="#3c2b1e"/>
<path d="${blades.join('')}" stroke="#4f6e34" stroke-width=".9" stroke-linecap="round"/>
<path d="M${top.join(' L')}" fill="none" stroke="#a9c6ec" stroke-opacity=".14" stroke-width=".8"/>
<path d="${roots.join('')}" fill="none" stroke="#22170f" stroke-width=".9" stroke-linecap="round"/>`
}

/** A timber: an outline, the wood, a lit edge. */
function beam(x1: number, y1: number, x2: number, y2: number, w: number, color = WOOD): string {
  const len = Math.hypot(x2 - x1, y2 - y1)
  const nx = ((y2 - y1) / len) * w * 0.28
  const ny = (-(x2 - x1) / len) * w * 0.28
  const flip = ny > 0 ? -1 : 1
  return `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${OUT}" stroke-width="${n(w + 2)}"/>
<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${color}" stroke-width="${n(w)}"/>
<path d="M${n(x1 + nx * flip)} ${n(y1 + ny * flip)}L${n(x2 + nx * flip)} ${n(y2 + ny * flip)}" stroke="${WOOD_LIGHT}" stroke-opacity=".55" stroke-width=".9"/>`
}

/** The headframe over the shaft, the winding house and its lantern, the spoil heap, a cart on the rails. */
function works(): string {
  const r = seeded(800)
  const out: string[] = []
  // Spoil heap, to the right
  out.push(`<path d="M210 ${SURFACE} Q226 30 246 30 Q268 30 292 ${SURFACE} Z" fill="#3a332e" stroke="${OUT}" stroke-width="1.2"/>`)
  const heap: string[] = []
  for (let k = 0; k < 26; k++) {
    const x = 216 + r() * 70
    const ymax = SURFACE - 1.5
    const ytop = 31 + Math.pow((x - 247) / 40, 2) * 12
    const y = ytop + 2 + r() * (ymax - ytop - 2)
    const fill = r() < 0.15 ? ORE.raw_iron.mid : pick(r, ['#4b433c', '#2f2a26', '#56504a', '#403933'])
    heap.push(`<path d="${stone(r, x, y, 1.2 + r() * 1.8, 0.7, 6)}" fill="${fill}"/>`)
  }
  out.push(heap.join(''))
  out.push(`<path d="M228 34 Q246 28.6 262 33" fill="none" stroke="#fff3de" stroke-opacity=".08" stroke-width="1.2"/>`)
  // Rails on the ground, out to the heap, and a cart of spoil
  const sleepers: string[] = []
  for (let x = 200; x < 372; x += 6.5) sleepers.push(`M${n(x)} ${SURFACE - 0.6}h3.6`)
  out.push(`<path d="${sleepers.join('')}" stroke="#2a1d14" stroke-width="1.6"/>`)
  out.push(`<path d="M198 ${SURFACE - 1.8} H374" stroke="${IRON}" stroke-width="1.2"/><path d="M198 ${SURFACE - 2.3} H374" stroke="${IRON_LIGHT}" stroke-opacity=".35" stroke-width=".5"/>`)
  out.push(
    `<g stroke="${OUT}" stroke-width="1"><path d="M322 ${SURFACE - 13} H340 L338 ${SURFACE - 5} H324 Z" fill="${WOOD}"/>`,
    `<path d="M323 ${SURFACE - 13} L326 ${SURFACE - 16} L330 ${SURFACE - 14.5} L334 ${SURFACE - 17} L339 ${SURFACE - 13} Z" fill="#4b433c"/>`,
    `<circle cx="326.5" cy="${SURFACE - 4}" r="2.2" fill="#3d4246"/><circle cx="335.5" cy="${SURFACE - 4}" r="2.2" fill="#3d4246"/></g>`,
    `<path d="M322.5 ${SURFACE - 10.5} H339.5" stroke="${IRON}" stroke-width=".9"/>`,
  )
  // The stone collar of the shaft
  for (const [x0, x1] of [
    [140, 156],
    [192, 208],
  ]) {
    out.push(`<rect x="${x0}" y="${SURFACE - 5}" width="${x1 - x0}" height="6" rx="1.4" fill="#4d443c" stroke="${OUT}" stroke-width="1"/>`)
    out.push(`<path d="M${x0 + (x0 < 170 ? 6 : 8)} ${SURFACE - 5} V${SURFACE + 1}" stroke="${OUT}" stroke-width=".8"/>`)
    out.push(`<path d="M${x0 + 1.5} ${SURFACE - 4} H${x1 - 1.5}" stroke="#fff3de" stroke-opacity=".12" stroke-width=".9"/>`)
  }
  // The winding house: a stone footing, plank walls, a shingled roof, a lit window, smoke from its chimney
  out.push(
    `<path d="M114.5 12 C118 6 112 2 118 -4" fill="none" stroke="#9a9aa6" stroke-opacity=".16" stroke-width="2.6" stroke-linecap="round"/>`,
    `<rect x="111.5" y="11" width="6" height="10" fill="#4a4139" stroke="${OUT}" stroke-width="1"/>`,
    `<rect x="110.5" y="9.6" width="8" height="2" fill="#57493f" stroke="${OUT}" stroke-width=".8"/>`,
    `<rect x="80" y="24" width="42" height="15" fill="url(#plank)" stroke="${OUT}" stroke-width="1.2"/>`,
  )
  const planks: string[] = []
  for (let x = 84.5; x < 122; x += 4.5) planks.push(`M${n(x)} 24.6V38.4`)
  out.push(`<path d="${planks.join('')}" stroke="#2e1d11" stroke-width=".8"/>`)
  const footing: string[] = []
  let fx = 78
  while (fx < 124) {
    const w = Math.min(6 + r() * 6, 124 - fx)
    footing.push(`<rect x="${n(fx + 0.4)}" y="38.6" width="${n(w - 0.8)}" height="5.4" rx="1" fill="${pick(r, ['#4a4139', '#433a33', '#514740'])}"/>`)
    fx += w
  }
  out.push(footing.join(''), `<rect x="78" y="38.4" width="46" height="5.8" fill="none" stroke="${OUT}" stroke-width="1"/>`)
  out.push(
    `<path d="M74 25 L101 10.6 L128 25 Z" fill="#3d2a1e" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>`,
    `<path d="M79 22.4 L101 14.6 L123 22.4 M85 19.2 L101 13.4 L117 19.2" fill="none" stroke="#2a1b12" stroke-width=".9"/>`,
    `<path d="M101.4 11.2 L127 24.6" stroke="#a9c6ec" stroke-opacity=".18" stroke-width=".9"/>`,
    `<rect x="84" y="28" width="8" height="11" fill="#20140c" stroke="${OUT}" stroke-width="1"/>`,
    `<rect x="99.5" y="27" width="11" height="7" fill="#ffb85a" stroke="${OUT}" stroke-width="1"/>`,
    `<path d="M105 27.4 V33.6 M99.9 30.5 H110.1" stroke="#3a2414" stroke-width="1"/>`,
    `<circle cx="121.8" cy="29.2" r="1.2" fill="#0d0907"/>`,
  )
  // A lantern on a post by the door
  out.push(beam(68, SURFACE, 68, 27, 1.8), `<rect x="66.2" y="27.6" width="3.6" height="4.6" rx=".6" fill="#ffc45e" stroke="${OUT}" stroke-width=".9"/>`)
  out.push(`<path d="M65.4 27.6 H70.6" stroke="${OUT}" stroke-width="1.4"/>`)
  // The headframe: a back stay to the winding house, two legs, braces, the head beam and the wheel's bearings
  out.push(`<g stroke-linecap="square">`)
  out.push(beam(166, 19, 120, SURFACE - 1, 3))
  out.push(beam(144, 42, 193, 30, 2.2), beam(204, 42, 155, 30, 2.2))
  out.push(beam(142, SURFACE - 1, 166, 17, 3.6), beam(206, SURFACE - 1, 182, 17, 3.6))
  out.push(beam(154, 30, 194, 30, 2.8), beam(158, 17, 190, 17, 4))
  out.push(beam(169.5, 16, 174, 10.5, 2, WOOD_DARK), beam(178.5, 16, 174, 10.5, 2, WOOD_DARK))
  out.push(`</g>`)
  const bolts = [
    [155, 30],
    [193, 30],
    [174, 36],
    [161.5, 17],
    [186.5, 17],
    [166, 19.5],
  ]
  out.push(`<g fill="#8d8a86" stroke="${OUT}" stroke-width=".5">${bolts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</g>`)
  // The rope from the winding drum up over the wheel
  out.push(`<path d="M122 29.2 L168.8 4.4" stroke="#2a241f" stroke-width="1.2"/>`)
  return out.join('')
}

// ------------------------------------------------------------------ grime and light over the rock

function grime(inside: Inside): string {
  const r = seeded(900)
  const out: string[] = []
  // Water seeping down beside the shaft, and from the bedding further out
  const seeps: [number, number, number][] = [
    [151, SURFACE + 8, 120],
    [149, 160, 80],
    [197, 70, 140],
    [199, 230, 70],
  ]
  for (let k = 0; k < 26; k++) {
    const x = X0 + r() * (X1 - X0)
    const s = pick(r, STRATA.slice(1, 4))
    seeps.push([x, s.bottom(x) - 2, 16 + r() * 30])
  }
  for (const [x, y, h] of seeps) {
    if (!inside(x, y + h / 2)) continue
    out.push(`<ellipse cx="${n(x)}" cy="${n(y + h / 2)}" rx="${n(2.4 + (h % 3))}" ry="${n(h / 2)}" fill="url(#wet)"/>`)
    out.push(`<path d="M${n(x - 0.4)} ${n(y + 2)} V${n(y + h * 0.8)}" stroke="#9fc0e6" stroke-opacity=".09" stroke-width=".8"/>`)
  }
  return out.join('')
}

function rockDefs(): string {
  const strata = STRATA.map(
    (s, i) => `<linearGradient id="st${i}" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${s.light}"/><stop offset="1" stop-color="${s.dark}"/></linearGradient>`,
  ).join('')
  return `${strata}
<linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="0" y2="${SURFACE + 4}">
<stop offset="0" stop-color="#0e0f18"/><stop offset=".55" stop-color="#1c1a26"/><stop offset="1" stop-color="#3a2b2a"/></linearGradient>
<radialGradient id="moon"><stop offset="0" stop-color="#cfd8f0" stop-opacity=".22"/><stop offset="1" stop-color="#cfd8f0" stop-opacity="0"/></radialGradient>
<linearGradient id="plank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e4a2c"/><stop offset="1" stop-color="#4a2f1b"/></linearGradient>
<radialGradient id="rust"><stop offset="0" stop-color="#8a4418" stop-opacity=".34"/><stop offset="1" stop-color="#8a4418" stop-opacity="0"/></radialGradient>
<radialGradient id="wet" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="depth" gradientUnits="userSpaceOnUse" x1="0" y1="${SURFACE + 4}" x2="0" y2="${Y_END}">
<stop offset="0" stop-color="#050304" stop-opacity="0"/><stop offset=".17" stop-color="#050304" stop-opacity=".16"/>
<stop offset=".38" stop-color="#050304" stop-opacity=".42"/><stop offset="1" stop-color="#050304" stop-opacity=".86"/></linearGradient>
<linearGradient id="farL" gradientUnits="userSpaceOnUse" x1="${X0 + 200}" y1="0" x2="70" y2="0">
<stop offset="0" stop-color="#050304" stop-opacity=".7"/><stop offset="1" stop-color="#050304" stop-opacity="0"/></linearGradient>
<linearGradient id="farR" gradientUnits="userSpaceOnUse" x1="470" y1="0" x2="${X1 - 200}" y2="0">
<stop offset="0" stop-color="#050304" stop-opacity="0"/><stop offset="1" stop-color="#050304" stop-opacity=".7"/></linearGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#ffaa50" stop-opacity=".34"/><stop offset="1" stop-color="#ffaa50" stop-opacity="0"/></radialGradient>`
}

function rockLight(): string {
  return `<rect x="${X0}" y="${SURFACE + 4}" width="${X1 - X0}" height="${Y_END - SURFACE - 4}" fill="url(#depth)"/>
<rect x="${X0}" y="${SKY_TOP}" width="${X1 - X0}" height="${Y_END - SKY_TOP}" fill="url(#farL)"/>
<rect x="${X0}" y="${SKY_TOP}" width="${X1 - X0}" height="${Y_END - SKY_TOP}" fill="url(#farR)"/>
<ellipse cx="105" cy="${SURFACE + 0.5}" rx="26" ry="5" fill="url(#warm)"/>
<circle cx="105" cy="30" r="16" fill="url(#warm)"/>
<circle cx="68" cy="30" r="15" fill="url(#warm)"/>`
}

const rocks = new Map<string, string>()

/** The rock, the sky and the works above, for a frame of the mine (MineScene's viewBox). */
export function rockImage(x: number, y: number, w: number, h: number): string {
  const key = `${Math.round(x)}:${Math.round(y)}:${Math.round(w)}:${Math.round(h)}`
  const cached = rocks.get(key)
  if (cached) return cached
  const inside: Inside = (px, py) => px > x - 16 && px < x + w + 16 && py > y - 16 && py < y + h + 16
  const body = [sky(x, w), strata(inside, x - 16, x + w + 16), ores(inside), turf(x, w), works(), grime(inside), rockLight()].join('')
  const url = image(`${x} ${y} ${w} ${h}`, rockDefs(), body)
  rocks.set(key, url)
  return url
}

// ------------------------------------------------------------------ the shaft

export const SHAFT_BOX = { x: SHAFT.x, y: SURFACE, w: SHAFT.w, h: MINE_H - SURFACE }

function shaft(): string {
  const r = seeded(1000)
  const { x, w } = SHAFT
  const x1 = x + w
  const out: string[] = [`<rect x="${x}" y="${SURFACE}" width="${w}" height="${MINE_H - SURFACE}" fill="#0d0a08"/>`]
  // The rock at the back of the shaft
  for (let k = 0; k < 60; k++) {
    const sx = x + 3 + r() * (w - 6)
    const sy = SURFACE + 4 + r() * (MINE_H - SURFACE - 8)
    out.push(`<path d="${stone(r, sx, sy, 1.6 + r() * 3, 0.6)}" fill="${pick(r, ['#16110d', '#130f0c', '#1a1410'])}"/>`)
  }
  // Water down the back wall
  for (const [sx, sy, h] of [
    [166, 60, 90],
    [181, 140, 120],
    [171, 250, 80],
  ]) {
    out.push(`<ellipse cx="${sx}" cy="${sy + h / 2}" rx="2.6" ry="${h / 2}" fill="url(#wet)"/>`)
    out.push(`<path d="M${sx} ${sy + 4} V${sy + h - 6}" stroke="#9fc0e6" stroke-opacity=".1" stroke-width=".7"/>`)
  }
  // The cage's guides
  out.push(`<path d="M161.5 ${SURFACE} V${MINE_H} M186.5 ${SURFACE} V${MINE_H}" stroke="#2f3438" stroke-width="1.2"/>`)
  out.push(`<path d="M161 ${SURFACE} V${MINE_H} M186 ${SURFACE} V${MINE_H}" stroke="${IRON_LIGHT}" stroke-opacity=".18" stroke-width=".5"/>`)
  // Cribbing: a timber set every 22 units, nailed into the lining
  for (let y = SURFACE + 16; y < MINE_H; y += 22) {
    out.push(`<rect x="${x}" y="${y - 2}" width="${w}" height="4" fill="#4a301c"/>`)
    out.push(`<path d="M${x} ${y - 1.4} H${x1}" stroke="${WOOD_LIGHT}" stroke-opacity=".5" stroke-width=".8"/>`)
    out.push(`<rect x="${x}" y="${y + 2}" width="${w}" height="3" fill="#000" fill-opacity=".38"/>`)
    out.push(`<path d="M${x} ${y + 2} H${x1}" stroke="${OUT}" stroke-width=".8"/>`)
  }
  // The lining on both sides
  for (const lx of [x, x1 - 3.6]) {
    out.push(`<rect x="${lx}" y="${SURFACE}" width="3.6" height="${MINE_H - SURFACE}" fill="#55371f"/>`)
    out.push(`<path d="M${lx + 1.8} ${SURFACE} V${MINE_H}" stroke="#3a2414" stroke-width=".7"/>`)
  }
  const nails: string[] = []
  for (let y = SURFACE + 16; y < MINE_H; y += 22) nails.push(`M${x + 1.8} ${y}h.01M${x1 - 1.8} ${y}h.01`)
  out.push(`<path d="${nails.join('')}" stroke="#8d8a86" stroke-width="1.2" stroke-linecap="round"/>`)
  out.push(`<path d="M${x + 0.6} ${SURFACE} V${MINE_H} M${x1 - 0.6} ${SURFACE} V${MINE_H}" stroke="${OUT}" stroke-width="1.4"/>`)
  // Light: dark at the corners and further down
  out.push(`<rect x="${x}" y="${SURFACE}" width="${w}" height="${MINE_H - SURFACE}" fill="url(#corners)"/>`)
  out.push(`<rect x="${x}" y="${SURFACE}" width="${w}" height="${MINE_H - SURFACE}" fill="url(#down)"/>`)
  return out.join('')
}

export const SHAFT_IMAGE = image(
  `${SHAFT_BOX.x} ${SHAFT_BOX.y} ${SHAFT_BOX.w} ${SHAFT_BOX.h}`,
  `<radialGradient id="wet" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="corners" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".2" stop-color="#000" stop-opacity="0"/>
<stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
<linearGradient id="down" gradientUnits="userSpaceOnUse" x1="0" y1="${SURFACE}" x2="0" y2="${MINE_H}">
<stop offset="0" stop-color="#050304" stop-opacity="0"/><stop offset="1" stop-color="#050304" stop-opacity=".55"/></linearGradient>`,
  shaft(),
)

// ------------------------------------------------------------------ the galleries

/** Where a gallery's image sits: from inside the shaft (its opening, the light spilling out) to past the face. */
export function galleryBox(layer: MineLayerId): { x: number; y: number; w: number; h: number } {
  const floor = FLOOR[layer]
  return { x: SHAFT.x + 20, y: floor - 48, w: TUNNEL_END + 12 - (SHAFT.x + 20), h: 58 }
}

/** The timber sets along a gallery (MineScene keeps its miners clear of the lamp). */
export const SETS = [226, 288, 350, 412]
/** The oil lamp hangs from the second set; a candle burns at the foot of the face (MineScene draws its flame). */
export const LAMP_X = 301
export const CANDLE_X = 449.5

function gallery(layer: MineLayerId, seed: number): string {
  const r = seeded(seed)
  const ore = ORE[layer]
  const f = FLOOR[layer]
  const c = f - 34
  const x0 = SHAFT.x + SHAFT.w - 4
  const tones = STRATA.find((s) => s.key === layer)!.tones
  // The cavity: a hewn ceiling, a ragged face at the end, a flat floor
  const ceil: string[] = [`${x0} ${n(c + 1.5)}`]
  for (let x = x0 + 8; x < TUNNEL_END - 4; x += 7 + r() * 6) ceil.push(`${n(x)} ${n(c - 2.2 + r() * 5)}`)
  ceil.push(`${TUNNEL_END - 2} ${n(c + 1)}`)
  const face = [`${TUNNEL_END + 2} ${n(c + 8)}`, `${TUNNEL_END - 1} ${n(c + 15)}`, `${TUNNEL_END + 3} ${n(c + 24)}`, `${TUNNEL_END} ${f}`]
  const cavity = `M${ceil.join(' L')} L${face.join(' L')} L${x0} ${f} Z`
  const rim = `M${ceil.join(' L')} L${face.join(' L')}`
  const out: string[] = [`<clipPath id="cav"><path d="${cavity}"/></clipPath>`]
  // The shaft's light falls in front of the opening
  out.push(`<rect x="${SHAFT.x + 20}" y="${c}" width="${x0 - SHAFT.x - 20}" height="${f - c}" fill="url(#spill)"/>`)
  out.push(`<path d="${rim}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="5" stroke-linejoin="round"/>`)
  out.push(`<path d="${cavity}" fill="#130e0b"/>`)
  out.push(`<g clip-path="url(#cav)">`)
  // The rock at the back of the gallery, a little of its ore
  for (let k = 0; k < 34; k++) {
    const x = x0 + 4 + r() * (TUNNEL_END - x0 - 8)
    const y = c + 2 + r() * (f - c - 6)
    out.push(`<path d="${stone(r, x, y, 2 + r() * 4, 0.6)}" fill="${pick(r, ['#1c1511', '#19130f', '#211813'])}"/>`)
  }
  const specks: string[] = []
  for (let k = 0; k < 18; k++) specks.push(`M${n(x0 + 6 + r() * (TUNNEL_END - x0 - 12))} ${n(c + 3 + r() * (f - c - 8))}h.01`)
  out.push(`<path d="${specks.join('')}" stroke="${ore.mid}" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`)
  out.push(`<rect x="${x0}" y="${c - 4}" width="${TUNNEL_END - x0 + 6}" height="${f - c + 4}" fill="url(#ceilShade)"/>`)
  // Ore in the face, rubble at its foot
  for (let k = 0; k < 5; k++) {
    const x = TUNNEL_END - 6 + r() * 5
    const y = c + 5 + r() * (f - c - 12)
    const rad = 1.8 + r() * 2.2
    out.push(`<path d="${stone(r, x, y, rad, 0.8, 6)}" fill="${ore.mid}" stroke="${ore.dark}" stroke-width=".7"/>`)
    out.push(`<path d="${glint(x - rad * 0.3, y - rad * 0.3, 1.1)}" fill="${ore.glint}"/>`)
  }
  out.push(`<ellipse cx="444" cy="${f}" rx="14" ry="2.4" fill="#000" fill-opacity=".45"/>`)
  for (let k = 0; k < 9; k++) {
    const x = 432 + r() * 20
    const y = f - 1 - r() * (4 - Math.abs(x - 446) * 0.12)
    const fill = r() < 0.35 ? ore.mid : pick(r, tones)
    out.push(`<path d="${stone(r, x, y, 1.2 + r() * 1.8, 0.75, 6)}" fill="${fill}" stroke="${OUT}" stroke-width=".6"/>`)
  }
  // Water down the face
  out.push(`<path d="M${TUNNEL_END - 3} ${c + 6} V${f - 6}" stroke="#9fc0e6" stroke-opacity=".14" stroke-width=".8"/>`)
  // The floor: packed rubble, sleepers, a rail
  const ballast: string[] = []
  for (let x = x0; x < TUNNEL_END; x += 2 + r() * 3) ballast.push(`M${n(x)} ${n(f - 0.6 - r() * 1.2)}h.01`)
  out.push(`<rect x="${x0}" y="${f - 2}" width="${TUNNEL_END - x0 + 4}" height="3" fill="#251c15"/>`)
  out.push(`<path d="${ballast.join('')}" stroke="#4a3d33" stroke-width="1.3" stroke-linecap="round"/>`)
  const sleepers: string[] = []
  for (let x = 238; x < 388; x += 9.5) sleepers.push(`<rect x="${n(x)}" y="${f - 3.4}" width="5.4" height="2.4" fill="#3a2818"/>`)
  out.push(sleepers.join(''))
  out.push(`<path d="M236 ${f - 3.9} H390" stroke="${IRON}" stroke-width="1.4"/><path d="M236 ${f - 4.4} H390" stroke="${IRON_LIGHT}" stroke-opacity=".4" stroke-width=".5"/>`)
  // The timber sets: two posts and a cap, wedged against the rock, iron dogs at the joints
  for (const x of SETS) {
    for (const px of [x, x + 21.6]) {
      out.push(`<rect x="${px}" y="${c + 4}" width="4.4" height="${f - c - 5}" fill="url(#post)" stroke="${OUT}" stroke-width="1"/>`)
      out.push(`<path d="M${px + 1.5} ${c + 7} V${f - 4} M${px + 3} ${c + 12} V${f - 10}" stroke="#3a2414" stroke-opacity=".7" stroke-width=".6"/>`)
    }
    out.push(
      `<path d="M${x + 3} ${c + 1.2} L${x + 9} ${c + 1.2} L${x + 6} ${c - 2} Z M${x + 17.4} ${c + 1.2} L${x + 23.4} ${c + 1.2} L${x + 20.4} ${c - 2} Z" fill="#8a6440" stroke="${OUT}" stroke-width=".7"/>`,
      `<rect x="${x - 3}" y="${c + 1}" width="32.4" height="5" rx=".8" fill="url(#cap)" stroke="${OUT}" stroke-width="1"/>`,
      `<path d="M${x - 2} ${c + 1.9} H${x + 28.4}" stroke="${WOOD_LIGHT}" stroke-opacity=".6" stroke-width=".7"/>`,
      `<path d="M${x + 0.6} ${c + 5.4} v2.4 h3.2 v-2.4 M${x + 22.2} ${c + 5.4} v2.4 h3.2 v-2.4" fill="none" stroke="${IRON}" stroke-width=".8"/>`,
      `<rect x="${x - 0.4}" y="${f - 2.4}" width="5.2" height="2" fill="#000" fill-opacity=".4"/><rect x="${x + 21.2}" y="${f - 2.4}" width="5.2" height="2" fill="#000" fill-opacity=".4"/>`,
    )
  }
  // A shovel against the lamp's set, out of the heap's way
  out.push(
    `<path d="M321 ${f - 7.6} L315 ${c + 9}" stroke="${OUT}" stroke-width="2.2" stroke-linecap="round"/>`,
    `<path d="M321 ${f - 7.6} L315 ${c + 9}" stroke="#8a5c37" stroke-width="1.1" stroke-linecap="round"/>`,
    `<path d="M318.6 ${f - 0.6} L318.4 ${f - 6.2} Q321 ${f - 8.6} 323.6 ${f - 6.4} L323.4 ${f - 0.6} Z" fill="#7d868b" stroke="${OUT}" stroke-width=".8"/>`,
  )
  // The cart, full of ore
  out.push(
    `<ellipse cx="274" cy="${f - 0.6}" rx="13" ry="1.6" fill="#000" fill-opacity=".5"/>`,
    `<path d="M263.4 ${f - 14} L266 ${f - 18.6} L269.6 ${f - 16.6} L272.4 ${f - 20.4} L276.4 ${f - 17.2} L279.6 ${f - 19.8} L283 ${f - 16.4} L285.4 ${f - 14} Z" fill="${ore.mid}" stroke="${OUT}" stroke-width="1"/>`,
    `<path d="M266.6 ${f - 17.6} L269 ${f - 16.4} M272.6 ${f - 19.4} L275.2 ${f - 17.6} M279.4 ${f - 18.8} L281.6 ${f - 16.8}" stroke="${ore.light}" stroke-width="1.2" stroke-linecap="round"/>`,
    `<path d="${glint(277.6, f - 16.2, 1.2)}${glint(268.4, f - 15.4, 1)}" fill="${ore.glint}"/>`,
    `<path d="M262 ${f - 14} H286 L283 ${f - 4.2} H265 Z" fill="url(#post)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>`,
    `<path d="M263 ${f - 10.6} H285 M264 ${f - 7.2} H284" stroke="#3a2414" stroke-width=".8"/>`,
    `<path d="M262 ${f - 13.4} H286 M266.6 ${f - 13.6} L267.6 ${f - 4.6} M281.4 ${f - 13.6} L280.4 ${f - 4.6}" stroke="${IRON}" stroke-width="1.3"/>`,
    `<circle cx="267.4" cy="${f - 3.4}" r="3" fill="#3d4246" stroke="${OUT}" stroke-width="1"/><circle cx="280.6" cy="${f - 3.4}" r="3" fill="#3d4246" stroke="${OUT}" stroke-width="1"/>`,
    `<circle cx="267.4" cy="${f - 3.4}" r="1" fill="#8d8a86"/><circle cx="280.6" cy="${f - 3.4}" r="1" fill="#8d8a86"/>`,
  )
  // A candle stuck on a stone at the foot of the face, below the picks
  out.push(
    `<path d="${stone(r, CANDLE_X, f - 2.4, 3.2, 0.7, 6)}" fill="${pick(r, tones)}" stroke="${OUT}" stroke-width=".7"/>`,
    `<rect x="${CANDLE_X - 0.9}" y="${f - 9.2}" width="1.8" height="5" fill="#e8dcc0" stroke="${OUT}" stroke-width=".5"/>`,
    `<path d="M${CANDLE_X + 0.9} ${f - 6} q1.4 .6 1 2.2" fill="none" stroke="#e8dcc0" stroke-width=".7"/>`,
  )
  // Light: the lamp and the candle, soot over both, the floor catching the glow
  out.push(`<ellipse cx="${LAMP_X}" cy="${c + 1.5}" rx="20" ry="6" fill="url(#soot)"/>`)
  out.push(`<rect x="${x0}" y="${c - 4}" width="${TUNNEL_END - x0 + 6}" height="${f - c + 6}" fill="url(#lamp)"/>`)
  out.push(`<rect x="${x0}" y="${c - 4}" width="${TUNNEL_END - x0 + 6}" height="${f - c + 6}" fill="url(#candle)"/>`)
  out.push(`<ellipse cx="${LAMP_X}" cy="${f - 1}" rx="70" ry="5" fill="url(#bounce)"/>`)
  out.push(`</g>`)
  out.push(`<path d="${rim}" fill="none" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>`)
  out.push(`<path d="M${x0} ${f + 0.6} H${TUNNEL_END}" stroke="#3a2a1e" stroke-width="1.2"/>`)
  // The lamp itself, on its chain from the cap
  out.push(
    `<path d="M${LAMP_X} ${c + 1} v1.2" stroke="${IRON}" stroke-width=".9"/>`,
    `<ellipse cx="${LAMP_X}" cy="${c + 3.2}" rx=".8" ry="1.2" fill="none" stroke="#4a4f53" stroke-width=".7"/>`,
    `<ellipse cx="${LAMP_X}" cy="${c + 5.2}" rx=".8" ry="1.2" fill="none" stroke="#4a4f53" stroke-width=".7"/>`,
    `<path d="M${LAMP_X - 2.6} ${c + 7.4} H${LAMP_X + 2.6} L${LAMP_X + 1.6} ${c + 6.2} H${LAMP_X - 1.6} Z" fill="#3d4246" stroke="${OUT}" stroke-width=".6"/>`,
    `<rect x="${LAMP_X - 2.2}" y="${c + 7.4}" width="4.4" height="5" fill="#ffcf7a" stroke="${OUT}" stroke-width=".7"/>`,
    `<path d="M${LAMP_X - 0.8} ${c + 7.6} V${c + 12.2} M${LAMP_X + 0.8} ${c + 7.6} V${c + 12.2}" stroke="#7a5a2a" stroke-width=".4"/>`,
    `<rect x="${LAMP_X - 2.8}" y="${c + 12.3}" width="5.6" height="1.1" fill="#3d4246" stroke="${OUT}" stroke-width=".5"/>`,
  )
  return out.join('')
}

function galleryDefs(layer: MineLayerId): string {
  const f = FLOOR[layer]
  const c = f - 34
  return `<linearGradient id="post" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5c37"/><stop offset="1" stop-color="#4e321e"/></linearGradient>
<linearGradient id="cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#80552f"/><stop offset="1" stop-color="#55381f"/></linearGradient>
<linearGradient id="ceilShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".4" stop-color="#000" stop-opacity="0"/></linearGradient>
<radialGradient id="lamp" gradientUnits="userSpaceOnUse" cx="${LAMP_X}" cy="${c + 10}" r="120">
<stop offset="0" stop-color="#ffc070" stop-opacity=".46"/><stop offset=".3" stop-color="#ff9a40" stop-opacity=".18"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
<radialGradient id="candle" gradientUnits="userSpaceOnUse" cx="${CANDLE_X}" cy="${f - 11}" r="64">
<stop offset="0" stop-color="#ffcf7a" stop-opacity=".42"/><stop offset=".35" stop-color="#ffa04a" stop-opacity=".14"/><stop offset="1" stop-color="#ffa04a" stop-opacity="0"/></radialGradient>
<radialGradient id="bounce"><stop offset="0" stop-color="#ffb060" stop-opacity=".22"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>
<radialGradient id="soot" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="spill" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffb060" stop-opacity=".18"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></linearGradient>`
}

export const GALLERY_IMAGES: Record<MineLayerId, string> = Object.fromEntries(
  (['raw_iron', 'copper', 'quality_iron'] as const).map((layer, i) => {
    const b = galleryBox(layer)
    return [layer, image(`${b.x} ${b.y} ${b.w} ${b.h}`, galleryDefs(layer), gallery(layer, 1100 + i * 37))]
  }),
) as Record<MineLayerId, string>
