// The workshop fills up as you hire (v0.8): each kind of worker leaves something in the forge behind
// the anvil. Drawn in the backdrop's coordinates (viewBox 0 0 1000 600, "xMidYMax slice"), in the
// same flat style, a little darker than the anvil so it stays in the background.
//
// Static props go into one image, rebuilt only when a new one arrives (like backdropArt.ts, so the
// browser does not repaint them on every strike); what moves has a small layer of its own.

import type { GameState } from '../types/game'

export interface WorkshopProp {
  id: string
  /** It arrives with the first worker of this kind. */
  producer: string
  /** Static drawing, in scene units. */
  svg: string
  /** Where it sits, for the glow that greets it when it arrives. */
  box: { x0: number; y0: number; x1: number; y1: number }
}

const OUTLINE = '#120b07'

/** A cog of `teeth` teeth around (0, 0): outer radius r, teeth depth d. */
function cogPath(r: number, teeth: number, d: number): string {
  const step = (Math.PI * 2) / teeth
  const pts: string[] = []
  for (let i = 0; i < teeth; i++) {
    const a = i * step
    const corners = [
      [a - step * 0.32, r - d],
      [a - step * 0.18, r],
      [a + step * 0.18, r],
      [a + step * 0.32, r - d],
    ]
    for (const [angle, radius] of corners) pts.push(`${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`)
  }
  return `M${pts.join(' L')} Z`
}

export function cog(r: number, teeth: number): string {
  const d = Math.max(5, r * 0.18)
  return `<path d="${cogPath(r, teeth, d)}" fill="#3a3530" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
<circle r="${(r * 0.62).toFixed(1)}" fill="#2c2825" stroke="#4d4640" stroke-width="2"/>
<path d="M${(-r * 0.62).toFixed(1)} 0 H${(r * 0.62).toFixed(1)} M0 ${(-r * 0.62).toFixed(1)} V${(r * 0.62).toFixed(1)}" stroke="#4d4640" stroke-width="${Math.max(3, r * 0.12).toFixed(1)}"/>
<circle r="${(r * 0.2).toFixed(1)}" fill="#6f6861" stroke="${OUTLINE}" stroke-width="2"/>`
}

export const WORKSHOP_PROPS: WorkshopProp[] = [
  {
    id: 'sledge',
    producer: 'striker',
    box: { x0: 28, y0: 300, x1: 108, y1: 482 },
    // A two-handed sledge, head on the floor, handle leaning on the hearth.
    svg: `<ellipse cx="66" cy="476" rx="38" ry="5" fill="#000" opacity=".4"/>
<path d="M66 456 L95 312" stroke="#1c120b" stroke-width="15" stroke-linecap="round"/>
<path d="M66 456 L95 312" stroke="#6a4429" stroke-width="8" stroke-linecap="round"/>
<path d="M74 418 L84 366" stroke="#8a5e3a" stroke-width="2.5" stroke-linecap="round"/>
<g transform="rotate(-8 64 458)"><rect x="32" y="440" width="68" height="33" rx="4" fill="#3e3a36" stroke="${OUTLINE}" stroke-width="3.5"/><path d="M38 448 H94" stroke="#7a736b" stroke-width="2.5"/><path d="M32 462 H100" stroke="#2a2724" stroke-width="2"/></g>`,
  },
  {
    id: 'bellows',
    producer: 'apprentice',
    box: { x0: 20, y0: 490, x1: 200, y1: 570 },
    // The bellows of the game's icon, lying on the floor, nozzle toward the fire.
    svg: `<ellipse cx="110" cy="561" rx="92" ry="9" fill="#000" opacity=".4"/>
<g transform="translate(108 528) scale(2.6 1.45) rotate(-90) translate(-32 -32)" stroke="${OUTLINE}" stroke-linejoin="round">
<rect x="29" y="44" width="6" height="17" rx="1.2" fill="#b08840" stroke-width="1.3"/>
<path d="M11 13 C9 28 18 42 30 46 L34 46 C46 42 55 28 53 13 Z" fill="#4a2e1e" stroke-width="1.3"/>
<path d="M15 15 C17 26 22 33 30 38 M49 15 C47 26 42 33 34 38" stroke="#2c1a10" stroke-width="1" fill="none"/>
<path d="M16 9 L48 9 C51 22 45 34 34 40 L30 40 C19 34 13 22 16 9 Z" fill="#7a5236" stroke-width="1.3"/>
<rect x="18" y="2" width="6" height="10" rx="2" fill="#7a5236" stroke-width="1.2"/>
<rect x="40" y="2" width="6" height="10" rx="2" fill="#7a5236" stroke-width="1.2"/>
<circle cx="32" cy="21" r="5.5" fill="#b08840" stroke-width="1.2"/>
<circle cx="21" cy="14" r="1.4" fill="#c99560" stroke="none"/>
<circle cx="43" cy="14" r="1.4" fill="#c99560" stroke="none"/>
</g>`,
  },
  {
    id: 'second_anvil',
    producer: 'blacksmith',
    box: { x0: 805, y0: 425, x1: 975, y1: 580 },
    // The smith's own anvil on a stump, a bar cooling on it.
    svg: `<ellipse cx="890" cy="570" rx="74" ry="8" fill="#000" opacity=".4"/>
<path d="M848 490 L838 568 H944 L934 490 Z" fill="#4a2f1d" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
<path d="M842 528 H940 M865 492 L860 566 M916 492 L920 566" stroke="#2c1b10" stroke-width="3"/>
<path d="M814 452 C838 446 858 444 872 444 H956 V462 C942 464 930 468 924 476 L928 491 H858 L864 476 C856 468 842 463 814 457 Z" fill="#303337" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
<path d="M874 449 H950" stroke="#5c6066" stroke-width="2"/>
<rect x="890" y="437" width="36" height="8" rx="2" fill="#8a3a1c" stroke="${OUTLINE}" stroke-width="1.5"/>
<path d="M894 440 H916" stroke="#c4602c" stroke-width="1.5"/>`,
  },
  {
    id: 'hood',
    producer: 'improved_furnace',
    box: { x0: 105, y0: 0, x1: 415, y1: 130 },
    // A sheet-iron hood over the hearth, its flue up through the ceiling.
    svg: `<path d="M234 48 V-20 H286 V48" fill="#26211f" stroke="${OUTLINE}" stroke-width="3"/>
<path d="M234 10 H286" stroke="#3a332f" stroke-width="3"/>
<path d="M110 126 L200 48 H320 L410 126 Z" fill="#2a2523" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
<path d="M126 116 H394" stroke="#4a403a" stroke-width="3"/>
<path d="M206 56 H314" stroke="#3a332f" stroke-width="2"/>
${[146, 198, 260, 322, 374].map((x) => `<circle cx="${x}" cy="108" r="3.5" fill="#4a403a" stroke="${OUTLINE}" stroke-width="1"/>`).join('')}`,
  },
]

/** Gears that turn on the wall once the Mechanical Hammers arrive: their own small layer. */
export const GEARS = {
  producer: 'mechanical_hammer',
  box: { x0: 760, y0: 36, x1: 960, y1: 176 },
  big: { x: 884, y: 108, r: 50, teeth: 12 },
  small: { x: 806, y: 74, r: 27, teeth: 8 },
}

/** What stands in the workshop for this forge, in drawing order (ids). */
export function workshopFor(state: Pick<GameState, 'producers'>): string[] {
  const has = (id: string) => (state.producers[id] ?? 0) > 0
  const ids = WORKSHOP_PROPS.filter((p) => has(p.producer)).map((p) => p.id)
  if (has(GEARS.producer)) ids.push('gears')
  return ids
}

/** The static props as one image, for a CSS background in the backdrop's mapping. */
export function workshopImage(ids: readonly string[]): string | null {
  const parts = WORKSHOP_PROPS.filter((p) => ids.includes(p.id)).map((p) => p.svg)
  if (!parts.length) return null
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" overflow="visible">${parts.join('')}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\n/g, ''))}")`
}

export function workshopBox(id: string): WorkshopProp['box'] | null {
  if (id === 'gears') return GEARS.box
  return WORKSHOP_PROPS.find((p) => p.id === id)?.box ?? null
}
