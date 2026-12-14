import type { ReactNode } from 'react'
import type { IconId } from '../types/game'

// Hand-drawn SVG item icons (64×64). Shared gradients live in <IconDefs />,
// rendered once at the root of the app.

const OUT = '#1a110b'
const SW = 2.4

const line = { stroke: OUT, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

// The ingot block: top face, front face, end face. Iron and steel are drawn on it
// too; they only change the finish, so every ingot keeps the same silhouette.
const INGOT_TOP = 'M15 33 L43 33 L51 26 L23 26 Z'
const INGOT_FRONT = 'M8 46 L50 46 L43 33 L15 33 Z'
const INGOT_SIDE = 'M50 46 L58 39 L51 26 L43 33 Z'
const INGOT_SHADOW = <ellipse cx="33" cy="47" rx="26" ry="3.5" fill="rgba(0,0,0,.35)" stroke="none" />

type Metal = 'copper' | 'gold' | 'adamantite' | 'starmetal'
const INGOT: Record<Metal, { top: string; side: string; shine: string }> = {
  copper: { top: '#f2b48a', side: '#7a3a1f', shine: '#ffd8bd' },
  gold: { top: '#f9e39a', side: '#8a5e17', shine: '#fff6d6' },
  adamantite: { top: '#9fd6ad', side: '#1f4433', shine: '#e0f7e6' },
  starmetal: { top: '#7d79b8', side: '#1d1b3a', shine: '#dcd8ff' },
}

function Ingot({ metal }: { metal: Metal }) {
  const p = INGOT[metal]
  return (
    <g transform="translate(-1 -2)" {...line}>
      {INGOT_SHADOW}
      <path d={INGOT_TOP} fill={p.top} />
      <path d={INGOT_FRONT} fill={`url(#fm-${metal})`} />
      <path d={INGOT_SIDE} fill={p.side} />
      <path d="M21 30.6 L42 30.6" stroke={p.shine} strokeWidth="1.6" fill="none" />
    </g>
  )
}

/** Iron: a dull charcoal ingot, hammer-pitted, with a spot of rust. */
function IronIngot() {
  return (
    <g transform="translate(-1 -2)" {...line}>
      {INGOT_SHADOW}
      <path d={INGOT_TOP} fill="#9aa0a3" />
      <path d={INGOT_FRONT} fill="url(#fm-ironIngot)" />
      <path d={INGOT_SIDE} fill="#2d3235" />
      <path d="M21 30.6 L33 30.6" stroke="#c4c9cc" strokeWidth="1.6" fill="none" />
      <g stroke="none" fill="#2a2e31">
        <circle cx="19" cy="41" r="1.2" />
        <circle cx="29" cy="38.5" r="1" />
        <circle cx="37" cy="42" r="1.2" />
      </g>
      <ellipse cx="45" cy="43.4" rx="3.6" ry="1.6" fill="#8a4a2a" opacity=".75" stroke="none" />
    </g>
  )
}

/** Steel: a bright bar carrying its temper colours, straw to purple to blue. */
function SteelIngot() {
  return (
    <>
      <g transform="translate(-1 -2)" {...line}>
        {INGOT_SHADOW}
        <path d={INGOT_TOP} fill="url(#fm-temperTop)" />
        <path d={INGOT_FRONT} fill="url(#fm-temperFront)" />
        <path d={INGOT_FRONT} fill="url(#fm-temperShade)" stroke="none" />
        <path d={INGOT_SIDE} fill="#2c4682" />
        <path d="M19 30.4 L40 30.4" stroke="#ffffff" strokeWidth="1.6" fill="none" />
        <path d="M14 37.2 L30 37.2" stroke="#ffffff" strokeWidth="1.1" fill="none" opacity=".7" />
      </g>
      <Sparkle x={14} y={18} r={4.5} fill="#ffffff" />
    </>
  )
}

/** Mithril: a pointed, faceted bar with a leaf rune, glowing faintly. */
function MithrilBar() {
  return (
    <>
      <circle cx="33" cy="36" r="28" fill="url(#fm-mithrilGlow)" />
      <g transform="translate(-1 -2)" {...line}>
        <ellipse cx="33" cy="51" rx="23" ry="3" fill="rgba(0,0,0,.3)" stroke="none" />
        <path d="M8 40 L17 30 L47 27 L57 33 L47 37 L17 39 Z" fill="#f2fbff" />
        <path d="M8 40 L17 39 L47 37 L57 33 L48 45 L17 48 Z" fill="url(#fm-mithril)" />
        <path d="M20 33.4 L44 31" stroke="#ffffff" strokeWidth="1.4" fill="none" />
        <path d="M25 44 Q31 39.5 37 42.6 Q31 46 25 44 Z M31 41.4 L31 44.6" stroke="#f4fcff" strokeWidth="1" fill="none" />
      </g>
      <Sparkle x={51} y={13} r={5.5} fill="#ffffff" />
    </>
  )
}

function Sparkle({ x, y, r, fill = '#fff3c8' }: { x: number; y: number; r: number; fill?: string }) {
  const k = r * 0.28
  return (
    <path
      d={`M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`}
      fill={fill}
      stroke="none"
    />
  )
}

function gearPath(cx: number, cy: number, rOuter: number, rInner: number, teeth: number): string {
  const pts: string[] = []
  const step = (Math.PI * 2) / teeth
  const p = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`
  for (let i = 0; i < teeth; i++) {
    const a = i * step
    pts.push(p(rInner, a - step * 0.42), p(rOuter, a - step * 0.2), p(rOuter, a + step * 0.2), p(rInner, a + step * 0.42))
  }
  return `M${pts.join(' L')} Z`
}

function starPath(cx: number, cy: number, rOuter: number, rInner: number, points: number, rotation = -Math.PI / 2): string {
  const pts: string[] = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner
    const a = rotation + (i * Math.PI) / points
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return `M${pts.join(' L')} Z`
}

/** Plain hammer, head pointing up-left. */
function Hammer({ head = 'url(#fm-steel)', face = '#6f7c84' }: { head?: string; face?: string }) {
  return (
    <g transform="rotate(-38 32 32)" {...line}>
      <rect x="29" y="22" width="6.5" height="37" rx="2.6" fill="url(#fm-wood)" />
      <path d="M29.5 50 H35 M29.5 54 H35" stroke="#3b2414" strokeWidth="1.4" fill="none" />
      <rect x="12" y="9" width="38" height="15" rx="2.5" fill={head} />
      <rect x="47" y="7.5" width="7" height="18" rx="1.8" fill={face} />
      <path d="M16 13 H44" stroke="rgba(255,255,255,.55)" strokeWidth="1.4" fill="none" />
    </g>
  )
}

function MiniAnvil({ y = 0 }: { y?: number }) {
  return (
    <g transform={`translate(0 ${y})`} {...line}>
      <path
        d="M5 25 C11 21 17 20 21 20 L59 20 L59 28 C53 28 47 29 43 32 C40 34 40 38 41 40 L45 45 C48 46 50 47 51 50 L51 54 L15 54 L15 50 C16 47 18 46 21 45 L25 40 C26 38 25 34 22 32 C17 29 11 27 5 25 Z"
        fill="url(#fm-iron)"
      />
      <path d="M21 20 L59 20 L59 23 L21 23 Z" fill="#c3c9cc" stroke="none" />
    </g>
  )
}

const ICONS: Record<string, () => ReactNode> = {
  iron: () => <IronIngot />,
  copper: () => <Ingot metal="copper" />,
  steel: () => <SteelIngot />,
  gold: () => <Ingot metal="gold" />,
  mithril: () => <MithrilBar />,
  adamantite: () => (
    <>
      <Ingot metal="adamantite" />
      <path d="M18 41 L24 37 L22 43 L29 39" stroke="#d8f5e0" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
  starmetal: () => (
    <>
      <circle cx="33" cy="36" r="27" fill="url(#fm-arcane)" />
      <Ingot metal="starmetal" />
      <Sparkle x={22} y={39} r={2.6} fill="#fff3c8" />
      <Sparkle x={36} y={42} r={2} fill="#dcd8ff" />
      <Sparkle x={50} y={12} r={6} />
    </>
  ),
  blessedIngot: () => (
    <>
      <circle cx="32" cy="34" r="28" fill="url(#fm-goldglow)" />
      <Ingot metal="gold" />
      <Sparkle x={14} y={16} r={7} />
      <Sparkle x={52} y={12} r={5} />
      <Sparkle x={56} y={50} r={4} />
    </>
  ),
  crystal: () => (
    <g {...line}>
      <ellipse cx="32" cy="56" rx="23" ry="3.5" fill="rgba(0,0,0,.35)" stroke="none" />
      <path d="M19 56 L11 48 L11 31 L17 23 L24 31 L26 48 Z" fill="url(#fm-crystal)" />
      <path d="M45 56 L38 48 L40 29 L48 21 L54 31 L53 48 Z" fill="url(#fm-crystal)" />
      <path d="M32 57 L22 47 L24 19 L32 7 L40 19 L42 47 Z" fill="url(#fm-crystal)" />
      <path d="M32 9 L32 53 M17 25 L18 50 M48 23 L46 50" stroke="rgba(255,255,255,.55)" strokeWidth="1.3" fill="none" />
    </g>
  ),
  striker: () => (
    <g {...line}>
      <path d="M9 33 C11 20 20 11 33 7" stroke="#ffb347" strokeWidth="2.2" fill="none" opacity=".75" />
      <path d="M7 44 C8 33 13 25 21 19" stroke="#ffb347" strokeWidth="1.6" fill="none" opacity=".45" />
      <g transform="rotate(40 32 34)">
        <rect x="29" y="22" width="6.5" height="40" rx="2.6" fill="url(#fm-wood)" />
        <path d="M29.5 50 H35.5 M29.5 54 H35.5 M29.5 58 H35.5" stroke="#3b2414" strokeWidth="1.4" fill="none" />
        <rect x="17" y="5" width="30" height="19" rx="2" fill="url(#fm-iron)" />
        <rect x="13.5" y="7.5" width="5" height="14" rx="1.2" fill="#5f676b" />
        <rect x="45.5" y="7.5" width="5" height="14" rx="1.2" fill="#5f676b" />
        <path d="M21 10 H43" stroke="rgba(255,255,255,.45)" strokeWidth="1.4" fill="none" />
      </g>
    </g>
  ),
  apprentice: () => (
    <g {...line}>
      <path d="M24 12 C24 3 40 3 40 12" fill="none" strokeWidth="6.5" />
      <path d="M24 12 C24 3 40 3 40 12" fill="none" stroke="#7a4e2e" strokeWidth="3" />
      <path d="M12 29 L5 37 M52 29 L59 37" strokeWidth="6" fill="none" />
      <path d="M12 29 L5 37 M52 29 L59 37" stroke="#7a4e2e" strokeWidth="2.6" fill="none" />
      <path d="M22 11 L42 11 L43 25 C50 25 52 28 52 32 L50 56 C42 60 22 60 14 56 L12 32 C12 28 14 25 21 25 Z" fill="url(#fm-leather)" />
      <path d="M17 29 H47" stroke="#4a2c18" strokeWidth="1.4" strokeDasharray="2.5 2.5" fill="none" />
      <rect x="29.5" y="28" width="4.5" height="14" rx="1.5" fill="url(#fm-wood)" strokeWidth="1.8" />
      <rect x="25" y="24.5" width="13.5" height="6" rx="1.2" fill="url(#fm-iron)" strokeWidth="1.8" />
      <path d="M22 38 L42 38 L41 50 L23 50 Z" fill="#6d4528" />
      <path d="M24.5 40.5 H39.5" stroke="#a8764b" strokeWidth="1.2" strokeDasharray="2 2" fill="none" />
    </g>
  ),
  blacksmith: () => (
    <g {...line}>
      <circle cx="44" cy="18" r="15" fill="url(#fm-glow)" stroke="none" />
      <rect x="31" y="14.5" width="24" height="9" rx="2" transform="rotate(-36 43 19)" fill="url(#fm-hot)" />
      <path d="M8 57 L32 32 L37 20" strokeWidth="7.5" fill="none" />
      <path d="M17 60 L32 32 L45 24" strokeWidth="7.5" fill="none" />
      <path d="M8 57 L32 32 L37 20" stroke="#9aa2a6" strokeWidth="3.4" fill="none" />
      <path d="M17 60 L32 32 L45 24" stroke="#7d858a" strokeWidth="3.4" fill="none" />
      <circle cx="32" cy="32" r="4.2" fill="url(#fm-bronze)" strokeWidth="2" />
    </g>
  ),
  furnace: () => (
    <g {...line}>
      <rect x="27" y="2" width="10" height="10" fill="url(#fm-brick)" />
      <path d="M10 53 L10 32 C10 17 20 8 32 8 C44 8 54 17 54 32 L54 53 Z" fill="url(#fm-brick)" />
      <g stroke="#4a2414" strokeWidth="1.4" fill="none">
        <path d="M11 42 H53 M11.5 31 H52.5 M16 20 H48" />
        <path d="M18 42 V53 M46 42 V53 M15 31 V42 M49 31 V42 M24 20 V31 M40 20 V31 M32 8 V20" />
      </g>
      <path d="M21 53 L21 41 C21 34 26 30 32 30 C38 30 43 34 43 41 L43 53 Z" fill={OUT} />
      <path d="M24 53 C24 46 28 46 28 40 C31 44 33 42 32 35 C37 40 40 46 40 53 Z" fill="url(#fm-hot)" stroke="none" />
      <rect x="5" y="52" width="54" height="7" rx="2" fill="url(#fm-stone)" />
    </g>
  ),
  mechanicalHammer: () => (
    <g {...line}>
      <path d={gearPath(24, 40, 19, 14.5, 9)} fill="url(#fm-bronze)" />
      <circle cx="24" cy="40" r="6" fill="#5a3d22" />
      <circle cx="24" cy="40" r="2" fill={OUT} stroke="none" />
      <g transform="rotate(40 42 24)">
        <rect x="39" y="20" width="6" height="30" rx="2" fill="url(#fm-wood)" />
        <rect x="28" y="8" width="28" height="13" rx="2" fill="url(#fm-iron)" />
        <path d="M32 12 H52" stroke="rgba(255,255,255,.45)" strokeWidth="1.3" fill="none" />
      </g>
    </g>
  ),
  workshop: () => (
    <g {...line}>
      <circle cx="51" cy="9" r="5" fill="#8d8579" opacity=".75" stroke="none" />
      <circle cx="44" cy="5" r="3.5" fill="#8d8579" opacity=".55" stroke="none" />
      <rect x="46" y="12" width="8" height="18" fill="url(#fm-brick)" />
      <rect x="7" y="31" width="50" height="25" fill="url(#fm-stone)" />
      <path d="M5 32 L19 19 L19 32 L33 19 L33 32 L47 19 L47 32 L59 32" fill="#6b321e" />
      <path d="M5 32 L19 19 L19 32 Z M19 32 L33 19 L33 32 Z M33 32 L47 19 L47 32 Z" fill="#7c3a22" />
      <rect x="12" y="37" width="9" height="8" rx="1" fill="url(#fm-hot)" strokeWidth="2" />
      <rect x="43" y="37" width="9" height="8" rx="1" fill="url(#fm-hot)" strokeWidth="2" />
      <path d="M27 56 L27 44 C27 41 37 41 37 44 L37 56 Z" fill="url(#fm-wood)" strokeWidth="2" />
      <path d="M4 56 H60" strokeWidth="2.4" />
    </g>
  ),
  masterHammer: () => (
    <>
      <g transform="rotate(-38 32 32)" {...line}>
        <rect x="28.5" y="24" width="7" height="33" rx="2.6" fill="url(#fm-wood)" />
        <path d="M29 46 H35 M29 50 H35" stroke="#3b2414" strokeWidth="1.4" fill="none" />
        <circle cx="32" cy="58" r="4.2" fill="url(#fm-gold)" />
        <rect x="10" y="8" width="44" height="17" rx="3" fill="url(#fm-steel)" />
        <rect x="19" y="8" width="4.5" height="17" fill="url(#fm-gold)" strokeWidth="1.6" />
        <rect x="40.5" y="8" width="4.5" height="17" fill="url(#fm-gold)" strokeWidth="1.6" />
        <circle cx="32" cy="16.5" r="3.4" fill="#b8433a" strokeWidth="1.6" />
        <circle cx="31" cy="15.4" r="1" fill="#f3b5a8" stroke="none" />
      </g>
      <Sparkle x={51} y={46} r={6} />
    </>
  ),
  golem: () => (
    <g {...line}>
      <path d="M5 61 L10 47 L22 43 L42 43 L54 47 L59 61 Z" fill="url(#fm-stone)" />
      <circle cx="32" cy="53" r="9" fill="url(#fm-glow)" stroke="none" />
      <circle cx="32" cy="53" r="4.5" fill="url(#fm-hot)" />
      <path d="M16 14 L24 6 L40 6 L48 14 L50 31 L44 42 L20 42 L14 31 Z" fill="url(#fm-stone)" />
      <path d="M17 21 L47 21 L45 26 L19 26 Z" fill="#3b3631" stroke="none" />
      <rect x="21" y="26" width="8" height="4.5" rx="1" fill="url(#fm-hot)" strokeWidth="1.6" />
      <rect x="35" y="26" width="8" height="4.5" rx="1" fill="url(#fm-hot)" strokeWidth="1.6" />
      <path d="M25 36 L29 38.5 L32 36 L35 38.5 L39 36" stroke="#ffb347" strokeWidth="2" fill="none" />
      <path d="M38 7 L35 13 L38 17 M15 49 L20 52" stroke="#2a2622" strokeWidth="1.4" fill="none" />
    </g>
  ),
  enchantedForge: () => (
    <g {...line}>
      <circle cx="32" cy="34" r="27" fill="url(#fm-arcane)" stroke="none" />
      <path d="M10 53 L10 34 C10 20 20 12 32 12 C44 12 54 20 54 34 L54 53 Z" fill="url(#fm-stone)" />
      <path d="M21 53 L21 42 C21 35 26 32 32 32 C38 32 43 35 43 42 L43 53 Z" fill={OUT} />
      <path d="M24 53 C24 46 28 47 28 41 C31 45 33 43 32 36 C37 41 40 47 40 53 Z" fill="url(#fm-arcaneFire)" stroke="none" />
      <path
        d="M15 27 L18 23 L21 27 M27 18 L29 14 L31 18 M33 18 L35 14 L37 18 M43 27 L46 23 L49 27"
        stroke="#f0c35e"
        strokeWidth="2"
        fill="none"
      />
      <path d="M32 2 L37 8 L32 14 L27 8 Z" fill="#cfe9e6" strokeWidth="1.8" />
      <rect x="5" y="52" width="54" height="7" rx="2" fill="url(#fm-iron)" />
    </g>
  ),
  dwarvenFoundry: () => (
    <g {...line}>
      <path d="M3 59 L19 23 L27 32 L37 10 L61 59 Z" fill="url(#fm-stone)" />
      <path d="M37 10 L31.5 22 L36 20.5 L39.5 25 L42 21.5 Z" fill="#e6ecef" stroke="none" opacity=".8" />
      <path d="M17 59 L17 41 L47 41 L47 59" fill="url(#fm-bronze)" />
      <path d="M22 59 L22 47 C22 41 27 38 32 38 C37 38 42 41 42 47 L42 59 Z" fill={OUT} />
      <path d="M25 59 C25 53 29 53 29 47 C32 51 34 49 33 43 C38 47 39 53 39 59 Z" fill="url(#fm-hot)" stroke="none" />
      <path d="M20 37 L23 33 L26 37 M38 37 L41 33 L44 37" stroke="#f0c35e" strokeWidth="2" fill="none" />
    </g>
  ),
  volcanicForge: () => (
    <g {...line}>
      <circle cx="39" cy="8" r="5" fill="#8d8579" opacity=".7" stroke="none" />
      <circle cx="47" cy="4.5" r="3.5" fill="#8d8579" opacity=".5" stroke="none" />
      <path d="M3 59 L22 19 L42 19 L61 59 Z" fill="url(#fm-basalt)" />
      <path d="M22 19 L42 19 L38.5 24 L25.5 24 Z" fill="url(#fm-hot)" />
      <path d="M31 24 C29 31 35 35 31 42 C28 47 33 50 32 54" stroke="#e2621f" strokeWidth="5" fill="none" />
      <path d="M31 24 C29 31 35 35 31 42 C28 47 33 50 32 54" stroke="#ffd27a" strokeWidth="1.8" fill="none" />
      <rect x="17" y="51" width="30" height="9" rx="2" fill="url(#fm-iron)" />
      <path d="M21 54 H43" stroke="#ffb347" strokeWidth="1.6" fill="none" />
    </g>
  ),
  titanAnvil: () => (
    <>
      <circle cx="33" cy="36" r="27" fill="url(#fm-glow)" />
      <g {...line} fill="none" stroke="#5f676b" strokeWidth="2.2">
        <ellipse cx="9" cy="7" rx="2.6" ry="4" />
        <ellipse cx="9" cy="15" rx="1.4" ry="4" stroke="#7d858a" />
        <ellipse cx="9" cy="23" rx="2.6" ry="4" />
        <ellipse cx="55" cy="7" rx="2.6" ry="4" />
        <ellipse cx="55" cy="15" rx="1.4" ry="4" stroke="#7d858a" />
        <ellipse cx="55" cy="23" rx="2.6" ry="4" />
      </g>
      <MiniAnvil y={6} />
      <path d="M9 27 L14 31 M55 27 L52 30" stroke={OUT} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M33 39 L30 44 L34 48 L31 54"
        stroke="#ffb347"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity=".55"
      />
      <path d="M33 39 L30 44 L34 48 L31 54" stroke="#fff1b0" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  dragonCrucible: () => (
    <g {...line}>
      <circle cx="16" cy="20" r="15" fill="url(#fm-glow)" stroke="none" />
      <path d="M2 11 C14 9 23 17 27 29 C20 24 12 23 3 25 C9 21 8 16 2 11 Z" fill="url(#fm-hot)" />
      <path d="M48 26 L54 10 L57 26 Z" fill="url(#fm-dragon)" />
      <path d="M14 31 L50 31 L46 52 C40 58 24 58 18 52 Z" fill="url(#fm-dragon)" />
      <path d="M19 39 q4 4 8 0 q4 4 8 0 q4 4 8 0 M21 46 q4 4 8 0 q4 4 8 0 q3 3 6 0" stroke="#4f1712" strokeWidth="1.4" fill="none" />
      <ellipse cx="32" cy="31" rx="18" ry="4.5" fill="url(#fm-hot)" />
      <path d="M21 54 L17 61 M43 54 L47 61" strokeWidth="3.4" fill="none" />
    </g>
  ),
  celestialFoundry: () => (
    <>
      <circle cx="36" cy="24" r="22" fill="url(#fm-arcane)" />
      <g {...line}>
        <path d="M4 4 L25 17" stroke="#cfe9e6" strokeWidth="3.6" fill="none" opacity=".7" />
        <path d="M10 2 L27 13" stroke="#cfe9e6" strokeWidth="1.6" fill="none" opacity=".5" />
        <path d={starPath(37, 24, 15, 6.5, 5)} fill="url(#fm-gold)" />
        <circle cx="37" cy="25" r="3.5" fill="#fff6d6" stroke="none" />
        <path d="M12 60 L52 60 L48 49 L16 49 Z" fill="url(#fm-steel)" />
        <path d="M19 53 H45" stroke="#8fb6c9" strokeWidth="1.6" fill="none" />
      </g>
      <Sparkle x={12} y={36} r={4} />
      <Sparkle x={57} y={44} r={3} />
    </>
  ),
  steelHammer: () => <Hammer />,
  doubleHammer: () => (
    <>
      <g transform="translate(32 32) scale(0.86) scale(-1 1) translate(-32 -32)">
        <Hammer head="url(#fm-iron)" face="#5f676b" />
      </g>
      <g transform="translate(32 32) scale(0.86) translate(-32 -32)">
        <Hammer />
      </g>
    </>
  ),
  scroll: () => (
    <g {...line}>
      <rect x="14" y="12" width="36" height="40" fill="url(#fm-parch)" />
      <g stroke="#8a6a3e" strokeWidth="1.6" fill="none">
        <path d="M20 21 H44 M20 27 H44 M20 33 H33" />
      </g>
      <g transform="rotate(-40 40 41)">
        <rect x="38.5" y="36" width="3" height="12" rx="1" fill="#6c4227" strokeWidth="1.4" />
        <rect x="34" y="33" width="12" height="5" rx="1" fill="#7d858a" strokeWidth="1.4" />
      </g>
      <rect x="9" y="7" width="46" height="9" rx="4.5" fill="#d8bf8a" />
      <rect x="9" y="48" width="46" height="9" rx="4.5" fill="#d8bf8a" />
      <path d="M13 11.5 H51 M13 52.5 H51" stroke="rgba(255,255,255,.45)" strokeWidth="1.2" fill="none" />
    </g>
  ),
  bellows: () => (
    <g {...line}>
      <rect x="29" y="44" width="6" height="17" rx="1.2" fill="url(#fm-bronze)" />
      <path d="M11 13 C9 28 18 42 30 46 L34 46 C46 42 55 28 53 13 Z" fill="url(#fm-leather)" />
      <path d="M15 15 C17 26 22 33 30 38 M49 15 C47 26 42 33 34 38" stroke="#4a2c18" strokeWidth="1.3" fill="none" />
      <path d="M16 9 L48 9 C51 22 45 34 34 40 L30 40 C19 34 13 22 16 9 Z" fill="url(#fm-wood)" />
      <rect x="18" y="2" width="6" height="10" rx="2" fill="url(#fm-wood)" />
      <rect x="40" y="2" width="6" height="10" rx="2" fill="url(#fm-wood)" />
      <circle cx="32" cy="21" r="5.5" fill="url(#fm-bronze)" strokeWidth="2" />
      <circle cx="21" cy="14" r="1.6" fill="#e2ad73" stroke="none" />
      <circle cx="43" cy="14" r="1.6" fill="#e2ad73" stroke="none" />
      <circle cx="32" cy="33" r="1.6" fill="#e2ad73" stroke="none" />
    </g>
  ),
  medal: () => (
    <g {...line}>
      <path d="M19 3 L30 3 L37 27 L27 30 Z" fill="#8a2f22" />
      <path d="M45 3 L34 3 L27 27 L37 30 Z" fill="#a8392a" />
      <circle cx="32" cy="41" r="17" fill="url(#fm-gold)" />
      <circle cx="32" cy="41" r="12" fill="none" stroke="#8e6323" strokeWidth="1.6" />
      <path d={starPath(32, 41, 8, 3.4, 5)} fill="#fff0b8" stroke="#8e6323" strokeWidth="1.3" />
    </g>
  ),
  runicAnvil: () => (
    <>
      <circle cx="33" cy="30" r="22" fill="url(#fm-goldglow)" />
      <MiniAnvil y={4} />
      <path
        d="M27 31 L30 28 L33 31 L36 28 L39 31 L42 28 L45 31"
        stroke="#ffb347"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity=".45"
      />
      <path
        d="M27 31 L30 28 L33 31 L36 28 L39 31 L42 28 L45 31"
        stroke="#ffe39a"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Sparkle x={14} y={12} r={6} />
    </>
  ),
  resonanceEmber: () => <Resonance color="#e8702a" />,
  resonanceMolten: () => <Resonance color="#ffb347" />,
  resonanceStar: () => <Resonance color="#f3e6c4" star />,
  spark: () => (
    <g {...line}>
      <circle cx="32" cy="32" r="26" fill="url(#fm-glow)" stroke="none" />
      <path d={starPath(32, 32, 26, 8, 8, -Math.PI / 2)} fill="url(#fm-hot)" strokeWidth="2" />
      <circle cx="32" cy="32" r="5" fill="#fff6d6" stroke="none" />
    </g>
  ),
  flame: () => (
    <g {...line}>
      <circle cx="32" cy="38" r="26" fill="url(#fm-glow)" stroke="none" />
      <path d="M32 4 C36 16 48 20 48 36 C48 48 40 58 32 58 C24 58 16 48 16 36 C16 28 22 24 24 16 C27 22 30 22 32 4 Z" fill="url(#fm-hot)" />
      <path d="M32 27 C34 35 40 37 40 45 C40 51 36 54 32 54 C28 54 24 51 24 45 C24 41 28 39 32 27 Z" fill="#fff1b0" stroke="none" />
    </g>
  ),
  hammerOfDestiny: () => (
    <>
      <circle cx="32" cy="32" r="30" fill="url(#fm-goldglow)" />
      {ICONS.masterHammer()}
      <Sparkle x={12} y={44} r={5} />
    </>
  ),
  goldCoin: () => (
    <g {...line}>
      <ellipse cx="33" cy="54" rx="20" ry="4" fill="rgba(0,0,0,.35)" stroke="none" />
      <ellipse cx="32" cy="36" rx="22" ry="20" fill="#8e6323" />
      <ellipse cx="32" cy="32" rx="22" ry="20" fill="url(#fm-gold)" />
      <ellipse cx="32" cy="32" rx="15.5" ry="14" fill="none" stroke="#a87a2c" strokeWidth="2" />
      <path
        d="M20 30 C23 28 26 28 27 28 L44 28 L44 31 C42 31 40 31.5 38.5 32.5 C37.5 33.3 37.6 34.6 38 35.4 L39.6 37 C40.6 37.4 41.3 37.8 41.6 38.8 L41.6 40 L26.4 40 L26.4 38.8 C26.7 37.8 27.4 37.4 28.4 37 L30 35.4 C30.4 34.6 30.2 33.4 29.2 32.6 C27 31.5 23.5 31 20 30 Z"
        fill="#9a6c22"
        stroke="#6e4a14"
        strokeWidth="1.2"
      />
      <path d="M17 24 C20 17 26 14 32 14" stroke="rgba(255,250,220,.75)" strokeWidth="2" fill="none" />
    </g>
  ),
  anvil: () => (
    <>
      <MiniAnvil y={4} />
      <path d="M25 26 L55 26" stroke="rgba(255,255,255,.35)" strokeWidth="1.4" />
    </>
  ),
  // v0.5.2 workshop: armory tools
  shopSign: () => (
    <>
      <g {...line}>
        <path d="M7 5 V20" strokeWidth="3.4" fill="none" />
        <path d="M7 9 H58" strokeWidth="3.4" fill="none" />
        <path d="M7 17 C15 16 20 13 24 9" fill="none" strokeWidth="2" />
        <path d="M19 9 V22 M47 9 V22" strokeWidth="1.8" fill="none" />
        <path d="M11 22 H55 V51 C55 54 53 56 50 56 H16 C13 56 11 54 11 51 Z" fill="url(#fm-wood)" />
        <path d="M15 26 H51 V52 H15 Z" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="1.2" />
      </g>
      <path
        d="M20 33 H46 C46 37 42 40 37 40 V44 H41 V48 H25 V44 H29 V40 C24 40 20 37 20 33 Z"
        fill="url(#fm-gold)"
        stroke={OUT}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Sparkle x={49} y={30} r={2.6} />
    </>
  ),
  displayRack: () => (
    <>
      <g {...line}>
        <path d="M10 58 V16 M54 58 V16" strokeWidth="3.4" fill="none" />
        <path d="M7 16 H57 V21 H7 Z" fill="url(#fm-wood)" />
        <path d="M7 50 H57 V55 H7 Z" fill="url(#fm-wood)" />
        <path d="M20 46 V10 L22 6 L24 10 V46 Z" fill="url(#fm-steel)" />
        <path d="M16 46 H28" strokeWidth="3" />
        <path d="M34 46 V12 L36 8 L38 12 V46 Z" fill="url(#fm-steel)" />
        <path d="M30 46 H42" strokeWidth="3" />
        <path d="M46 46 V24 C46 18 52 18 52 24 V46" fill="url(#fm-iron)" />
        <path d="M49 14 V46" strokeWidth="2" />
      </g>
      <Sparkle x={23} y={20} r={2.6} />
    </>
  ),
  coinMold: () => (
    <>
      <circle cx="32" cy="34" r="25" fill="url(#fm-goldglow)" />
      <g {...line}>
        <path d="M6 30 L32 18 L58 30 L32 42 Z" fill="url(#fm-bronze)" />
        <path d="M6 30 V38 L32 50 V42 Z" fill="#6e4a28" />
        <path d="M58 30 V38 L32 50 V42 Z" fill="#4f341c" />
        <ellipse cx="22" cy="30" rx="6" ry="3" fill="url(#fm-hot)" strokeWidth="1.6" />
        <ellipse cx="32" cy="25" rx="6" ry="3" fill="#3a2614" strokeWidth="1.6" />
        <ellipse cx="42" cy="30" rx="6" ry="3" fill="url(#fm-hot)" strokeWidth="1.6" />
        <ellipse cx="32" cy="35" rx="6" ry="3" fill="#3a2614" strokeWidth="1.6" />
        <ellipse cx="46" cy="14" rx="7" ry="7" fill="url(#fm-gold)" />
        <path d="M46 10 V18" strokeWidth="1.6" />
      </g>
      <Sparkle x={54} y={8} r={3} />
    </>
  ),
  // v0.5 legacy: Legendary Ember, Old Tom's lantern, the heirs' Phoenix Hearth
  ember: () => (
    <>
      <circle cx="32" cy="40" r="26" fill="url(#fm-glow)" />
      <g {...line}>
        <path d="M28 29 C27 21 31 18 31 10 C37 15 42 21 39 29 Z" fill="url(#fm-hot)" />
        <path d="M9 47 L15 33 L27 27 L42 28 L53 36 L55 48 L45 57 L23 58 L12 54 Z" fill="url(#fm-basalt)" />
        <path d="M27 38 L42 28 L45 45 L31 57 Z" fill="url(#fm-ember)" />
        <path d="M15 33 L27 38 L12 54 Z" fill="#8a3414" />
        <path d="M45 45 L53 36 L55 48 Z" fill="#b8481a" />
        <path d="M29 41 L34 47 L32 53 M37 35 L40 43" stroke="#fff1b0" strokeWidth="1.6" fill="none" />
      </g>
      <Sparkle x={51} y={20} r={3.6} />
      <Sparkle x={14} y={24} r={2.8} />
    </>
  ),
  lantern: () => (
    <>
      <circle cx="32" cy="36" r="25" fill="url(#fm-glow)" />
      <g {...line}>
        <path d="M26 11 C26 4 38 4 38 11" fill="none" strokeWidth="3" />
        <path d="M21 17 L43 17 L39 11 L25 11 Z" fill="url(#fm-iron)" />
        <path d="M22 17 L42 17 L40 50 L24 50 Z" fill="#3a2a1c" />
        <path d="M26 21 L38 21 L37 46 L27 46 Z" fill="url(#fm-hot)" />
        <path d="M32 25 C34 31 36 33 35 38 C34 42 30 42 29 38 C28 34 31 32 32 25 Z" fill="#fff1b0" stroke="none" />
        <path d="M32 17 V50" strokeWidth="1.8" />
        <path d="M20 50 L44 50 L42 57 L22 57 Z" fill="url(#fm-iron)" />
      </g>
    </>
  ),
  phoenixHearth: () => (
    <>
      <circle cx="32" cy="30" r="29" fill="url(#fm-glow)" />
      <g {...line}>
        <path d="M31 40 C24 33 13 33 4 17 C13 22 19 22 24 26 C21 20 20 14 21 8 C27 16 29 24 31 31 Z" fill="url(#fm-hot)" />
        <path d="M33 40 C40 33 51 33 60 17 C51 22 45 22 40 26 C43 20 44 14 43 8 C37 16 35 24 33 31 Z" fill="url(#fm-hot)" />
        <path d="M32 53 C27 49 26 42 28 36 C29 31 30 27 30 23 C30 19 34 19 34 23 C34 27 35 31 36 36 C38 42 37 49 32 53 Z" fill="#ffe08a" />
        <circle cx="32" cy="18" r="4.2" fill="#ffe08a" />
        <path d="M29 14 C29 10 31 8 32 5 C33 8 35 10 35 14" fill="url(#fm-hot)" />
        <path d="M6 61 V50 H58 V61 Z" fill="url(#fm-stone)" />
        <path d="M18 61 V54 H46 V61 Z" fill="#2a1710" />
        <path d="M25 61 C27 57 30 56 32 53 C34 56 37 57 39 61 Z" fill="url(#fm-hot)" />
      </g>
      <Sparkle x={12} y={40} r={2.6} />
      <Sparkle x={53} y={42} r={2.6} />
    </>
  ),
  tongs: () => ICONS.blacksmith(),
  // v0.12: grandfather's mine.
  // A miner's pick: a curved iron head pointed at both ends, the haft through its middle.
  pickaxe: () => (
    <g transform="rotate(38 32 32)" {...line}>
      <path d="M32 17 V59" stroke={OUT} strokeWidth="8" />
      <path d="M32 17 V59" stroke="url(#fm-wood)" strokeWidth="4.6" />
      <rect x="28.7" y="45" width="6.6" height="12" rx="1.5" fill="url(#fm-leather)" />
      <path d="M7 19 Q32 -7 57 19 Q32 5 7 19 Z" fill="url(#fm-iron)" />
      <path d="M18 11.4 Q32 2.6 46 11.4" stroke="rgba(255,255,255,.55)" strokeWidth="1.4" fill="none" />
      <rect x="27.5" y="7.5" width="9" height="10" rx="2" fill="url(#fm-bronze)" />
    </g>
  ),
  minecart: () => (
    <g {...line}>
      <path d="M10 26 H54 L48 48 H16 Z" fill="url(#fm-wood)" />
      <path d="M14 34 H50 M15 41 H49" stroke="#46291a" strokeWidth="1.6" />
      <path d="M17 26 L22 15 L31 20 L37 12 L45 18 L48 26 Z" fill="url(#fm-stone)" />
      <path d="M26 20 L30 17 M39 16 L42 19" stroke="#d07a46" strokeWidth="2.4" />
      <circle cx="22" cy="51" r="5.5" fill="url(#fm-iron)" />
      <circle cx="42" cy="51" r="5.5" fill="url(#fm-iron)" />
      <path d="M6 58 H58" stroke={OUT} strokeWidth="2.6" />
    </g>
  ),
  lift: () => (
    <g {...line}>
      <path d="M32 3 V15" stroke={OUT} strokeWidth="2.6" />
      <circle cx="32" cy="5" r="4" fill="url(#fm-bronze)" />
      <rect x="14" y="15" width="36" height="42" rx="3" fill="url(#fm-wood)" />
      <path d="M14 27 H50 M14 45 H50 M23 15 V57 M41 15 V57" stroke="#46291a" strokeWidth="1.8" />
      <rect x="21" y="34" width="22" height="14" rx="2" fill="url(#fm-stone)" />
      <path d="M26 38 L30 36 M36 41 L39 39" stroke="#d07a46" strokeWidth="2.2" />
    </g>
  ),
  sword: () => (
    <g transform="rotate(45 32 32)" {...line}>
      <path d="M32 2 L37 10 V42 H27 V10 Z" fill="url(#fm-steel)" />
      <path d="M32 9 V40" stroke="rgba(255,255,255,.6)" strokeWidth="1.4" />
      <rect x="18" y="41" width="28" height="6" rx="2" fill="url(#fm-bronze)" />
      <rect x="29" y="47" width="6" height="11" rx="1.5" fill="url(#fm-leather)" />
      <circle cx="32" cy="60" r="3.6" fill="url(#fm-gold)" />
    </g>
  ),
  dagger: () => (
    <g transform="rotate(45 32 32)" {...line}>
      <path d="M32 12 L37 19 V40 H27 V19 Z" fill="url(#fm-steel)" />
      <path d="M32 18 V38" stroke="rgba(255,255,255,.6)" strokeWidth="1.4" />
      <path d="M20 40 H44 L42 45 H22 Z" fill="url(#fm-iron)" />
      <rect x="29" y="45" width="6" height="10" rx="1.5" fill="url(#fm-wood)" />
      <circle cx="32" cy="57" r="3.2" fill="url(#fm-iron)" />
    </g>
  ),
  shield: () => (
    <g {...line}>
      <path d="M32 5 C42 5 51 9 51 9 C51 33 44 49 32 59 C20 49 13 33 13 9 C13 9 22 5 32 5 Z" fill="url(#fm-bronze)" />
      <path d="M32 10 C40 10 46 13 46 13 C46 32 40 45 32 53 C24 45 18 32 18 13 C18 13 24 10 32 10 Z" fill="#7a2e22" strokeWidth="1.8" />
      <path d="M32 12 V51 M19 25 H45" stroke="#e2ad73" strokeWidth="4" />
    </g>
  ),
  axe: () => (
    <g transform="rotate(25 32 32)" {...line}>
      <rect x="29.5" y="8" width="5.5" height="52" rx="2.2" fill="url(#fm-wood)" />
      <path d="M35 12 C47 7 56 14 56 28 C47 25 41 27 35 32 Z" fill="url(#fm-steel)" />
      <path d="M50 12 C54 17 55 22 55 27" stroke="rgba(255,255,255,.7)" strokeWidth="1.6" fill="none" />
      <path d="M29.5 16 L21 20 L29.5 25 Z" fill="url(#fm-iron)" />
    </g>
  ),
  helmet: () => (
    <g {...line}>
      <path d="M32 6 C36 2 42 3 43 8" stroke="#a8392a" strokeWidth="4" fill="none" />
      <path d="M13 42 C13 22 21 10 32 10 C43 10 51 22 51 42 L51 52 L13 52 Z" fill="url(#fm-steel)" />
      <rect x="17" y="31" width="30" height="5" rx="1.5" fill="#1a110b" stroke="none" />
      <rect x="29.5" y="31" width="5" height="19" fill="url(#fm-iron)" strokeWidth="1.6" />
      <path d="M13 46 H51" strokeWidth="2" />
      <path d="M20 20 C23 15 27 13 31 13" stroke="rgba(255,255,255,.7)" strokeWidth="1.8" fill="none" />
    </g>
  ),
  armor: () => (
    <g {...line}>
      <path d="M16 13 L26 9 C28 15 36 15 38 9 L48 13 L53 24 L46 28 L46 52 C40 57 24 57 18 52 L18 28 L11 24 Z" fill="url(#fm-steel)" />
      <path d="M32 17 V53 M18 34 C24 37 40 37 46 34" stroke="#5b666d" strokeWidth="1.8" fill="none" />
      <path d="M22 18 C24 22 26 24 29 25" stroke="rgba(255,255,255,.7)" strokeWidth="1.8" fill="none" />
    </g>
  ),
  ring: () => (
    <g {...line}>
      <ellipse cx="32" cy="40" rx="16" ry="14" fill="none" strokeWidth="9" />
      <ellipse cx="32" cy="40" rx="16" ry="14" fill="none" stroke="url(#fm-gold)" strokeWidth="5" />
      <path d="M32 12 L41 21 L32 30 L23 21 Z" fill="#b8433a" strokeWidth="2" />
      <path d="M27 20 L32 15 L35 18" stroke="#f3b5a8" strokeWidth="1.4" fill="none" />
      <Sparkle x={48} y={13} r={5} />
    </g>
  ),
  relic: () => (
    <g {...line}>
      <circle cx="32" cy="22" r="20" fill="url(#fm-arcane)" stroke="none" />
      <path d="M17 10 H47 C47 27 41 33 32 33 C23 33 17 27 17 10 Z" fill="url(#fm-gold)" />
      <circle cx="32" cy="20" r="4" fill="#5fb3b0" strokeWidth="1.6" />
      <rect x="29" y="33" width="6" height="12" fill="url(#fm-gold)" strokeWidth="2" />
      <path d="M20 52 C20 46 44 46 44 52 Z" fill="url(#fm-gold)" />
    </g>
  ),
  // v0.7 relics
  relicCrown: () => (
    <g {...line}>
      <circle cx="32" cy="34" r="27" fill="url(#fm-goldglow)" stroke="none" />
      <path d="M10 44 L8 18 L20 30 L32 12 L44 30 L56 18 L54 44 Z" fill="url(#fm-gold)" />
      <rect x="9" y="43" width="46" height="10" rx="2" fill="url(#fm-gold)" />
      <circle cx="32" cy="48" r="3.4" fill="#b8433a" strokeWidth="1.4" />
      <circle cx="19" cy="48" r="2.6" fill="#3f7fb0" strokeWidth="1.3" />
      <circle cx="45" cy="48" r="2.6" fill="#3f7fb0" strokeWidth="1.3" />
      <circle cx="8" cy="17" r="2.4" fill="#fbe7a0" strokeWidth="1.2" />
      <circle cx="32" cy="11" r="2.8" fill="#fbe7a0" strokeWidth="1.2" />
      <circle cx="56" cy="17" r="2.4" fill="#fbe7a0" strokeWidth="1.2" />
      <path d="M14 40 L13 26 M50 40 L51 26" stroke="rgba(255,250,220,.6)" strokeWidth="1.3" fill="none" />
    </g>
  ),
  relicScale: () => (
    <g {...line}>
      <circle cx="32" cy="32" r="27" fill="url(#fm-glow)" stroke="none" opacity=".7" />
      <path d="M32 6 C46 14 54 28 50 42 C47 52 40 58 32 58 C24 58 17 52 14 42 C10 28 18 14 32 6 Z" fill="url(#fm-dragon)" />
      <path d="M32 14 C40 20 45 30 42 41 M32 14 C24 20 19 30 22 41 M32 14 V54" stroke="#4f1712" strokeWidth="1.6" fill="none" />
      <path d="M24 46 C28 50 36 50 40 46" stroke="#4f1712" strokeWidth="1.4" fill="none" />
      <path d="M22 18 C19 24 18 30 19 36" stroke="rgba(255,210,170,.7)" strokeWidth="2" fill="none" />
    </g>
  ),
  relicNail: () => (
    <>
      <circle cx="32" cy="32" r="28" fill="url(#fm-arcane)" />
      <g transform="rotate(35 32 32)" {...line}>
        <rect x="22" y="6" width="20" height="7" rx="2" fill="url(#fm-starmetal)" />
        <path d="M28 13 H36 L34.5 50 L32 58 L29.5 50 Z" fill="url(#fm-starmetal)" />
        <path d="M30.5 16 L30 48" stroke="rgba(200,200,255,.55)" strokeWidth="1.2" fill="none" />
      </g>
      <Sparkle x={47} y={15} r={6} />
      <Sparkle x={16} y={44} r={4} />
    </>
  ),
  relicPhial: () => (
    <g {...line}>
      <circle cx="32" cy="40" r="22" fill="url(#fm-arcane)" stroke="none" />
      <rect x="27" y="5" width="10" height="7" rx="1.5" fill="url(#fm-wood)" />
      <path d="M26 12 H38 V24 C46 28 51 34 51 42 C51 52 43 59 32 59 C21 59 13 52 13 42 C13 34 18 28 26 24 Z" fill="rgba(220,240,240,.35)" />
      <path
        d="M15.5 40 C22 37 27 43 32 41 C38 39 43 37 48.5 40 C48.5 51 41 56 32 56 C23 56 15.5 51 15.5 40 Z"
        fill="#6fd39a"
        stroke="none"
      />
      <circle cx="27" cy="48" r="2" fill="#d9ffe8" stroke="none" />
      <circle cx="35" cy="45" r="1.4" fill="#d9ffe8" stroke="none" />
      <path d="M19 33 C17 37 17 41 18 44" stroke="rgba(255,255,255,.75)" strokeWidth="1.8" fill="none" />
    </g>
  ),
  relicRunestone: () => (
    <g {...line}>
      <circle cx="32" cy="32" r="26" fill="url(#fm-arcane)" stroke="none" />
      <path d="M17 58 L13 22 C13 12 22 6 32 6 C42 6 51 12 51 22 L47 58 Z" fill="url(#fm-stone)" />
      <path d="M26 18 V44 M26 22 L36 16 M26 30 L37 36 M38 28 V50" stroke="#9fe6e0" strokeWidth="3.4" fill="none" opacity=".5" />
      <path d="M26 18 V44 M26 22 L36 16 M26 30 L37 36 M38 28 V50" stroke="#e8fffb" strokeWidth="1.6" fill="none" />
      <path d="M17 24 C17 16 22 11 29 10" stroke="rgba(255,255,255,.35)" strokeWidth="1.6" fill="none" />
    </g>
  ),
  relicCoal: () => (
    <g {...line}>
      <circle cx="32" cy="38" r="26" fill="url(#fm-glow)" stroke="none" />
      <path d="M12 44 L16 26 L30 16 L46 20 L54 34 L48 52 L28 56 Z" fill="#2c2420" />
      <path
        d="M18 30 L27 34 L24 45 M27 34 L40 30 L45 40 M40 30 L38 21 M24 45 L36 50"
        stroke="#ffb347"
        strokeWidth="3.6"
        fill="none"
        opacity=".45"
      />
      <path d="M18 30 L27 34 L24 45 M27 34 L40 30 L45 40 M40 30 L38 21 M24 45 L36 50" stroke="#ffe08a" strokeWidth="1.5" fill="none" />
      <path d="M17 28 L29 19" stroke="rgba(255,255,255,.25)" strokeWidth="1.4" fill="none" />
    </g>
  ),
  seal: () => (
    <g {...line}>
      <path d="M10 10 H50 L54 50 H14 Z" fill="url(#fm-parch)" />
      <path d="M18 18 H44 M19 25 H44 M20 32 H34" stroke="#8a6a3e" strokeWidth="1.6" fill="none" />
      <path d="M38 44 L34 60 L40 55 L44 61 L46 46 Z" fill="#8a2f22" strokeWidth="1.8" />
      <circle cx="42" cy="42" r="10" fill="#a8392a" />
      <circle cx="42" cy="42" r="6.5" fill="none" stroke="#d9705f" strokeWidth="1.5" />
      <path d="M38 44 L39 39 L42 42 L45 39 L46 44 Z" fill="#f0b9a8" stroke="none" />
    </g>
  ),
  lock: () => (
    <g {...line}>
      <path d="M22 30 L22 22 C22 13 42 13 42 22 L42 30" fill="none" strokeWidth="8" />
      <path d="M22 30 L22 22 C22 13 42 13 42 22 L42 30" fill="none" stroke="#7d858a" strokeWidth="3.6" />
      <rect x="15" y="28" width="34" height="26" rx="4" fill="url(#fm-bronze)" />
      <circle cx="32" cy="39" r="3.6" fill={OUT} stroke="none" />
      <rect x="30.5" y="40" width="3" height="8" rx="1" fill={OUT} stroke="none" />
    </g>
  ),
}

function Resonance({ color, star = false }: { color: string; star?: boolean }) {
  return (
    <g {...line}>
      <path d="M13 18 A22 22 0 0 0 13 46 M51 18 A22 22 0 0 1 51 46" stroke={color} strokeWidth="3" fill="none" />
      <path d="M6 11 A31 31 0 0 0 6 53 M58 11 A31 31 0 0 1 58 53" stroke={color} strokeWidth="2.2" fill="none" opacity=".65" />
      <rect x="29" y="30" width="6" height="26" rx="2" fill="url(#fm-wood)" />
      <rect x="20" y="16" width="24" height="15" rx="2.5" fill="url(#fm-iron)" />
      <path d="M23 20 H41" stroke="rgba(255,255,255,.5)" strokeWidth="1.3" fill="none" />
      {star && <Sparkle x={32} y={8} r={6} />}
    </g>
  )
}

interface IconProps {
  id: IconId
  size?: number
  className?: string
  title?: string
}

export function Icon({ id, size = 48, className, title }: IconProps) {
  const render = ICONS[id] ?? ICONS.iron
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      {render()}
    </svg>
  )
}

/** Gradients shared by every icon. Render once, near the root. */
export function IconDefs() {
  const lg = (id: string, stops: string[]) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map((c, i) => (
        <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
      ))}
    </linearGradient>
  )
  const rg = (id: string, inner: string, outer: string) => (
    <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stopColor={inner} />
      <stop offset="1" stopColor={outer} />
    </radialGradient>
  )
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {lg('fm-iron', ['#a9b1b5', '#6c7478', '#454c50'])}
        {lg('fm-steel', ['#e6ecef', '#a5b2ba', '#66737b'])}
        {lg('fm-copper', ['#e8955c', '#b9643a', '#83411f'])}
        {lg('fm-gold', ['#fbe7a0', '#dcab4e', '#96681f'])}
        {lg('fm-bronze', ['#e2ad73', '#a37443', '#5f3f22'])}
        {lg('fm-wood', ['#9a653d', '#6c4227', '#46291a'])}
        {lg('fm-leather', ['#a8764b', '#83552f', '#5e3a20'])}
        {lg('fm-stone', ['#9d9487', '#6c655b', '#46413b'])}
        {lg('fm-brick', ['#a95a37', '#7c3a22', '#57261a'])}
        {lg('fm-crystal', ['#e6f3f1', '#93c6c8', '#4a7f8a'])}
        {lg('fm-ironIngot', ['#868c8f', '#575e62', '#363b3e'])}
        {lg('fm-mithril', ['#e2f4fb', '#a6d6ea', '#6aa5c2'])}
        {/* Steel's temper colours run along the bar, so these go left to right, in ingot coordinates */}
        <linearGradient id="fm-temperFront" gradientUnits="userSpaceOnUse" x1="8" y1="0" x2="54" y2="0">
          <stop offset="0" stopColor="#d9e2e8" />
          <stop offset=".3" stopColor="#c3ced6" />
          <stop offset=".44" stopColor="#e8c77a" />
          <stop offset=".56" stopColor="#c4864a" />
          <stop offset=".7" stopColor="#8f4c8c" />
          <stop offset=".85" stopColor="#3e5db0" />
          <stop offset="1" stopColor="#4f86c6" />
        </linearGradient>
        <linearGradient id="fm-temperTop" gradientUnits="userSpaceOnUse" x1="15" y1="0" x2="54" y2="0">
          <stop offset="0" stopColor="#f4f8fa" />
          <stop offset=".32" stopColor="#e6edf1" />
          <stop offset=".48" stopColor="#f6dc9a" />
          <stop offset=".6" stopColor="#dca36a" />
          <stop offset=".74" stopColor="#b075ac" />
          <stop offset=".9" stopColor="#6a86cf" />
          <stop offset="1" stopColor="#7fa8dc" />
        </linearGradient>
        <linearGradient id="fm-temperShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".28" />
        </linearGradient>
        {lg('fm-adamantite', ['#7fbf92', '#3f7f5a', '#1f4433'])}
        {lg('fm-starmetal', ['#5d5a99', '#33306a', '#1b1938'])}
        {lg('fm-basalt', ['#6b5550', '#3d2f2c', '#231b19'])}
        {lg('fm-dragon', ['#c0473a', '#8a2a22', '#4f1712'])}
        {lg('fm-parch', ['#f0e2bf', '#d4ba86'])}
        {lg('fm-hot', ['#fff4c4', '#ffbe55', '#e2621f'])}
        {lg('fm-ember', ['#ffd27a', '#e2621f', '#7a2410'])}
        {lg('fm-arcaneFire', ['#eefaf7', '#9fd6d2', '#3f8f96'])}
        {rg('fm-glow', 'rgba(255,186,90,.85)', 'rgba(255,120,40,0)')}
        {rg('fm-goldglow', 'rgba(255,224,140,.75)', 'rgba(255,200,90,0)')}
        {rg('fm-arcane', 'rgba(140,205,205,.55)', 'rgba(140,205,205,0)')}
        {rg('fm-mithrilGlow', 'rgba(140,225,245,.6)', 'rgba(140,225,245,0)')}
      </defs>
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Small interface glyphs (stroke icons, inherit currentColor)
// ---------------------------------------------------------------------------

export function UiGlyph({
  name,
  size = 20,
}: {
  name:
    | 'soundOn'
    | 'soundOff'
    | 'music'
    | 'musicOff'
    | 'check'
    | 'close'
    | 'cloud'
    | 'cloudOff'
    | 'vibrate'
    | 'vibrateOff'
    | 'save'
    | 'journal'
    | 'settings'
  size?: number
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (name) {
    case 'soundOn':
      return (
        <svg {...common}>
          <path d="M4 9.5 H8 L13 5 V19 L8 14.5 H4 Z" fill="currentColor" fillOpacity=".25" />
          <path d="M16.5 8.5 C18 10 18 14 16.5 15.5 M19 6 C22 9 22 15 19 18" />
        </svg>
      )
    case 'soundOff':
      return (
        <svg {...common}>
          <path d="M4 9.5 H8 L13 5 V19 L8 14.5 H4 Z" fill="currentColor" fillOpacity=".25" />
          <path d="M17 9.5 L22 14.5 M22 9.5 L17 14.5" />
        </svg>
      )
    case 'music':
      return (
        <svg {...common}>
          <path d="M9 17.5 V6 L19 4 V15.5" />
          <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" fillOpacity=".25" />
          <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" fillOpacity=".25" />
        </svg>
      )
    case 'musicOff':
      return (
        <svg {...common}>
          <path d="M9 17.5 V6 L19 4 V15.5" />
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="16.5" cy="15.5" r="2.5" />
          <path d="M4 4 L20 20" />
        </svg>
      )
    case 'check':
      return (
        <svg {...common}>
          <path d="M5 12.5 L10 17 L19 7" />
        </svg>
      )
    case 'journal':
      // v0.10: a bound book with a bookmark: help, stats and the lineage.
      return (
        <svg {...common}>
          <path d="M5 4.5 A1.5 1.5 0 0 1 6.5 3 H19 V18 H6.5 A1.5 1.5 0 0 0 5 19.5 Z" fill="currentColor" fillOpacity=".25" />
          <path d="M5 19.5 A1.5 1.5 0 0 0 6.5 21 H19 V18" />
          <path d="M14 3 V9.5 L15.75 8.2 L17.5 9.5 V3" />
        </svg>
      )
    case 'close':
      return (
        <svg {...common}>
          <path d="M6 6 L18 18 M18 6 L6 18" />
        </svg>
      )
    case 'cloud':
      return (
        <svg {...common}>
          <path d="M7 18 H17.5 A4 4 0 0 0 17.5 10 A6 6 0 0 0 6 11.5 A3.3 3.3 0 0 0 7 18 Z" fill="currentColor" fillOpacity=".2" />
        </svg>
      )
    case 'cloudOff':
      return (
        <svg {...common}>
          <path d="M7 18 H17.5 A4 4 0 0 0 17.5 10 A6 6 0 0 0 6 11.5 A3.3 3.3 0 0 0 7 18 Z" />
          <path d="M4 4 L20 20" />
        </svg>
      )
    case 'vibrate':
      return (
        <svg {...common}>
          <rect x="8" y="4" width="8" height="16" rx="1.6" fill="currentColor" fillOpacity=".25" />
          <path d="M4.5 9 V15 M19.5 9 V15 M2 11 V13 M22 11 V13" />
        </svg>
      )
    case 'vibrateOff':
      return (
        <svg {...common}>
          <rect x="8" y="4" width="8" height="16" rx="1.6" />
          <path d="M4 4 L20 20" />
        </svg>
      )
    case 'settings':
      // v0.10.1: a cog, for the phone's settings menu.
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="6" fill="currentColor" fillOpacity=".25" />
          <circle cx="12" cy="12" r="2.4" />
          <path
            d="M12 2.6 V5.4 M12 18.6 V21.4 M2.6 12 H5.4 M18.6 12 H21.4 M5.4 5.4 L7.4 7.4 M16.6 16.6 L18.6 18.6 M5.4 18.6 L7.4 16.6 M16.6 7.4 L18.6 5.4"
            strokeWidth="2.6"
          />
        </svg>
      )
    case 'save':
      return (
        <svg {...common}>
          <path d="M5 4 H16 L20 8 V20 H5 Z" fill="currentColor" fillOpacity=".2" />
          <path d="M8 4 V9 H15 V4 M8 20 V14 H16 V20" />
        </svg>
      )
  }
}
