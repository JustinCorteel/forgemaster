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

// v0.10.1: a lighter, thinner outline than the anvil's, so the workshop stays behind it
const OUTLINE = '#1a110b'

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
  return `<path d="${cogPath(r, teeth, d)}" fill="#3a3530" stroke="${OUTLINE}" stroke-width="2.4" stroke-linejoin="round"/>
<circle r="${(r * 0.62).toFixed(1)}" fill="#2c2825" stroke="#4d4640" stroke-width="2"/>
<path d="M${(-r * 0.62).toFixed(1)} 0 H${(r * 0.62).toFixed(1)} M0 ${(-r * 0.62).toFixed(1)} V${(r * 0.62).toFixed(1)}" stroke="#4d4640" stroke-width="${Math.max(3, r * 0.12).toFixed(1)}"/>
<circle r="${(r * 0.2).toFixed(1)}" fill="#6f6861" stroke="${OUTLINE}" stroke-width="2"/>`
}

export const WORKSHOP_PROPS: WorkshopProp[] = [
  {
    id: 'sledge',
    producer: 'striker',
    box: { x0: 30, y0: 300, x1: 104, y1: 482 },
    // A two-handed sledge standing on its head beside the hearth, handle straight up.
    svg: `<ellipse cx="66" cy="476" rx="38" ry="5" fill="#000" opacity=".4"/>
<path d="M66 448 V314" stroke="#1c120b" stroke-width="13" stroke-linecap="round"/>
<path d="M66 448 V314" stroke="#6a4429" stroke-width="8" stroke-linecap="round"/>
<path d="M63 410 V356" stroke="#8a5e3a" stroke-width="2.5" stroke-linecap="round"/>
<rect x="32" y="441" width="68" height="33" rx="4" fill="#3e3a36" stroke="${OUTLINE}" stroke-width="2.5"/>
<path d="M38 449 H94" stroke="#7a736b" stroke-width="2.5"/>
<path d="M32 463 H100" stroke="#2a2724" stroke-width="2"/>`,
  },
  {
    id: 'bellows',
    producer: 'apprentice',
    box: { x0: 92, y0: 426, x1: 252, y1: 494 },
    // v0.10.1: a forge bellows seen from the side, like the anvil and the stump (it was the game's
    // icon seen from above, lying flat): two boards hinged at the head, the pleated leather between
    // them, handles at the back, the brass nozzle toward the fire. Lit from the hearth, up to its right.
    // Set back against the hearth (smaller, its foot near the wall), its nozzle at the ash pit.
    svg: `<g transform="translate(92.5 89.8) scale(0.7)">
<ellipse cx="114" cy="566" rx="104" ry="8" fill="#000" opacity=".45"/>
<g stroke="${OUTLINE}" stroke-linejoin="round" stroke-linecap="round">
<path d="M42 505 L14 495 M42 556 L14 561" stroke-width="9"/>
<path d="M42 505 L14 495 M42 556 L14 561" stroke="#6b4429" stroke-width="4.6"/>
<circle cx="11" cy="494" r="6" fill="#7a5236" stroke-width="2"/>
<circle cx="11" cy="562" r="6" fill="#7a5236" stroke-width="2"/>
<path d="M46 511 C38 524 38 540 46 551 L180 551 L180 545 Z" fill="#5c3925" stroke-width="2"/>
<path d="M66 516 C60 529 60 541 66 550 M92 523 C87 533 87 542 92 550 M118 529 C114 537 114 544 118 550 M144 536 C141 541 141 546 144 550 M166 541 C164 545 164 548 166 550" stroke="#24150c" stroke-width="1.6" fill="none"/>
<path d="M71 517 C66 529 66 540 71 549 M97 524 C93 533 93 541 97 549 M123 530 C120 537 120 543 123 549" stroke="#a8754a" stroke-opacity=".6" stroke-width="1.2" fill="none"/>
<path d="M38 551 L188 551 L188 560 L38 560 Z" fill="#6c462a" stroke-width="2"/>
<path d="M36 500 L188 537 L188 545 L36 508 Z" fill="#8c5e3b" stroke-width="2"/>
<path d="M38 498 L186 534 L188 537 L36 500 Z" fill="#b07c4c" stroke-width="1.4"/>
<rect x="178" y="533" width="14" height="28" rx="2" fill="#4a2e1e" stroke-width="2"/>
<path d="M192 541 L218 546 L218 551 L192 556 Z" fill="#cf9f4c" stroke-width="2"/>
<path d="M199 542.5 V554.5" stroke="#6e5220" stroke-width="2.4"/>
</g>
<ellipse cx="218" cy="548.5" rx="1.4" ry="2.4" fill="#120b07"/>
<circle cx="72" cy="511" r="1.8" fill="#c99560"/><circle cx="112" cy="521" r="1.8" fill="#c99560"/><circle cx="152" cy="530" r="1.8" fill="#c99560"/>
<path d="M40 499 L184 534 M194 541.5 L216 546" stroke="#ffb070" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>
<path d="M40 552 H186" stroke="#ffb070" stroke-opacity=".18" stroke-width="1.2"/>
</g>`,
  },
  {
    id: 'quench_tub',
    producer: 'blacksmith',
    box: { x0: 820, y0: 420, x1: 960, y1: 575 },
    // The quenching tub: water, a pair of tongs left in it, a little steam.
    svg: `<path d="M812 566 C820 552 862 548 896 552 C930 548 968 554 974 566 C976 578 934 586 890 584 C846 588 808 580 812 566 Z" fill="#0c0a09" opacity=".55"/>
<path d="M830 576 C860 582 912 582 950 574" stroke="#9fc0e8" stroke-opacity=".18" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="792" cy="572" rx="9" ry="2.4" fill="#0c0a09" opacity=".5"/><ellipse cx="982" cy="580" rx="6" ry="1.8" fill="#0c0a09" opacity=".5"/>
<ellipse cx="890" cy="567" rx="68" ry="7" fill="#000" opacity=".4"/>
<path d="M836 494 L843 562 H937 L944 494 Z" fill="#4a2f1d" stroke="${OUTLINE}" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M862 496 L866 562 M890 498 V562 M918 496 L914 562" stroke="#33200f" stroke-width="2.5"/>
<path d="M838 512 H942 M841 546 H939" stroke="#2f2c29" stroke-width="5"/>
<path d="M838 512 H942 M841 546 H939" stroke="#55504a" stroke-width="1.5"/>
<ellipse cx="890" cy="494" rx="55" ry="9" fill="#3a2416" stroke="${OUTLINE}" stroke-width="2.4"/>
<ellipse cx="890" cy="495" rx="46" ry="6" fill="#23414a"/>
<path d="M860 494 H896" stroke="#5f8a94" stroke-width="1.5" stroke-linecap="round"/>
<path d="M904 494 L934 430 M912 494 L938 434" stroke="${OUTLINE}" stroke-width="5" stroke-linecap="round"/>
<path d="M904 494 L934 430 M912 494 L938 434" stroke="#5b534c" stroke-width="2.5" stroke-linecap="round"/>
<path d="M870 484 C864 474 876 468 870 456 M886 482 C880 470 894 464 888 450" stroke="#d8d4cc" stroke-width="4" fill="none" stroke-linecap="round" opacity=".22"/>`,
  },
  {
    id: 'hood',
    producer: 'improved_furnace',
    box: { x0: 105, y0: 0, x1: 415, y1: 130 },
    // A sheet-iron hood over the hearth, its flue up through the ceiling.
    svg: `<path d="M234 48 V-20 H286 V48" fill="#26211f" stroke="${OUTLINE}" stroke-width="2.4"/>
<path d="M234 10 H286" stroke="#3a332f" stroke-width="3"/>
<path d="M110 126 L200 48 H320 L410 126 Z" fill="#2a2523" stroke="${OUTLINE}" stroke-width="2.4" stroke-linejoin="round"/>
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
