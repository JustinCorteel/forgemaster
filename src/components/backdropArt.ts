// Static part of the forge backdrop (wall, hearth, floor, rack beam), as an SVG image.
// Used as a CSS background so the browser rasterises it once per size instead of on every
// frame: drawn inline, this large SVG was repainted on each strike and halved the frame rate.
// viewBox 0 0 1000 600; `background-size: cover; background-position: center bottom` matches
// the "xMidYMax slice" mapping used by sceneToPixels() for the animated layers.
//
// v0.10.1: drawn in three passes, like a set: a material on every surface (bricks that vary,
// a stone plinth, a raised hearth in dressed stone, flagstones, a real beam for the rack), then
// the light (the fire as the warm key on the left, a cool window off to the right, the wall
// darkening upward and away from the fire, contact shadows), then directed grime (soot above the
// hearth, burns in front of it, scale around the anvil, rust under the tool pegs).
// The bricks, stones and flakes are placed by a seeded generator: the same forge every time.

import { HEARTH, HEARTH_TABLE } from './forgeScene'

/** Mulberry32: a small seeded generator, so the wall is the same on every load. */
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

const FLOOR_Y = 470
const PLINTH_Y = 434
/** The hearth block (table, jambs and arch), where the wall's bricks are not drawn. */
const TABLE = { x0: 72, x1: 448 }
const ARCH = { cx: HEARTH.x, outer: { cy: 262, rx: 162, ry: 140 }, inner: { cy: 280, rx: 114, ry: 100 } }

// ------------------------------------------------------------------ pass 1: materials

function wall(r: () => number): string {
  const tones = ['#2c1c15', '#2f1f17', '#281912', '#33221a', '#2a1b15', '#30201a', '#2d1e16']
  const bricks: string[] = []
  const tops: string[] = []
  const bottoms: string[] = []
  const damage: string[] = []
  const rowH = 21
  for (let row = 0; row * rowH < PLINTH_Y; row++) {
    const y = row * rowH
    const h = Math.min(rowH - 3, PLINTH_Y - y - 3)
    if (h < 4) break
    let x = row % 2 ? -21 : -2 - r() * 8
    while (x < 1000) {
      const w = 37 + r() * 5
      const hidden = x + w > TABLE.x0 + 22 && x < TABLE.x1 - 22 && y + h > 258
      if (!hidden) {
        const roll = r()
        let fill = pick(r, tones)
        if (roll < 0.018)
          fill = '#150e0a' // a missing brick, the hole behind
        else if (roll < 0.04)
          fill = '#3b281d' // a later repair, a paler brick
        else if (roll < 0.07) fill = '#24160f' // a burnt one
        bricks.push(`<rect x="${n(x)}" y="${y}" width="${n(w)}" height="${h}" rx="1.6" fill="${fill}"/>`)
        tops.push(`M${n(x + 2)} ${n(y + 1)}h${n(w - 4)}`)
        bottoms.push(`M${n(x + 1.5)} ${n(y + h - 0.8)}h${n(w - 3)}`)
        if (roll < 0.018) {
          damage.push(`<path d="M${n(x + 1)} ${n(y + 3)}h${n(w - 2)}" stroke="#000" stroke-opacity=".5" stroke-width="4"/>`)
        } else if (r() < 0.09) {
          // A chipped corner
          const c = 4 + r() * 5
          const left = r() < 0.5
          const top = r() < 0.5
          const cx = left ? x : x + w
          const cy = top ? y : y + h
          const sx = left ? 1 : -1
          const sy = top ? 1 : -1
          damage.push(`<path d="M${n(cx)} ${n(cy)}l${n(sx * c)} 0l${n(-sx * c)} ${n(sy * c * 0.8)}z" fill="#1a110c"/>`)
        } else if (r() < 0.05) {
          // A crack
          const cx = x + 6 + r() * (w - 12)
          damage.push(
            `<path d="M${n(cx)} ${y}l${n(r() * 4 - 2)} ${n(h * 0.35)}l${n(r() * 4 - 2)} ${n(h * 0.3)}l${n(r() * 4 - 2)} ${n(h * 0.35)}" stroke="#140c08" stroke-width="1.2" fill="none"/>`,
          )
        }
      }
      x += w + 3
    }
  }
  return `<rect width="1000" height="${PLINTH_Y}" fill="#1a110c"/>${bricks.join('')}
<path d="${tops.join('')}" stroke="#ffd9b0" stroke-opacity=".07" stroke-width="1.3"/>
<path d="${bottoms.join('')}" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>${damage.join('')}`
}

/** The stone course at the foot of the wall. */
function plinth(r: () => number): string {
  const tones = ['#2a221d', '#2e2620', '#27201b', '#312822', '#251e19']
  const out: string[] = [`<rect y="${PLINTH_Y}" width="1000" height="${FLOOR_Y - PLINTH_Y}" fill="#161009"/>`]
  let x = -10 - r() * 30
  while (x < 1000) {
    const w = 70 + r() * 60
    if (!(x + w > TABLE.x0 + 10 && x < TABLE.x1 - 10)) {
      out.push(
        `<rect x="${n(x + 1.5)}" y="${PLINTH_Y + 2}" width="${n(w - 3)}" height="${FLOOR_Y - PLINTH_Y - 3}" rx="2" fill="${pick(r, tones)}"/>`,
      )
      out.push(`<path d="M${n(x + 4)} ${PLINTH_Y + 3.5}h${n(w - 8)}" stroke="#d8c0a8" stroke-opacity=".06" stroke-width="1.6"/>`)
    }
    x += w
  }
  return out.join('')
}

/** A stone of the arch, between angles a0 and a1 (radians, π = left, 0 = right). */
function voussoir(a0: number, a1: number, fill: string, lift = 0): string {
  const { cx, outer: o, inner: i } = ARCH
  const P = (rx: number, ry: number, cy: number, a: number) => `${n(cx + rx * Math.cos(a))} ${n(cy - ry * Math.sin(a))}`
  return `<path d="M${P(i.rx, i.ry, i.cy, a0)} L${P(o.rx + lift, o.ry + lift, o.cy, a0)} A${o.rx + lift} ${o.ry + lift} 0 0 1 ${P(o.rx + lift, o.ry + lift, o.cy, a1)} L${P(i.rx, i.ry, i.cy, a1)} A${i.rx} ${i.ry} 0 0 0 ${P(i.rx, i.ry, i.cy, a0)} Z" fill="${fill}"/>`
}

function hearth(r: () => number): string {
  const top = HEARTH_TABLE.y
  const { cx, inner: i } = ARCH
  const stone = ['#3d3129', '#382d25', '#42352b', '#352a23']
  const out: string[] = []
  // Opening: the dark inside, a few firebricks at the back
  out.push(`<path d="M${cx - i.rx} ${top} V${i.cy} A${i.rx} ${i.ry} 0 0 1 ${cx + i.rx} ${i.cy} V${top} Z" fill="#0b0705"/>`)
  const back: string[] = []
  for (let y = 196; y < top; y += 17) {
    for (let x = cx - i.rx + ((y / 17) % 2 ? 0 : 14); x < cx + i.rx; x += 30) back.push(`M${n(x)} ${y}h26`)
  }
  out.push(`<path d="${back.join('')}" stroke="#120a06" stroke-width="13"/>`)
  // Jambs: dressed blocks from the arch down to the table
  for (const [x0, x1] of [
    [98, 146],
    [374, 422],
  ]) {
    let y = 262
    let k = 0
    while (y < top) {
      const h = Math.min(k % 2 ? 30 : 38, top - y)
      const inset = k % 2 ? 4 : 0
      out.push(
        `<rect x="${x0 + (x0 < cx ? inset : 0)}" y="${y + 1}" width="${x1 - x0 - inset}" height="${h - 2}" rx="2" fill="${pick(r, stone)}"/>`,
      )
      y += h
      k++
    }
  }
  // Arch: eleven voussoirs, the keystone a little proud
  const N = 11
  for (let k = 0; k < N; k++) {
    const a0 = Math.PI - (k * Math.PI) / N
    const a1 = Math.PI - ((k + 1) * Math.PI) / N
    out.push(voussoir(a0 - 0.004, a1 + 0.004, k === 5 ? '#4a3c31' : pick(r, stone), k === 5 ? 10 : 0))
  }
  // The fire lights the underside of the arch and the inner faces of the jambs
  out.push(
    `<path d="M${cx - i.rx + 2} ${top - 4} V${i.cy} A${i.rx - 2} ${i.ry - 2} 0 0 1 ${cx + i.rx - 2} ${i.cy} V${top - 4}" fill="none" stroke="url(#hl)" stroke-width="7"/>`,
  )
  // The table: a stone slab on a block of dressed stone, an ash pit glowing underneath
  out.push(`<rect x="${TABLE.x0 + 6}" y="${top + 8}" width="${TABLE.x1 - TABLE.x0 - 12}" height="${FLOOR_Y - top - 8}" fill="#1a120d"/>`)
  for (const [y0, y1] of [
    [top + 9, top + 56],
    [top + 56, FLOOR_Y],
  ]) {
    let x = TABLE.x0 + 6
    let k = y0 === top + 9 ? 0 : 1
    while (x < TABLE.x1 - 6) {
      const w = Math.min(k % 2 ? 70 + r() * 30 : 90 + r() * 30, TABLE.x1 - 6 - x)
      out.push(
        `<rect x="${n(x + 1.5)}" y="${y0 + 1.5}" width="${n(w - 3)}" height="${y1 - y0 - 3}" rx="2" fill="${pick(r, ['#2a2119', '#261e17', '#2d231b'])}"/>`,
      )
      x += w
      k++
    }
  }
  out.push(`<rect x="${TABLE.x0}" y="${top + 9}" width="${TABLE.x1 - TABLE.x0}" height="${FLOOR_Y - top - 9}" fill="url(#tf)"/>`)
  const pit = { x: cx, w: 30, y: FLOOR_Y - 34 }
  out.push(
    `<path d="M${pit.x - pit.w} ${FLOOR_Y} V${pit.y + 12} A${pit.w} 14 0 0 1 ${pit.x + pit.w} ${pit.y + 12} V${FLOOR_Y} Z" fill="#0a0604" stroke="#2a2019" stroke-width="3"/>`,
    `<ellipse cx="${pit.x}" cy="${FLOOR_Y - 4}" rx="${pit.w - 6}" ry="7" fill="url(#pit)"/>`,
  )
  // The slab: its top catching the fire, its front edge
  out.push(
    `<path d="M${TABLE.x0} ${top - 3} H${TABLE.x1} L${TABLE.x1 - 3} ${top + 9} H${TABLE.x0 + 3} Z" fill="#4a3c31"/>`,
    `<path d="M${TABLE.x0 + 2} ${top - 2} H${TABLE.x1 - 2}" stroke="url(#sl)" stroke-width="3"/>`,
    `<path d="M${TABLE.x0 + 4} ${top + 9.5} H${TABLE.x1 - 4}" stroke="#000" stroke-opacity=".45" stroke-width="3"/>`,
  )
  // Outlines, lighter than the anvil's: the hearth stays behind it
  out.push(
    `<path d="M${ARCH.cx - ARCH.outer.rx} ${top} V${ARCH.outer.cy} A${ARCH.outer.rx} ${ARCH.outer.ry} 0 0 1 ${ARCH.cx + ARCH.outer.rx} ${ARCH.outer.cy} V${top}" fill="none" stroke="#1a110b" stroke-width="2.4"/>`,
    `<rect x="${TABLE.x0}" y="${top - 3}" width="${TABLE.x1 - TABLE.x0}" height="${FLOOR_Y - top + 3}" fill="none" stroke="#1a110b" stroke-width="2.4"/>`,
  )
  return out.join('')
}

/** Flagstones, wider as they come toward you. */
function floor(r: () => number): string {
  const tones = ['#211a14', '#241c16', '#1e1712', '#271e17', '#1b1510', '#221b15']
  const rows: [number, number][] = [
    [FLOOR_Y, 492],
    [492, 520],
    [520, 556],
    [556, 604],
  ]
  const out: string[] = [`<rect y="${FLOOR_Y}" width="1000" height="${600 - FLOOR_Y}" fill="#0f0a07"/>`]
  const edges: string[] = []
  const cracks: string[] = []
  rows.forEach(([y0, y1], k) => {
    let x = -20 - r() * 60
    const base = 80 + k * 40
    while (x < 1000) {
      const w = base * (0.75 + r() * 0.5)
      const j = () => r() * 3 - 1.5
      const g = 1.6 + k * 0.4
      const pts = [
        [x + g + j(), y0 + g],
        [x + w - g + j(), y0 + g + j() * 0.4],
        [x + w - g + j(), y1 - g],
        [x + g + j(), y1 - g + j() * 0.4],
      ]
      out.push(`<path d="M${pts.map(([a, b]) => `${n(a)} ${n(b)}`).join(' L')} Z" fill="${pick(r, tones)}"/>`)
      edges.push(`M${n(pts[0][0] + 2)} ${n(pts[0][1] + 1)}L${n(pts[1][0] - 2)} ${n(pts[1][1] + 1)}`)
      if (r() < 0.16) {
        const cx = x + w * (0.25 + r() * 0.5)
        cracks.push(`M${n(cx)} ${n(y0 + g)}l${n(r() * 10 - 5)} ${n((y1 - y0) * 0.4)}l${n(r() * 12 - 6)} ${n((y1 - y0) * 0.6 - g * 2)}`)
      }
      x += w
    }
  })
  out.push(`<path d="${edges.join('')}" stroke="#e8cfb0" stroke-opacity=".045" stroke-width="1.4"/>`)
  out.push(`<path d="${cracks.join('')}" stroke="#0c0805" stroke-width="1.6" fill="none"/>`)
  return out.join('')
}

/** The beam the tools hang from, on two iron brackets. */
function rackBeam(): string {
  return `<path d="M716 184 V214 L742 184 Z M956 184 V214 L930 184 Z" fill="#26211e" stroke="#1a110b" stroke-width="2"/>
<rect x="700" y="166" width="272" height="18" rx="2" fill="url(#bm)" stroke="#1a110b" stroke-width="2.4"/>
<path d="M708 172 C760 170 800 174 850 171 S930 173 964 171 M712 178 C770 180 840 176 900 179" stroke="#24150c" stroke-width="1.3" fill="none"/>
<path d="M711 166 V184 M961 166 V184" stroke="#2b2724" stroke-width="7"/>
<circle cx="711" cy="175" r="1.8" fill="#6a625b"/><circle cx="961" cy="175" r="1.8" fill="#6a625b"/>`
}

// ------------------------------------------------------------------ pass 2: light

const LIGHT = `
<rect width="1000" height="${FLOOR_Y}" fill="url(#ceil)"/>
<rect width="1000" height="${FLOOR_Y}" fill="url(#away)"/>
<rect width="1000" height="600" fill="url(#w)"/>
<rect width="1000" height="${FLOOR_Y}" fill="url(#cool)"/>
<rect y="${FLOOR_Y}" width="1000" height="34" fill="url(#ao)"/>
<path d="M0 ${FLOOR_Y + 0.5} H1000" stroke="#0a0604" stroke-width="2.5"/>
<ellipse cx="${HEARTH.x}" cy="${FLOOR_Y + 22}" rx="270" ry="44" fill="url(#s)"/>`

/** A window off to the right: its light on the floor, four panes. */
function windowPatch(): string {
  const A = [706, 512]
  const B = [868, 512]
  const D = [664, 598]
  const at = (u: number, v: number) => [A[0] + u * (B[0] - A[0]) + v * (D[0] - A[0]), A[1] + u * (B[1] - A[1]) + v * (D[1] - A[1])]
  const panes: string[] = []
  for (const [u0, u1] of [
    [0, 0.47],
    [0.53, 1],
  ]) {
    for (const [v0, v1] of [
      [0, 0.45],
      [0.55, 1],
    ]) {
      const pts = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
      panes.push(`M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')} Z`)
    }
  }
  return `<path d="${panes.join('')}" fill="url(#pane)" filter="url(#soft)"/>`
}

// ------------------------------------------------------------------ pass 3: directed grime

function grime(r: () => number): string {
  const out: string[] = []
  // Soot: the smoke that missed the flue, up the arch and the wall
  out.push(`<ellipse cx="${HEARTH.x}" cy="150" rx="150" ry="150" fill="url(#soot)"/>`)
  for (const [x, w, h] of [
    [214, 22, 120],
    [252, 30, 160],
    [298, 20, 110],
  ]) {
    out.push(`<ellipse cx="${x}" cy="${190 - h / 2}" rx="${w}" ry="${h / 2}" fill="url(#streak)"/>`)
  }
  // Burns where coals fell, in front of the hearth
  for (const [x, y, rx, ry] of [
    [196, 480, 26, 6],
    [318, 486, 34, 7],
    [252, 497, 16, 4],
  ]) {
    out.push(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#burn)"/>`)
  }
  for (let k = 0; k < 7; k++) {
    const x = 170 + r() * 190
    const y = 476 + r() * 26
    out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(1.6 + r() * 1.8)}" fill="${r() < 0.3 ? '#5a1d0c' : '#0d0907'}"/>`)
  }
  // Scale knocked off the iron, around the anvil: thicker near it
  const flakes: string[] = []
  const shine: string[] = []
  for (let k = 0; k < 110; k++) {
    const side = r() < 0.5 ? -1 : 1
    const spread = Math.pow(r(), 1.6)
    const x = 500 + side * (120 + spread * 300)
    const y = 540 + r() * 60
    const s = 1.4 + r() * 3.2
    const a = r() * Math.PI
    const d = `M${n(x + Math.cos(a) * s)} ${n(y + Math.sin(a) * s * 0.5)}L${n(x - Math.sin(a) * s * 0.6)} ${n(y + Math.cos(a) * s * 0.4)}L${n(x - Math.cos(a) * s)} ${n(y - Math.sin(a) * s * 0.5)}Z`
    ;(r() < 0.12 ? shine : flakes).push(d)
  }
  out.push(`<path d="${flakes.join('')}" fill="#15171a"/>`, `<path d="${shine.join('')}" fill="#545a60"/>`)
  // Rust run down the wall under each tool peg
  for (const x of [742, 806, 866, 928]) {
    out.push(`<path d="M${x - 1.5} 184 h3 l1 ${n(30 + r() * 40)} h-5 Z" fill="url(#rust)"/>`)
  }
  return out.join('')
}

// ------------------------------------------------------------------ the image

function build(): string {
  const r = seeded(0xf0e9e)
  const defs = `<defs>
<radialGradient id="w" gradientUnits="userSpaceOnUse" cx="${HEARTH.x}" cy="${HEARTH.y}" r="560">
<stop offset="0" stop-color="#ff9646" stop-opacity=".36"/>
<stop offset="0.4" stop-color="#e66428" stop-opacity=".12"/>
<stop offset="1" stop-color="#e66428" stop-opacity="0"/>
</radialGradient>
<linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#050302" stop-opacity=".72"/>
<stop offset="0.6" stop-color="#050302" stop-opacity=".12"/>
<stop offset="1" stop-color="#050302" stop-opacity="0"/>
</linearGradient>
<linearGradient id="away" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#050302" stop-opacity=".25"/>
<stop offset="0.12" stop-color="#050302" stop-opacity="0"/>
<stop offset="0.55" stop-color="#050302" stop-opacity="0"/>
<stop offset="1" stop-color="#050302" stop-opacity=".4"/>
</linearGradient>
<radialGradient id="cool" gradientUnits="userSpaceOnUse" cx="1060" cy="330" r="420">
<stop offset="0" stop-color="#8fb3e0" stop-opacity=".22"/>
<stop offset="1" stop-color="#8fb3e0" stop-opacity="0"/>
</radialGradient>
<linearGradient id="ao" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#000" stop-opacity=".6"/>
<stop offset="1" stop-color="#000" stop-opacity="0"/>
</linearGradient>
<radialGradient id="s" cx="0.5" cy="0.4" r="0.5">
<stop offset="0" stop-color="#ff8c3c" stop-opacity=".3"/>
<stop offset="1" stop-color="#ff8c3c" stop-opacity="0"/>
</radialGradient>
<linearGradient id="pane" x1="1" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#a9c6ec" stop-opacity=".14"/>
<stop offset="1" stop-color="#a9c6ec" stop-opacity=".04"/>
</linearGradient>
<linearGradient id="hl" gradientUnits="userSpaceOnUse" x1="0" y1="${HEARTH_TABLE.y}" x2="0" y2="180">
<stop offset="0" stop-color="#ff9a4a" stop-opacity=".6"/>
<stop offset="1" stop-color="#ff9a4a" stop-opacity=".08"/>
</linearGradient>
<linearGradient id="sl" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#ffb070" stop-opacity=".1"/>
<stop offset="0.5" stop-color="#ffb070" stop-opacity=".55"/>
<stop offset="1" stop-color="#ffb070" stop-opacity=".1"/>
</linearGradient>
<radialGradient id="pit" cx="0.5" cy="0.6" r="0.5">
<stop offset="0" stop-color="#ff7a30" stop-opacity=".55"/>
<stop offset="1" stop-color="#ff5a20" stop-opacity="0"/>
</radialGradient>
<linearGradient id="bm" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#5a3a23"/>
<stop offset="1" stop-color="#2e1d11"/>
</linearGradient>
<radialGradient id="soot" cx="0.5" cy="0.62" r="0.5">
<stop offset="0" stop-color="#000" stop-opacity=".75"/>
<stop offset="0.55" stop-color="#000" stop-opacity=".36"/>
<stop offset="1" stop-color="#000" stop-opacity="0"/>
</radialGradient>
<radialGradient id="streak" cx="0.5" cy="0.8" r="0.5">
<stop offset="0" stop-color="#000" stop-opacity=".45"/>
<stop offset="1" stop-color="#000" stop-opacity="0"/>
</radialGradient>
<radialGradient id="burn" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#070403" stop-opacity=".85"/>
<stop offset="0.6" stop-color="#0b0605" stop-opacity=".45"/>
<stop offset="1" stop-color="#0b0605" stop-opacity="0"/>
</radialGradient>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.4"/></filter>
<linearGradient id="tf" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#ff9a50" stop-opacity=".16"/>
<stop offset="0.35" stop-color="#000" stop-opacity="0"/>
<stop offset="1" stop-color="#000" stop-opacity=".45"/>
</linearGradient>
<linearGradient id="rust" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#7a3d16" stop-opacity=".45"/>
<stop offset="1" stop-color="#7a3d16" stop-opacity="0"/>
</linearGradient>
</defs>`
  // Order: materials, then grime that sits in them, then the light over everything
  const body = [wall(r), plinth(r), floor(r), hearth(r), rackBeam(), grime(r), windowPatch(), LIGHT].join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600">${defs}${body}</svg>`
}

export const BACKDROP_SVG = build()
export const BACKDROP_IMAGE = `url("data:image/svg+xml,${encodeURIComponent(BACKDROP_SVG.replace(/\n/g, ''))}")`
