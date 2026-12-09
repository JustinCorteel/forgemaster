import { useId } from 'react'

// v0.8.3: the anvil and the hammer, drawn once and used by the forge (Anvil.tsx), the Anvil tab
// (AnvilIcon) and the Tools tab (HammerIcon).
//
// Side view in the forge's coordinates (viewBox 0 -80 440 440): the face is at y 101–109 (the bar
// sits on it), the feet stand on the stump at y 262, the hammer pivots in the hand at (420, 49).
// Every form keeps the same silhouette so the strike lines up; what changes is the metal and
// what is built into it. Lit from the top, with the forge fire warming the left side.
//
// Gradient ids are prefixed (`p`) per drawing: CSS can't recolour a shared gradient per anvil,
// and a gradient defined inside a hidden SVG doesn't paint elsewhere.

export const OUT = '#120c08'

/** Front of the anvil: horn on the left, the stepped table, the face, the heel; waist; feet. */
export const BODY =
  'M42 128 C72 120 104 114 128 114 L166 114 L166 109 L386 109 L386 146 C362 147 330 152 306 164 C288 174 280 190 282 206 L292 228 C312 234 332 238 338 250 L338 262 L122 262 L122 250 C128 238 148 234 168 228 L178 206 C180 190 172 174 156 166 C134 156 96 146 42 130 Z'
/** The top of the horn and of the step, seen from slightly above. */
const HORN_TOP = 'M42 128 C72 120 104 114 128 114 L166 114 L166 106 L128 106 C104 106 72 112 44 125.5 Z'
/** The top of the steel face. */
const FACE_TOP = 'M166 109 L166 101 L386 101 L386 109 Z'

interface Palette {
  /** Body, top to bottom: lit top, middle, waist in shadow, darkest at the foot. */
  body: [string, string, string, string]
  /** Top of the horn and step: edges, then the shine across. */
  top: [string, string]
  /** The welded steel face: light, dark. */
  face: [string, string]
}

export const ANVIL_PALETTE: Record<string, Palette> = {
  iron: { body: ['#858d92', '#5a6267', '#30363a', '#1d2124'], top: ['#6d757a', '#c7ced2'], face: ['#d6dcdf', '#7a8388'] },
  // An iron body; the copper is in the bands.
  copper: { body: ['#7f7a74', '#58534e', '#302c29', '#1c1917'], top: ['#6a655f', '#bdb6ae'], face: ['#d8d3cd', '#7f7973'] },
  steel: { body: ['#b6c5ce', '#7b8c97', '#3c4952', '#222b31'], top: ['#93a4ae', '#eef5f8'], face: ['#ffffff', '#9aaab4'] },
  // Blackened iron for the gold to sit on.
  gilded: { body: ['#5c544c', '#3b342e', '#1f1a16', '#120f0c'], top: ['#4d453d', '#a8988a'], face: ['#cdd2d4', '#5f6669'] },
  crystal: { body: ['#5f747a', '#3d5157', '#1f2c31', '#121a1d'], top: ['#4f646a', '#a9c7cb'], face: ['#cfe9ec', '#5d7f86'] },
  mithril: { body: ['#eef4fb', '#b9cadb', '#7890a8', '#4a5d72'], top: ['#c9d7e5', '#ffffff'], face: ['#ffffff', '#c2d2e1'] },
  adamantite: { body: ['#48664f', '#2c4334', '#14231a', '#0a130e'], top: ['#3c5745', '#8fbf9f'], face: ['#86aa92', '#2e4a39'] },
  starmetal: { body: ['#58539a', '#36326c', '#1b1940', '#0e0d24'], top: ['#4b4787', '#cfcaff'], face: ['#a39ee0', '#3c3878'] },
}

// ---------------------------------------------------------------------------------- the anvil

export function AnvilDefs({ p, form }: { p: string; form: string }) {
  const c = ANVIL_PALETTE[form] ?? ANVIL_PALETTE.iron
  return (
    <>
      <linearGradient id={`${p}body`} gradientUnits="userSpaceOnUse" x1="0" y1="109" x2="0" y2="262">
        <stop offset="0" stopColor={c.body[0]} />
        <stop offset="0.24" stopColor={c.body[1]} />
        <stop offset="0.6" stopColor={c.body[2]} />
        <stop offset="0.82" stopColor={c.body[1]} />
        <stop offset="1" stopColor={c.body[3]} />
      </linearGradient>
      <linearGradient id={`${p}top`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={c.top[0]} />
        <stop offset="0.55" stopColor={c.top[1]} />
        <stop offset="1" stopColor={c.top[0]} />
      </linearGradient>
      <linearGradient id={`${p}facetop`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={c.face[1]} />
        <stop offset="0.45" stopColor={c.face[0]} />
        <stop offset="1" stopColor={c.face[1]} />
      </linearGradient>
      <linearGradient id={`${p}face`} gradientUnits="userSpaceOnUse" x1="0" y1="109" x2="0" y2="119">
        <stop offset="0" stopColor={c.face[0]} />
        <stop offset="1" stopColor={c.face[1]} />
      </linearGradient>
      {/* The forge fire on the left, the dark on the right */}
      <linearGradient id={`${p}fire`} gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="236" y2="0">
        <stop offset="0" stopColor="#ff8a3c" stopOpacity="0.32" />
        <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${p}shade`} gradientUnits="userSpaceOnUse" x1="236" y1="0" x2="390" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.32" />
      </linearGradient>
      <linearGradient id={`${p}rimw`} gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="250" y2="0">
        <stop offset="0" stopColor="#ffa45c" stopOpacity="0.7" />
        <stop offset="0.45" stopColor="#ff9a50" stopOpacity="0.2" />
        <stop offset="1" stopColor="#ff9a50" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${p}rimc`} gradientUnits="userSpaceOnUse" x1="290" y1="0" x2="392" y2="0">
        <stop offset="0" stopColor="#a8c8f5" stopOpacity="0" />
        <stop offset="1" stopColor="#a8c8f5" stopOpacity="0.5" />
      </linearGradient>
      <clipPath id={`${p}clip`}>
        <path d={BODY} />
      </clipPath>
      {form === 'copper' && (
        <>
          <linearGradient id={`${p}cu`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd6ad" />
            <stop offset="0.3" stopColor="#e3925a" />
            <stop offset="0.7" stopColor="#a5522a" />
            <stop offset="1" stopColor="#5e2a12" />
          </linearGradient>
          <linearGradient id={`${p}cuh`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffd6ad" />
            <stop offset="0.35" stopColor="#e3925a" />
            <stop offset="0.75" stopColor="#a5522a" />
            <stop offset="1" stopColor="#5e2a12" />
          </linearGradient>
        </>
      )}
      {form === 'gilded' && (
        <linearGradient id={`${p}au`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4c6" />
          <stop offset="0.35" stopColor="#f0c65a" />
          <stop offset="0.72" stopColor="#b5842a" />
          <stop offset="1" stopColor="#6b4a12" />
        </linearGradient>
      )}
      {form === 'crystal' && (
        <>
          <linearGradient id={`${p}cr`} x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0" stopColor="#f2feff" />
            <stop offset="0.4" stopColor="#8fe6ee" />
            <stop offset="0.75" stopColor="#3aa8b8" />
            <stop offset="1" stopColor="#155a68" />
          </linearGradient>
          <radialGradient id={`${p}crglow`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#8ff6ff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#8ff6ff" stopOpacity="0" />
          </radialGradient>
        </>
      )}
      {form === 'mithril' && (
        <linearGradient id={`${p}sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      )}
      {form === 'starmetal' && (
        <>
          <radialGradient id={`${p}neb1`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#b48cff" stopOpacity="0.45" />
            <stop offset="1" stopColor="#b48cff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${p}neb2`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#62b4ff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#62b4ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${p}neb3`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ff7ad9" stopOpacity="0.28" />
            <stop offset="1" stopColor="#ff7ad9" stopOpacity="0" />
          </radialGradient>
        </>
      )}
    </>
  )
}

/** The anvil itself, for a form. `outline` is thicker for the small icons. */
export function AnvilBody({ p, form, outline = 3.5, rim = false }: { p: string; form: string; outline?: number; rim?: boolean }) {
  const small = outline > 5
  return (
    <>
      <path d={BODY} fill={`url(#${p}body)`} />
      <g clipPath={`url(#${p}clip)`}>
        <rect x="30" y="95" width="370" height="175" fill={`url(#${p}fire)`} />
        <rect x="30" y="95" width="370" height="175" fill={`url(#${p}shade)`} />
        {/* The underside of the horn and of the heel turn away from the light */}
        <path
          d="M40 131 C96 147 134 157 156 167 C172 175 180 190 178 206 M388 146 C362 147 330 152 306 164 C288 174 280 190 282 206"
          fill="none"
          stroke="#000"
          strokeOpacity="0.32"
          strokeWidth="16"
        />
        {/* The tops of the feet catch the light */}
        <path
          d="M123 251 C129 239 149 234 169 228 M337 251 C331 239 311 234 291 228"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.2"
          strokeWidth="4"
        />
        <path d="M122 255 L338 255" stroke="#000" strokeOpacity="0.25" strokeWidth="3" />
        {!small && form !== 'adamantite' && form !== 'starmetal' && <Wear />}
        <FormInside p={p} form={form} small={small} />
      </g>
      {/* The welded steel face: its front, the weld, and its top */}
      <path d="M166 109 L386 109 L386 119.5 L166 119.5 Z" fill={`url(#${p}face)`} />
      <path d="M166 119.5 L386 119.5" stroke="#000" strokeOpacity="0.5" strokeWidth="1.8" />
      <path d="M168 121.5 L384 121.5" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.4" />
      <path d={HORN_TOP} fill={`url(#${p}top)`} />
      <path d={FACE_TOP} fill={`url(#${p}facetop)`} />
      {!small && (
        <>
          {/* Wear along the face's edge */}
          <path
            d="M184 110.6 h7 M232 110.6 h3 M300 110.6 h8 M352 110.6 h4 M140 115.4 h5"
            stroke="#fff"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Pritchel hole (round) and hardy hole (square) */}
          <ellipse cx="316" cy="105" rx="4.2" ry="2.3" fill="#141618" />
          <path d="M334 102.6 L347 102.6 L345.6 107.4 L332.6 107.4 Z" fill="#141618" />
        </>
      )}
      {/* The fire's light on the left edges */}
      <path
        d="M45 126 C62 121 82 117 102 115.4 M46 131.5 C64 137 84 142.5 104 147.5 M123.5 256 L123.5 250 C129.5 238.5 149.5 233.5 168 228.5"
        fill="none"
        stroke="#ffb072"
        strokeOpacity="0.55"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* v0.10.1, in the forge only: the hearth's warm rim on the left, the window's cool one on the right */}
      {rim && (
        <g clipPath={`url(#${p}clip)`} fill="none">
          <path d={BODY} stroke={`url(#${p}rimw)`} strokeWidth="12" />
          <path d={BODY} stroke={`url(#${p}rimc)`} strokeWidth="9" />
        </g>
      )}
      <g fill="none" stroke={OUT} strokeWidth={outline} strokeLinejoin="round">
        <path d={BODY} />
        <path d={HORN_TOP} strokeWidth={outline * 0.75} />
        <path d={FACE_TOP} strokeWidth={outline * 0.75} />
      </g>
      <FormOutside p={p} form={form} small={small} outline={outline} />
    </>
  )
}

/** Forge scale and dings: a used anvil. */
function Wear() {
  return (
    <g fill="#000" fillOpacity="0.18">
      <path d="M204 150 c4 -2 9 -1 10 2 c-3 2 -8 2 -10 -2 Z" />
      <path d="M300 138 c3 -2 7 -1 8 1 c-2 2 -6 2 -8 -1 Z" />
      <path d="M152 244 c5 -2 10 0 10 2 c-4 1 -8 1 -10 -2 Z" />
      <path d="M272 248 c4 -2 8 0 9 2 c-3 1 -7 1 -9 -2 Z" />
      <path d="M96 136 c3 -1 6 0 7 2 c-3 1 -5 0 -7 -2 Z" />
    </g>
  )
}

// What is worked into the metal (clipped to the anvil) ...

function FormInside({ p, form, small }: { p: string; form: string; small: boolean }) {
  switch (form) {
    case 'steel':
      return (
        <>
          {/* Brushed steel, and a maker's mark struck into the waist */}
          <path d="M176 128 L380 128 M176 136 L380 136 M60 124 L160 124" stroke="#fff" strokeOpacity="0.1" strokeWidth="1.2" />
          {!small && (
            <g fill="none" strokeLinejoin="round">
              <circle cx="230" cy="221" r="10" stroke="#000" strokeOpacity="0.45" strokeWidth="1.8" />
              <circle cx="230" cy="222.2" r="10" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
              <path d={star(230, 221, 6, 2.6, 5)} stroke="#000" strokeOpacity="0.45" strokeWidth="1.6" />
            </g>
          )}
        </>
      )
    case 'crystal':
      return (
        <g className="anvil-glow anvil-glow--veins" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={VEINS} stroke="#7ff4ff" strokeOpacity="0.28" strokeWidth={small ? 12 : 9} />
          <path d={VEINS} stroke="#dcffff" strokeWidth={small ? 5 : 2.4} />
        </g>
      )
    case 'mithril':
      return (
        <>
          {!small && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={VINE} stroke="#4d6580" strokeOpacity="0.85" strokeWidth="2" />
              <path d={VINE} stroke="#fff" strokeOpacity="0.7" strokeWidth="1.1" transform="translate(0 1.3)" />
              {LEAVES.map(([x, y, r], i) => (
                <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
                  <path d="M0 0 C5 -6 14 -6 18 0 C14 6 5 6 0 0 Z M2 0 L15 0" stroke="#5d7690" strokeOpacity="0.75" strokeWidth="1.4" />
                  <path d="M0 1.2 C5 -4.8 14 -4.8 18 1.2" stroke="#fff" strokeOpacity="0.6" strokeWidth="1" />
                </g>
              ))}
            </g>
          )}
          <g className="anvil-sheen">
            <path d="M0 95 L40 95 L0 265 L-40 265 Z" fill={`url(#${p}sheen)`} />
          </g>
        </>
      )
    case 'adamantite':
      return (
        <>
          {/* Faceted plates */}
          <g>
            <path d="M166 119 L254 119 L262 140 L178 152 Z" fill="#fff" fillOpacity="0.07" />
            <path d="M178 152 L262 140 L250 164 L188 176 Z" fill="#000" fillOpacity="0.2" />
            <path d="M262 140 L340 119 L386 119 L386 146 L330 150 Z" fill="#fff" fillOpacity="0.05" />
            <path d="M42 128 L132 114 L146 136 L96 141 Z" fill="#fff" fillOpacity="0.07" />
            <path d="M188 176 L250 164 L258 190 L212 198 Z" fill="#fff" fillOpacity="0.06" />
            <path d="M212 198 L258 190 L282 206 L246 210 Z" fill="#000" fillOpacity="0.18" />
            <path d="M122 262 L168 228 L204 238 L196 262 Z" fill="#fff" fillOpacity="0.05" />
            <path d="M262 240 L292 228 L338 250 L338 262 L280 262 Z" fill="#000" fillOpacity="0.16" />
          </g>
          {/* ...and between them, metal that never cools */}
          <g className="anvil-glow anvil-glow--seams" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={SEAMS} stroke="#ff6a1f" strokeOpacity="0.35" strokeWidth={small ? 12 : 8} />
            <path d={SEAMS} stroke="#ffd27a" strokeWidth={small ? 4.5 : 2.2} />
          </g>
        </>
      )
    case 'starmetal':
      return (
        <>
          <ellipse cx="120" cy="140" rx="110" ry="60" fill={`url(#${p}neb1)`} />
          <ellipse cx="300" cy="200" rx="120" ry="80" fill={`url(#${p}neb2)`} />
          <ellipse cx="226" cy="246" rx="70" ry="34" fill={`url(#${p}neb3)`} />
          {/* The crossed bands of meteoric iron (Widmanstätten pattern) */}
          {!small && (
            <g fill="none" strokeLinecap="round">
              <path d={LAMELLAE} stroke="#d6d1ff" strokeOpacity="0.11" strokeWidth="4" />
              <path d={LAMELLAE} stroke="#0b0a1e" strokeOpacity="0.35" strokeWidth="0.9" transform="translate(0 2)" />
            </g>
          )}
          <g className="anvil-stars anvil-stars--a" fill="#fff">
            {STARS_A.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={small ? r * 3 : r} />
            ))}
          </g>
          <g className="anvil-stars anvil-stars--b" fill="#fff">
            {STARS_B.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={small ? r * 3 : r} />
            ))}
          </g>
          {!small && (
            <g className="anvil-stars anvil-stars--a" fill="#f3f0ff">
              <path d={sparkle(262, 214, 7)} />
              <path d={sparkle(150, 140, 4.5)} />
              <path d={sparkle(340, 130, 4)} />
            </g>
          )}
        </>
      )
    default:
      return null
  }
}

// ... and what is built onto it (bands, gold, crystals).

function FormOutside({ p, form, small, outline }: { p: string; form: string; small: boolean; outline: number }) {
  const line = { stroke: OUT, strokeWidth: outline * 0.7, strokeLinejoin: 'round' as const }
  switch (form) {
    case 'copper':
      return (
        <g>
          {/* Bands round the waist, the horn and the heel, riveted */}
          <path d="M173 184 L285 184 Q289.5 197 287.5 210 L173.5 210 Q170 197 173 184 Z" fill={`url(#${p}cu)`} {...line} />
          <path d="M107 104.5 L123 103.5 L124 156 L107 151.5 Z" fill={`url(#${p}cuh)`} {...line} />
          <path d="M359 99.5 L375 99.5 L375 149.5 L359 150 Z" fill={`url(#${p}cuh)`} {...line} />
          {!small && (
            <>
              <path d="M176 187.5 L284 187.5" stroke="#ffe2c4" strokeOpacity="0.7" strokeWidth="1.6" />
              <g fill="#f0a873" stroke={OUT} strokeWidth="1.3">
                {[
                  [196, 197],
                  [230, 197],
                  [264, 197],
                  [115, 130],
                  [367, 126],
                ].map(([x, y]) => (
                  <circle key={`${x}`} cx={x} cy={y} r="3.4" />
                ))}
              </g>
              <g fill="#fff4e6">
                <circle cx="195" cy="196" r="1" />
                <circle cx="229" cy="196" r="1" />
                <circle cx="263" cy="196" r="1" />
                <circle cx="114" cy="129" r="1" />
                <circle cx="366" cy="125" r="1" />
              </g>
              {/* A little verdigris */}
              <g fill="#5fae9b" fillOpacity="0.75">
                <circle cx="210" cy="206" r="1.6" />
                <circle cx="275" cy="190" r="1.2" />
                <circle cx="119" cy="148" r="1.4" />
                <circle cx="371" cy="144" r="1.3" />
              </g>
            </>
          )}
        </g>
      )
    case 'gilded':
      return (
        <g>
          {/* Gold along the weld, round the base and on the horn's tip */}
          <path d="M166 117 L386 117 L386 121.5 L166 121.5 Z" fill={`url(#${p}au)`} />
          <path d="M122 255 L338 255 L338 262 L122 262 Z" fill={`url(#${p}au)`} {...line} />
          <path d="M42 128 C48 125 56 122.5 64 120.8 L64 138.5 C56 136 48 133 42 130 Z" fill={`url(#${p}au)`} {...line} />
          {!small && (
            <>
              <g fill="none" stroke="#f0c65a" strokeWidth="2.6" strokeLinecap="round">
                <path d={SCROLLS} />
                <path d={SCROLLS} transform="translate(460 0) scale(-1 1)" />
                <path d="M70 127.5 C84 126 96 129 102 136 C106 141 102 146 97 143" strokeWidth="1.8" />
                <path d="M372 126 C362 126 352 130 350 137 C349 142 355 144 357 140" strokeWidth="1.8" />
                <path d="M124 248 C130 237 150 232 170 226.5 M336 248 C330 237 310 232 290 226.5" strokeWidth="2.2" />
              </g>
              <circle cx="230" cy="214" r="9" fill={`url(#${p}au)`} stroke={OUT} strokeWidth="1.8" />
              <circle cx="230" cy="214" r="4.6" fill="#a3192b" stroke="#4a0a12" strokeWidth="1.2" />
              <circle cx="228.6" cy="212.6" r="1.4" fill="#ffd0d6" />
            </>
          )}
        </g>
      )
    case 'crystal':
      return (
        <g>
          <ellipse cx="134" cy="250" rx="34" ry="26" fill={`url(#${p}crglow)`} />
          <ellipse cx="374" cy="92" rx="22" ry="18" fill={`url(#${p}crglow)`} />
          {/* Crystals growing out of the foot and the heel */}
          <g fill={`url(#${p}cr)`} {...line}>
            <path d="M114 262 L110 248 L116 238 L121.5 250 L120.5 262 Z" />
            <path d="M138 262 L140 240 L150 228 L154 244 L148 262 Z" />
            <path d="M126 262 L121 236 L130 214 L139 236 L136 262 Z" />
            <path d="M374 101 L378 90 L385 85 L386 97 L383 101 Z" />
            <path d="M365 101 L363 85 L369.5 74 L375.5 87 L374 101 Z" />
          </g>
          {!small && (
            <path
              d="M130 216 L129 260 M150 229 L147 260 M116 239 L117 260 M369.5 75 L369 100"
              stroke="#fff"
              strokeOpacity="0.65"
              strokeWidth="1.3"
              fill="none"
            />
          )}
        </g>
      )
    case 'mithril':
      return small ? null : (
        <g>
          {/* An elven gem at the waist */}
          <path d="M230 205 L238 214 L230 223 L222 214 Z" fill="#8fd8ff" stroke="#3d5d7a" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M230 205 L230 223 M222 214 L238 214" stroke="#e8f8ff" strokeOpacity="0.8" strokeWidth="1" />
        </g>
      )
    default:
      return null
  }
}

const VEINS = [
  'M58 129 C84 134 112 138 136 148 C156 156 168 170 176 188 C184 206 196 222 208 236 C216 246 226 252 236 262',
  'M176 188 C196 186 214 194 232 190 C252 186 262 172 284 166 C306 160 330 154 352 150',
  'M232 190 C236 206 246 216 262 222 C276 228 290 240 300 262',
  'M262 140 C280 132 300 136 318 128 C334 122 350 126 368 120',
  'M140 150 C142 136 150 128 164 124',
  'M196 128 C204 138 214 140 222 150',
].join(' ')

const SEAMS = [
  'M132 114 L146 136 L136 160',
  'M96 141 L104 124',
  'M254 119 L262 140 L250 164 L258 190 L246 210',
  'M340 119 L330 150 L346 158',
  'M178 152 L262 140',
  'M188 176 L250 164',
  'M182 206 L212 198 L246 210 L280 206',
  'M168 228 L204 238 L230 232 L262 240 L292 228',
  'M204 238 L196 262 M262 240 L280 262',
].join(' ')

const VINE =
  'M70 127 C110 131 140 142 160 160 C176 176 182 196 196 212 C210 228 230 236 252 232 C276 228 292 210 300 190 C306 176 322 164 346 156'
/** Leaves along the vine: x, y, angle. */
const LEAVES: [number, number, number][] = [
  [106, 131, -30],
  [146, 150, 35],
  [176, 182, -60],
  [214, 226, 50],
  [262, 230, -40],
  [296, 196, -70],
  [322, 168, 20],
]

const SCROLLS =
  'M221 214 C210 214 204 206 206 198 C208 191 217 191 217 198 C217 202 213 203 212 200 M221 216 C210 218 204 228 208 236 C211 242 219 240 218 234 C217 230 213 231 213 233 M200 230 C192 236 186 238 176 236'

/** Stars on the starmetal, in two groups that twinkle out of step: x, y, r. */
const STARS_A: [number, number, number][] = [
  [80, 130, 1.8],
  [200, 130, 2.2],
  [350, 140, 1.8],
  [250, 198, 2.4],
  [180, 245, 1.8],
  [320, 252, 2],
  [120, 142, 1.3],
  [372, 132, 1.3],
  [232, 160, 1.4],
]
const STARS_B: [number, number, number][] = [
  [150, 152, 1.5],
  [300, 132, 1.8],
  [210, 182, 1.6],
  [228, 232, 1.8],
  [290, 245, 1.4],
  [270, 160, 1.5],
  [60, 128, 1.2],
  [196, 214, 1.2],
  [140, 252, 1.4],
]

/**
 * Plates of meteoric iron crossing at 0°, 60° and 120° (the Widmanstätten pattern): uneven
 * lengths and spacing, from a fixed seed so every anvil looks the same.
 */
const LAMELLAE = (() => {
  let seed = 7
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const parts: string[] = []
  for (const deg of [0, 60, 120]) {
    const a = (deg * Math.PI) / 180
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const [nx, ny] = [-dy, dx]
    for (let off = -200; off < 200; off += 10 + rand() * 26) {
      const along = (rand() - 0.5) * 220
      const half = 30 + rand() * 90
      const cx = 215 + nx * off + dx * along
      const cy = 185 + ny * off + dy * along
      parts.push(
        `M${(cx - dx * half).toFixed(1)} ${(cy - dy * half).toFixed(1)} L${(cx + dx * half).toFixed(1)} ${(cy + dy * half).toFixed(1)}`,
      )
    }
  }
  return parts.join(' ')
})()

function star(cx: number, cy: number, rOuter: number, rInner: number, points: number): string {
  const pts: string[] = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner
    const a = -Math.PI / 2 + (i * Math.PI) / points
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return `M${pts.join(' L')} Z`
}

function sparkle(x: number, y: number, r: number): string {
  const k = r * 0.26
  return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`
}

/** A small anvil of a form, for the Anvil tab. */
export function AnvilIcon({ form, width = 56 }: { form: string; width?: number }) {
  const p = `ai${useId().replace(/[^a-zA-Z0-9]/g, '')}-`
  return (
    <svg
      className="anvil-mini"
      data-form={form}
      viewBox="30 64 370 204"
      width={width}
      height={(width * 204) / 370}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <AnvilDefs p={p} form={form} />
      </defs>
      <AnvilBody p={p} form={form} outline={9} />
    </svg>
  )
}

// --------------------------------------------------------------------------------- the hammer

/** What the hammer looks like at each level of the Hammer tool (0 = the hammer you start with). */
export const HAMMER_LOOKS = ['plain', 'reinforced', 'tempered', 'master', 'enchanted', 'runes', 'dragonbone'] as const

const HEAD = 'M212 88 L252 88 L252 46 L246 22 L218 22 L212 46 Z'
const RUNES = 'M225 38 L232 31 L239 38 M232 31 V46 M223 53 L241 62 M241 53 L223 62 M226 69 L232 77 L238 69'

const HEAD_COLORS: Record<string, [string, string, string]> = {
  plain: ['#474d51', '#8d9599', '#363b3f'],
  reinforced: ['#4d5458', '#a3abaf', '#3a4044'],
  master: ['#5f686d', '#eef3f5', '#4a5257'],
  enchanted: ['#5f686d', '#eef3f5', '#4a5257'],
  runes: ['#353b40', '#8e979c', '#25292d'],
  dragonbone: ['#241f2b', '#6e6378', '#16121b'],
}

export function HammerDefs({ p, level }: { p: string; level: number }) {
  const look = HAMMER_LOOKS[Math.max(0, Math.min(6, level))]
  const head = HEAD_COLORS[look] ?? HEAD_COLORS.reinforced
  const bone = look === 'dragonbone'
  const fine = level >= 3
  return (
    <>
      <linearGradient id={`${p}head`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={head[0]} />
        <stop offset="0.4" stopColor={head[1]} />
        <stop offset="1" stopColor={head[2]} />
      </linearGradient>
      {/* Quenched steel takes the temper colours: straw by the face, bronze, purple, then blue */}
      <linearGradient id={`${p}temper`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b5a8f" stopOpacity="0.85" />
        <stop offset="0.35" stopColor="#6a4f9a" stopOpacity="0.7" />
        <stop offset="0.62" stopColor="#b87a45" stopOpacity="0.65" />
        <stop offset="0.86" stopColor="#e9c77e" stopOpacity="0.7" />
        <stop offset="1" stopColor="#f6e6b8" stopOpacity="0.75" />
      </linearGradient>
      <linearGradient id={`${p}handle`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={bone ? '#f6efdf' : fine ? '#8a5532' : '#a06a40'} />
        <stop offset="0.5" stopColor={bone ? '#d2c39f' : fine ? '#5e3520' : '#7a4a2b'} />
        <stop offset="1" stopColor={bone ? '#8e7d5a' : fine ? '#33190c' : '#4a2c18'} />
      </linearGradient>
      <linearGradient id={`${p}brass`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff0b8" />
        <stop offset="0.45" stopColor="#d6a645" />
        <stop offset="1" stopColor="#6e4c14" />
      </linearGradient>
      <linearGradient id={`${p}bone`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fbf5e8" />
        <stop offset="0.6" stopColor="#d9cba8" />
        <stop offset="1" stopColor="#9c8a63" />
      </linearGradient>
    </>
  )
}

/**
 * The hammer, head at (212–252, 22–88), handle to the hand at (420, 49). Each level of the Hammer
 * tool shows: iron bands, temper colours, a master's polish with a brass collar and a leather
 * grip, a violet enchantment, burning runes, and at last a handle of dragon's bone.
 */
export function HammerArt({
  p,
  level,
  outline = 3,
  reach = 436,
  runes,
}: {
  p: string
  level: number
  outline?: number
  reach?: number
  /** v0.9.1: the open sockets, set in the handle by the head: a rune's colour, or null when empty. */
  runes?: (string | null)[]
}) {
  const look = HAMMER_LOOKS[Math.max(0, Math.min(6, level))]
  const banded = look === 'reinforced' || look === 'tempered'
  const fine = level >= 3
  const bone = look === 'dragonbone'
  const small = outline > 4
  /** Where the grip starts: the handle ends at `reach` (shorter in the icon). */
  const grip = reach - 64
  return (
    <g stroke={OUT} strokeWidth={outline} strokeLinejoin="round">
      <rect x="246" y="42" width={reach - 246} height="15" rx="7" fill={`url(#${p}handle)`} />
      {!bone && !small && (
        <path
          d="M268 47 C300 46 330 48 360 47 M280 52.5 C310 53.5 340 52 372 53"
          stroke="#2e1a0c"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          fill="none"
        />
      )}
      {bone && (
        // Knuckles of bone
        <path
          d={[0.24, 0.5, 0.76].map((k) => `M${Math.round(262 + (grip - 262) * k)} 42.5 V56.5`).join(' ')}
          stroke="#8e7d5a"
          strokeWidth="3"
        />
      )}
      {fine ? (
        // A leather grip, wound
        <g>
          <rect x={grip} y="41" width="58" height="17" rx="6" fill={bone ? '#7a1f1f' : '#4a2a1a'} />
          {!small && (
            <path
              d={[8, 18, 28, 38, 48].map((d) => `M${grip + d} 41.5 L${grip + d - 6} 57.5`).join(' ')}
              stroke={bone ? '#3d0a0a' : '#24130a'}
              strokeWidth="1.4"
            />
          )}
        </g>
      ) : (
        <path d={[44, 32, 20].map((d) => `M${reach - d} 44 L${reach - d} 55`).join(' ')} stroke="#2e1a0c" strokeWidth="2" />
      )}
      <path d={HEAD} fill={`url(#${p}head)`} />
      {look === 'tempered' && <path d={HEAD} fill={`url(#${p}temper)`} stroke="none" />}
      {fine && !bone && (
        // The striking face keeps a little of its straw temper colour
        <path d="M212 70 L252 70 L252 88 L212 88 Z" fill="#e9c77e" fillOpacity="0.22" stroke="none" />
      )}
      {bone && !small && (
        // Scales on the head
        <path
          d="M216 40 q6 6 12 0 q6 6 12 0 q6 6 10 0 M214 54 q6 6 12 0 q6 6 12 0 q6 6 12 0 M216 68 q6 6 12 0 q6 6 12 0 q6 6 10 0"
          fill="none"
          stroke="#9a8aa8"
          strokeOpacity="0.45"
          strokeWidth="1.3"
        />
      )}
      {/* The top chamfer and the striking face */}
      <path d="M218 22 L246 22 L243.5 29 L220.5 29 Z" fill="#fff" fillOpacity={fine ? 0.35 : 0.18} strokeWidth={outline * 0.6} />
      <rect x="210" y="78" width="44" height="11" rx="2" fill={bone ? '#2f2838' : fine ? '#7d878c' : '#5d6469'} />
      <path d="M212 80.5 L252 80.5" stroke="#fff" strokeOpacity={fine ? 0.55 : 0.3} strokeWidth="1.4" />
      {banded && (
        // Iron bands, riveted
        <g>
          <rect x="209" y="33" width="46" height="7" rx="1.5" fill="#3a3f43" strokeWidth={outline * 0.7} />
          <rect x="209" y="62" width="46" height="7" rx="1.5" fill="#3a3f43" strokeWidth={outline * 0.7} />
          {!small && (
            <g fill="#aab2b6" stroke="none">
              <circle cx="215.5" cy="36.5" r="1.6" />
              <circle cx="248.5" cy="36.5" r="1.6" />
              <circle cx="215.5" cy="65.5" r="1.6" />
              <circle cx="248.5" cy="65.5" r="1.6" />
            </g>
          )}
        </g>
      )}
      {fine ? (
        // A brass collar where the handle goes in
        <rect x="250" y="40" width="10" height="19" rx="2" fill={bone ? `url(#${p}bone)` : `url(#${p}brass)`} strokeWidth={outline * 0.7} />
      ) : (
        <rect x="248" y="44" width="9" height="11" rx="1.5" fill="#6d7479" strokeWidth={outline * 0.65} />
      )}
      <path d="M224 31 L224 72" stroke="#fff" strokeOpacity={fine ? 0.5 : 0.32} strokeWidth="2.5" strokeLinecap="round" />
      {look === 'enchanted' && (
        <g className="hammer-magic" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={HEAD} stroke="#b48cff" strokeOpacity="0.4" strokeWidth={small ? 9 : 7} />
          <path d={HEAD} stroke="#efe4ff" strokeWidth={small ? 3 : 1.6} />
          <circle cx="232" cy="54" r="8" stroke="#d9c4ff" strokeWidth={small ? 3 : 1.6} />
          <path d="M232 46 V62 M224 54 H240" stroke="#d9c4ff" strokeWidth={small ? 2.5 : 1.3} />
        </g>
      )}
      {look === 'runes' && (
        <g className="hammer-magic" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={RUNES} stroke="#ff8a2a" strokeOpacity="0.45" strokeWidth={small ? 9 : 6} />
          <path d={RUNES} stroke="#ffd08a" strokeWidth={small ? 3.5 : 2.2} />
        </g>
      )}
      {runes && runes.length > 0 && (
        // Rune stones set in the handle, by the collar: they glow in their colour when set.
        <g className="hammer-runes" data-testid="hammer-runes">
          {runes.map((color, i) => {
            const cx = 274 + i * 17
            return (
              <g key={i}>
                {color && <circle cx={cx} cy="49.5" r="9" fill={color} fillOpacity="0.35" stroke="none" className="hammer-runes__glow" />}
                <circle cx={cx} cy="49.5" r="5" fill={color ?? '#1d1410'} strokeWidth={outline * 0.6} />
                {color && <circle cx={cx - 1.5} cy="48" r="1.6" fill="#fff" fillOpacity="0.8" stroke="none" />}
              </g>
            )
          })}
        </g>
      )}
    </g>
  )
}

/** The current hammer, as an icon for the Tools tab. */
export function HammerIcon({ level, size = 44 }: { level: number; size?: number }) {
  const p = `hi${useId().replace(/[^a-zA-Z0-9]/g, '')}-`
  return (
    <svg
      className="hammer-mini"
      // Tight round the head and the handle
      viewBox="189 10 137 137"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-hammer={HAMMER_LOOKS[Math.max(0, Math.min(6, level))]}
    >
      <defs>
        <HammerDefs p={p} level={level} />
      </defs>
      <g transform="rotate(45 232 55)">
        <HammerArt p={p} level={level} outline={6} reach={350} />
      </g>
    </svg>
  )
}
