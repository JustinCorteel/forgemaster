import type { Ref } from 'react'

interface AnvilProps {
  hammerRef: Ref<SVGGElement>
  anvilRef: Ref<SVGGElement>
  ingotRef: Ref<SVGGElement>
  /** Anvil form (Anvil tab): sets the metal colors through CSS variables. */
  form?: string
}

const OUT = '#120c08'

/** The central illustration: stump, anvil, glowing bar and the hammer. */
export function Anvil({ hammerRef, anvilRef, ingotRef, form = 'iron' }: AnvilProps) {
  return (
    <svg className="anvil-art" data-form={form} viewBox="0 -80 440 440" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="av-iron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--anvil-a)' }} />
          <stop offset="0.3" style={{ stopColor: 'var(--anvil-b)' }} />
          <stop offset="1" style={{ stopColor: 'var(--anvil-c)' }} />
        </linearGradient>
        <linearGradient id="av-top" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--anvil-edge)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--anvil-shine)' }} />
          <stop offset="1" style={{ stopColor: 'var(--anvil-edge)' }} />
        </linearGradient>
        <linearGradient id="av-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3f2515" />
          <stop offset="0.45" stopColor="#7a4a2b" />
          <stop offset="1" stopColor="#35200f" />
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
        <linearGradient id="av-head" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4d5458" />
          <stop offset="0.4" stopColor="#a9b1b5" />
          <stop offset="1" stopColor="#3d4347" />
        </linearGradient>
        <linearGradient id="av-handle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a06a40" />
          <stop offset="0.5" stopColor="#7a4a2b" />
          <stop offset="1" stopColor="#4a2c18" />
        </linearGradient>
      </defs>

      {/* Ground shadow */}
      <ellipse cx="220" cy="346" rx="168" ry="13" fill="rgba(0,0,0,.55)" />

      {/* Stump */}
      <g stroke={OUT} strokeWidth="3" strokeLinejoin="round">
        <path d="M108 262 L332 262 L344 344 L96 344 Z" fill="url(#av-wood)" />
        <path d="M150 272 L146 340 M196 270 L194 342 M246 270 L248 342 M292 272 L298 340" stroke="#2a180c" strokeWidth="2" fill="none" />
        <path d="M101 300 L339 300 L341 314 L99 314 Z" fill="#3a3f43" strokeWidth="2.5" />
        <circle cx="122" cy="307" r="2.6" fill="#8c9499" stroke="none" />
        <circle cx="318" cy="307" r="2.6" fill="#8c9499" stroke="none" />
        <ellipse cx="220" cy="262" rx="112" ry="10" fill="#9a6b45" />
        <ellipse cx="220" cy="262" rx="70" ry="5.5" fill="none" stroke="#6e4528" strokeWidth="1.6" />
      </g>

      <g ref={anvilRef} className="anvil-body">
        {/* Body */}
        <path
          d="M52 131 C80 118 110 116 130 116 L382 116 L382 152 C360 152 330 156 302 168 C286 176 278 192 280 206 L292 226 C310 232 330 236 336 250 L336 262 L124 262 L124 250 C130 236 150 232 168 226 L180 206 C182 192 174 176 158 168 C138 160 100 150 52 131 Z"
          fill="url(#av-iron)"
          stroke={OUT}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Top plane */}
        <path
          d="M52 131 C80 115 108 107 132 107 L378 107 L382 116 L130 116 C110 116 80 118 52 131 Z"
          fill="url(#av-top)"
          stroke={OUT}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M134 119 L380 119" stroke="rgba(255,255,255,.18)" strokeWidth="2" />
        <rect x="346" y="109" width="16" height="5" rx="1" fill="#2a2e31" />
        <circle cx="326" cy="111.5" r="2.6" fill="#2a2e31" />
        {/* Waist shading and feet highlight */}
        <path d="M168 226 L180 206 C182 192 174 176 158 168 L196 168 C202 182 202 200 196 226 Z" fill="rgba(0,0,0,.22)" />
        <path d="M130 250 L330 250" stroke="rgba(255,255,255,.12)" strokeWidth="2" />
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

      {/* Hammer: pivots around the hand at (420, 49) */}
      <g ref={hammerRef} className="anvil-hammer">
        <g stroke={OUT} strokeWidth="3" strokeLinejoin="round">
          <rect x="246" y="42" width="190" height="15" rx="7" fill="url(#av-handle)" />
          <path d="M392 44 L392 55 M404 44 L404 55 M416 44 L416 55" stroke="#2e1a0c" strokeWidth="2" />
          <path d="M212 88 L252 88 L252 46 L246 22 L218 22 L212 46 Z" fill="url(#av-head)" />
          <rect x="210" y="78" width="44" height="11" rx="2" fill="#5d6469" />
          <rect x="248" y="44" width="9" height="11" rx="1.5" fill="#6d7479" strokeWidth="2" />
          <path d="M224 30 L224 72" stroke="rgba(255,255,255,.35)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  )
}
