import type { Ref } from 'react'
import { AnvilBody, AnvilDefs, HammerArt, HammerDefs, OUT } from './anvilArt'

/** v0.10.1: the stump's outline (its top is the ellipse at y 262), roots flaring at the foot. */
const STUMP =
  'M110 262 C108 285 106 310 102 330 C97 338 88 342 80 347 C120 351 160 349 220 350 C280 349 320 351 360 347 C352 342 343 338 338 330 C334 310 332 285 330 262 Z'
/** Deep fissures in the bark, and the ridges between them catching a little light. */
const BARK_FISSURES =
  'M126 272 C124 290 128 300 125 318 C123 330 126 338 122 346 M152 274 C150 288 154 296 151 312 M150 318 C149 330 152 340 149 348 M186 276 C184 292 189 300 186 316 M187 324 C185 334 188 342 186 349 M228 276 C230 290 226 300 229 318 M229 326 C231 336 227 344 230 350 M266 275 C268 286 264 296 267 312 M268 322 C270 334 266 342 269 349 M300 273 C303 290 298 300 302 318 C304 328 300 338 304 346 M320 271 C322 284 319 292 322 306'
const BARK_RIDGES =
  'M138 276 C136 290 140 298 137 314 M170 278 C168 294 172 300 170 316 M207 279 C209 292 205 302 208 318 M247 278 C249 292 245 300 248 316 M284 276 C286 290 282 300 285 316'

interface AnvilProps {
  hammerRef: Ref<SVGGElement>
  anvilRef: Ref<SVGGElement>
  ingotRef: Ref<SVGGElement>
  /** Anvil form (Anvil tab): sets the metal colors through CSS variables. */
  form?: string
  /** v0.8.1: a strike bonus is running: the hammer burns ('fire'), glints ('luck') or holds ('steady'). */
  bonus?: 'fire' | 'luck' | 'steady' | null
  /** The streak a swing leaves while a strike bonus runs, flashed on each strike. */
  trailRef?: Ref<SVGPathElement>
  /** v0.8.3: level of the Hammer tool (0–6): the hammer gets bands, temper colours, a master's polish… */
  hammer?: number
  /** v0.9.1: the hammer's open sockets: a rune's colour, or null when empty. */
  runes?: (string | null)[]
}

/** The central illustration: stump, anvil, glowing bar and the hammer. */
export function Anvil({ hammerRef, anvilRef, ingotRef, form = 'iron', bonus = null, trailRef, hammer = 0, runes }: AnvilProps) {
  return (
    <svg
      className="anvil-art"
      data-form={form}
      data-bonus={bonus ?? undefined}
      data-hammer={hammer}
      viewBox="0 -80 440 440"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="av-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3f2515" />
          <stop offset="0.45" stopColor="#7a4a2b" />
          <stop offset="1" stopColor="#35200f" />
        </linearGradient>
        <linearGradient id="av-bark" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="360" y2="0">
          <stop offset="0" stopColor="#6a4026" />
          <stop offset="0.3" stopColor="#4a2d19" />
          <stop offset="0.7" stopColor="#2e1b0e" />
          <stop offset="1" stopColor="#1f130a" />
        </linearGradient>
        <linearGradient id="av-hot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6cf" />
          <stop offset="0.45" stopColor="#ffbb4d" />
          <stop offset="1" stopColor="#d9531d" />
        </linearGradient>
        <linearGradient id="av-cold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9aa1a5" />
          <stop offset="0.45" stopColor="#5d6468" />
          <stop offset="1" stopColor="#30363a" />
        </linearGradient>
        <linearGradient id="av-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff9a55" />
          <stop offset="0.5" stopColor="#d2431c" />
          <stop offset="1" stopColor="#7a1c0c" />
        </linearGradient>
        <radialGradient id="av-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="rgba(255,190,90,.9)" />
          <stop offset="0.5" stopColor="rgba(255,130,40,.35)" />
          <stop offset="1" stopColor="rgba(255,110,30,0)" />
        </radialGradient>
        <AnvilDefs p="av-" form={form} />
        <HammerDefs p="av-" level={hammer} />
        {/* v0.8.1: the bonus glow, its colour from --bonus-glow (see components.css) */}
        <radialGradient id="av-bonus-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" style={{ stopColor: 'var(--bonus-core)', stopOpacity: 0.9 }} />
          <stop offset="0.3" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0.55 }} />
          <stop offset="0.65" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0.18 }} />
          <stop offset="1" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id="av-bonus-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--bonus-core)', stopOpacity: 1 }} />
          <stop offset="0.45" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0.9 }} />
          <stop offset="1" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0 }} />
        </linearGradient>
        <linearGradient id="av-bonus-trail" gradientUnits="userSpaceOnUse" x1="0" y1="-50" x2="0" y2="57">
          {/* Brightest just above the head at impact (y 16), nothing under it (y > 30) */}
          <stop offset="0" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0 }} />
          <stop offset="0.42" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0.45 }} />
          <stop offset="0.62" style={{ stopColor: 'var(--bonus-core)', stopOpacity: 0.95 }} />
          <stop offset="0.68" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0.5 }} />
          <stop offset="0.75" style={{ stopColor: 'var(--bonus-glow)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>

      {/* v0.10.1: shadows. A tight contact under the stump, and its shadow thrown to the right,
          away from the hearth on the left. */}
      <ellipse cx="300" cy="351" rx="196" ry="15" fill="rgba(0,0,0,.32)" />
      <ellipse cx="222" cy="348" rx="146" ry="9" fill="rgba(0,0,0,.6)" />

      {/* Stump (v0.10.1): a section of trunk, its roots flaring, bark, an iron band against
          splitting, the cut top with its rings, scorched and pitted where the work falls. */}
      <path d={STUMP} fill="url(#av-bark)" />
      <g fill="none" strokeLinecap="round">
        <path d={BARK_FISSURES} stroke="#140b05" strokeWidth="2.4" />
        <path d={BARK_RIDGES} stroke="#8a5a34" strokeOpacity="0.35" strokeWidth="1.3" />
      </g>
      {/* The band follows the trunk's curve */}
      <path
        d="M103 297 Q220 313 337 297 L338 310 Q220 326 102 310 Z"
        fill="#30363a"
        stroke={OUT}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M106 300 Q220 315 334 300" stroke="#8c9499" strokeOpacity="0.45" strokeWidth="1.4" fill="none" />
      {[128, 174, 220, 266, 312].map((x) => (
        <circle key={x} cx={x} cy={306 + 8 * (1 - ((x - 220) / 117) ** 2)} r="2.4" fill="#7d868b" stroke="#15191b" strokeWidth="0.8" />
      ))}
      {/* The fire's light on the left edge, the window's on the right */}
      <path d="M112 266 C110 286 108 310 104 329 C99 337 91 341 85 345" stroke="#ffa060" strokeOpacity="0.5" strokeWidth="3" fill="none" />
      <path
        d="M328 266 C330 286 332 310 336 329 C341 337 349 341 355 345"
        stroke="#a8c8f5"
        strokeOpacity="0.32"
        strokeWidth="2.5"
        fill="none"
      />
      <path d={STUMP} fill="none" stroke={OUT} strokeWidth="3" strokeLinejoin="round" />
      {/* The cut top: bark rim, rings, cracks, burns and the anvil's contact */}
      <ellipse cx="220" cy="262" rx="110" ry="11.5" fill="#8a5d3b" stroke={OUT} strokeWidth="3" />
      <ellipse cx="220" cy="262.4" rx="104" ry="9.4" fill="none" stroke="#4a2c18" strokeWidth="3" />
      <g fill="none" stroke="#6a4228" strokeWidth="1.1">
        <ellipse cx="216" cy="262.6" rx="80" ry="6.8" />
        <ellipse cx="214" cy="262.8" rx="54" ry="4.6" />
        <ellipse cx="212" cy="263" rx="28" ry="2.4" />
      </g>
      <path d="M212 263 L150 269 M212 263 L296 270 M212 263 L262 256" stroke="#3c2312" strokeWidth="1.3" />
      <ellipse cx="160" cy="266" rx="22" ry="3.5" fill="#1b0f07" opacity="0.55" />
      <ellipse cx="292" cy="267" rx="16" ry="3" fill="#1b0f07" opacity="0.5" />
      <ellipse cx="230" cy="262" rx="108" ry="5.5" fill="#000" opacity="0.5" />

      <g ref={anvilRef} className="anvil-body">
        <AnvilBody p="av-" form={form} rim />
      </g>

      {/* The bar on the face: cold iron, red, then white hot, blended by --temp (set by ForgeClicker) */}
      <g ref={ingotRef} className="anvil-ingot">
        <ellipse className="anvil-ingot__glow" cx="232" cy="100" rx="92" ry="44" fill="url(#av-glow)" />
        <rect x="186" y="90" width="92" height="19" rx="5" fill="url(#av-cold)" />
        <rect className="anvil-ingot__red" x="186" y="90" width="92" height="19" rx="5" fill="url(#av-red)" />
        <rect className="anvil-ingot__hot" x="186" y="90" width="92" height="19" rx="5" fill="url(#av-hot)" />
        <rect x="186" y="90" width="92" height="19" rx="5" fill="none" stroke="#2a1a12" strokeWidth="2.5" />
        <path d="M194 95 L268 95" stroke="rgba(255,255,255,.3)" strokeWidth="2" strokeLinecap="round" />
        <path className="anvil-ingot__hot" d="M194 95 L268 95" stroke="rgba(255,255,240,.85)" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* v0.8.1: the streak of the head's swing (pivot 420,49; head between radius 168 and 208,
          from about 30° raised down to the bar), flashed on each strike while a strike bonus runs */}
      <path
        ref={trailRef}
        className="anvil-hammer-trail"
        d="M236.3 -48.6 A208 208 0 0 0 212.1 56.3 L252.1 54.9 A168 168 0 0 1 271.7 -29.8 Z"
        fill="url(#av-bonus-trail)"
      />

      {/* Hammer: pivots around the hand at (420, 49) */}
      <g ref={hammerRef} className="anvil-hammer">
        {/* v0.8.1: a halo behind the head while a strike bonus runs */}
        <ellipse className="anvil-hammer__epic anvil-hammer__halo" cx="232" cy="52" rx="92" ry="100" fill="url(#av-bonus-halo)" />
        {/* Hammer of Destiny, Rune Chalk: flames streaming off the back of the head */}
        <g className="anvil-hammer__epic anvil-hammer__flames" fill="url(#av-bonus-flame)">
          <path className="hammer-flame" d="M210 24 C210 10 214 4 219 -16 C222 -2 228 8 228 24 Z" />
          <path className="hammer-flame" d="M222 24 C221 4 228 -6 233 -34 C237 -10 244 2 243 24 Z" />
          <path className="hammer-flame" d="M237 24 C238 10 243 2 247 -12 C250 0 254 10 254 24 Z" />
        </g>
        <HammerArt p="av-" level={hammer} runes={runes} />
        {/* …and runes burning on it, with its edges lit */}
        <g className="anvil-hammer__epic anvil-hammer__runes" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M212 88 L252 88 L252 46 L246 22 L218 22 L212 46 Z" strokeWidth="2.5" />
          <path d="M225 38 L232 31 L239 38 M232 31 V46 M223 53 L241 62 M241 53 L223 62 M226 69 L232 77 L238 69" strokeWidth="3" />
        </g>
        {/* Lucky Horseshoe: glints around the head */}
        <g className="anvil-hammer__epic anvil-hammer__glints">
          <path className="hammer-glint" d="M198 18 L201 27 L210 30 L201 33 L198 42 L195 33 L186 30 L195 27 Z" />
          <path className="hammer-glint" d="M266 58 L268 65 L275 67 L268 69 L266 76 L264 69 L257 67 L264 65 Z" />
          <path className="hammer-glint" d="M246 -4 L248 3 L255 5 L248 7 L246 14 L244 7 L237 5 L244 3 Z" />
        </g>
      </g>
    </svg>
  )
}
