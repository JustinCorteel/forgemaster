import { memo } from 'react'
import { MINE_LAYERS, type MineLayerDef, type MineLayerId } from '../data/mine'
import { L } from '../i18n'
import { tMineLayer } from '../i18n/mine'
import type { GameSnapshot } from '../systems/engine'
import { isLayerOpen, MINE_MAX_DEPTH } from '../systems/mine'
import type { MineState } from '../types/game'
import { depthToY, FLOOR, MINE_H, MINE_W, OUT, SHAFT, SURFACE, TUNNEL_END } from './mineGeometry'

// v0.12: grandfather's mine in cross-section. The shaft goes down as it is dug; each layer reached
// has its gallery to the right, with its miners at the far end and its ore piled by the shaft
// (the pile grows when the lift can't keep up). The cage of the lift runs up and down the shaft.
// Drawn in the same flat, outlined style as the forge (backdropArt.ts).

/** The strata, from the top: their rock and the specks of their ore. */
const STRATA: { top: number; bottom: number; rock: string; speck: string; layer: MineLayerId | null }[] = [
  { top: SURFACE, bottom: 60, rock: '#3a2a1e', speck: '#4a3626', layer: null },
  { top: 60, bottom: 152, rock: '#3b2b22', speck: '#9a5a3a', layer: 'raw_iron' },
  { top: 152, bottom: 244, rock: '#2f2a24', speck: '#5e9a78', layer: 'copper' },
  { top: 244, bottom: 336, rock: '#272628', speck: '#8ea4b8', layer: 'quality_iron' },
  { top: 336, bottom: MINE_H, rock: '#1c1a1b', speck: '#2c2a2b', layer: null },
]

/** Deterministic specks (no Math.random: the picture is the same every time). */
function specks(top: number, bottom: number, seed: number): { x: number; y: number; r: number }[] {
  let s = seed
  const rand = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  return Array.from({ length: 26 }, () => ({
    x: 8 + rand() * (MINE_W - 16),
    y: top + 4 + rand() * (bottom - top - 8),
    r: 1.2 + rand() * 2.2,
  }))
}
const SPECKS = STRATA.map((s, i) => specks(s.top, s.bottom, 9301 + i * 7919))

interface Props {
  /** Width / height of the stage: the drawing fills it, with more rock on the sides or below. */
  aspect: number
  mine: MineState
  view: GameSnapshot['mine']
  now: number
  /** Bumped on each strike, so the pickaxe swings again. */
  swing: number
  onRichVein: () => void
  onShore: () => void
}

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Miner({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g className="mine-miner" style={{ animationDelay: `${(n % 3) * -0.27}s` }}>
      <g transform={`translate(${x} ${y})`} stroke={OUT} strokeWidth="1.4" strokeLinejoin="round">
        <path className="mine-miner__pick" d="M-2 -16 L10 -26 M6 -30 L14 -22" stroke="#9aa3a8" strokeWidth="2.2" fill="none" />
        <rect x="-5" y="-14" width="10" height="14" rx="2" fill="#6c4a2e" />
        <circle cx="0" cy="-18" r="4.5" fill="#d8a77c" />
        <path d="M-5.5 -19 A5.5 5.5 0 0 1 5.5 -19 Z" fill="#e0b24a" />
        <circle cx="4.5" cy="-20.5" r="1.6" fill="#fff4c4" stroke="none" />
      </g>
    </g>
  )
}

function Gallery({
  layer,
  mine,
  view,
  now,
  onRichVein,
  onShore,
}: {
  layer: MineLayerDef
  mine: MineState
  view: GameSnapshot['mine']
  now: number
  onRichVein: () => void
  onShore: () => void
}) {
  const floor = FLOOR[layer.id]
  const ceil = floor - 34
  const miners = mine.miners[layer.id] ?? 0
  const shown = Math.min(4, miners)
  const t = tMineLayer(layer)
  const extracted = view.flow.extraction[layer.id]
  // The pile by the shaft grows with what the lift leaves behind.
  const pressure = extracted > 0 ? 1 - view.flow.liftShare : 0
  const pile = 5 + 20 * pressure
  const rich = view.richVein?.layer === layer.id ? view.richVein : null
  const cave = view.caveIn?.layer === layer.id ? view.caveIn : null
  const down = !!cave?.downUntil
  const color = layer.id === 'copper' ? '#d07a46' : layer.id === 'quality_iron' ? '#b9c7d2' : '#8d8a86'
  return (
    <g
      className={`mine-gallery${rich?.activeUntil ? ' mine-gallery--rich' : ''}${down ? ' mine-gallery--down' : ''}`}
      data-testid={`gallery-${layer.id}`}
    >
      {/* the tunnel and its timber frames */}
      <rect x={SHAFT.x + SHAFT.w} y={ceil} width={TUNNEL_END - SHAFT.x - SHAFT.w} height={floor - ceil} fill="#120d0a" />
      {[226, 288, 350, 412].map((x) => (
        <path key={x} d={`M${x} ${floor} V${ceil} H${x + 26} V${floor}`} fill="none" stroke="#6c4227" strokeWidth="4" />
      ))}
      <path d={`M${SHAFT.x + SHAFT.w} ${floor} H${TUNNEL_END}`} stroke="#4a3626" strokeWidth="2" />
      {/* rails and a cart */}
      <path d={`M${SHAFT.x + SHAFT.w + 50} ${floor - 2} H${TUNNEL_END - 70}`} stroke="#5f676b" strokeWidth="1.4" />
      <g transform={`translate(${262} ${floor - 14})`} stroke={OUT} strokeWidth="1.3">
        <path d="M0 0 H22 L19 10 H3 Z" fill="#6c4227" />
        <path d="M3 0 L7 -4 L12 -1 L17 -5 L20 0 Z" fill={color} />
        <circle cx="6" cy="11" r="2.4" fill="#5f676b" />
        <circle cx="16" cy="11" r="2.4" fill="#5f676b" />
      </g>
      {/* the ore waiting for the lift */}
      {extracted > 0 && (
        <path
          d={`M${SHAFT.x + SHAFT.w + 4} ${floor} Q${SHAFT.x + SHAFT.w + 22} ${floor - pile * 2} ${SHAFT.x + SHAFT.w + 46} ${floor} Z`}
          fill={color}
          stroke={OUT}
          strokeWidth="1.3"
          className="mine-pile"
        />
      )}
      {/* the miners at the far end */}
      {Array.from({ length: shown }, (_, k) => (
        <Miner key={k} x={TUNNEL_END - 18 - k * 26} y={floor - 1} n={k} />
      ))}
      <text x={TUNNEL_END - 6} y={ceil - 6} className="mine-label" textAnchor="end">
        {t.name}
        {miners > 4 ? ` · ${miners}` : ''}
      </text>
      {rich && (
        <g
          role="button"
          tabIndex={0}
          className={`mine-event mine-event--rich${rich.activeUntil ? ' mine-event--on' : ''}`}
          aria-label={rich.activeUntil ? L('Rich vein', 'Filon riche') : L('Tap the rich vein', 'Touchez le filon riche')}
          onPointerDown={(e) => {
            e.stopPropagation()
            if (!rich.activeUntil) onRichVein()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              if (!rich.activeUntil) onRichVein()
            }
          }}
          data-testid="rich-vein"
        >
          {[0, 1, 2, 3].map((i) => (
            <circle
              key={i}
              className="mine-sparkle"
              cx={300 + i * 30}
              cy={ceil + 8 + (i % 2) * 14}
              r="3.4"
              style={{ animationDelay: `${i * 0.2}s` }}
            />
          ))}
          <rect x={266} y={ceil + 4} width={124} height={24} rx="12" className="mine-pill mine-pill--gold" />
          <text x={328} y={ceil + 20} textAnchor="middle" className="mine-pill__text">
            {rich.activeUntil ? `×3 · ${clock(rich.activeUntil - now)}` : L('Rich vein!', 'Filon riche !')}
          </text>
        </g>
      )}
      {cave && !down && (
        <g
          role="button"
          tabIndex={0}
          className="mine-event mine-event--cave"
          aria-label={L('Shore up the gallery', 'Étayer la galerie')}
          onPointerDown={(e) => {
            e.stopPropagation()
            onShore()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onShore()
            }
          }}
          data-testid="cave-in"
        >
          <path d={`M200 ${ceil} l8 10 l-5 6 l9 9 M290 ${ceil} l-6 8 l7 7 l-4 9 M370 ${ceil} l5 9 l-7 6`} className="mine-crack" />
          <rect x={262} y={ceil + 4} width={132} height={24} rx="12" className="mine-pill mine-pill--danger" />
          <text x={328} y={ceil + 20} textAnchor="middle" className="mine-pill__text">
            {L('Shore it up!', 'Étayer !')} {clock(cave.expiresAt - now)}
          </text>
        </g>
      )}
      {down && cave?.downUntil && (
        <g data-testid="cave-down">
          <path
            d={`M${SHAFT.x + SHAFT.w + 60} ${floor} l14 -22 l12 8 l10 -16 l16 12 l12 -10 l14 28 Z`}
            fill="#4a3f38"
            stroke={OUT}
            strokeWidth="1.3"
          />
          <rect x={266} y={ceil + 4} width={124} height={24} rx="12" className="mine-pill" />
          <text x={328} y={ceil + 20} textAnchor="middle" className="mine-pill__text">
            {L('Blocked', 'Bloquée')} {clock(cave.downUntil - now)}
          </text>
        </g>
      )}
    </g>
  )
}

export const MineScene = memo(function MineScene({ aspect, mine, view, now, swing, onRichVein, onShore }: Props) {
  // The frame grows to the stage's shape: wider (rock on both sides) or taller (rock below).
  const width = Math.max(MINE_W, Math.round(MINE_H * (aspect > 0 ? aspect : 1)))
  const height = Math.max(MINE_H, Math.round(MINE_W / (aspect > 0 ? aspect : 1)))
  const left = -(width - MINE_W) / 2
  const bottom = depthToY(mine.depth)
  const next = MINE_LAYERS.find((l) => !isLayerOpen(mine, l)) ?? null
  const deepestFloor = Math.max(SURFACE + 30, ...MINE_LAYERS.filter((l) => isLayerOpen(mine, l)).map((l) => FLOOR[l.id]))
  const atBottom = mine.depth >= MINE_MAX_DEPTH - 1e-9
  return (
    <svg className="mine-scene" viewBox={`${left} 0 ${width} ${height}`} preserveAspectRatio="xMidYMin meet" role="img">
      <title>{L('Grandfather’s mine, in cross-section', 'La mine de grand-père, en coupe')}</title>
      {/* the night above, the ground and the headframe */}
      <rect x={left} y="0" width={width} height={SURFACE} fill="#161214" />
      {STRATA.map((s, i) => {
        const known =
          s.layer === null ||
          isLayerOpen(
            mine,
            MINE_LAYERS.find((l) => l.id === s.layer)!,
          ) ||
          s.layer === next?.id
        return (
          <g key={i}>
            <rect x={left} y={s.top} width={width} height={(i === STRATA.length - 1 ? height : s.bottom) - s.top} fill={s.rock} />
            {known &&
              SPECKS[i].map((p, j) => (
                <circle
                  key={j}
                  cx={p.x}
                  cy={p.y}
                  r={p.r}
                  fill={s.speck}
                  opacity={
                    s.layer &&
                    !isLayerOpen(
                      mine,
                      MINE_LAYERS.find((l) => l.id === s.layer)!,
                    )
                      ? 0.35
                      : 0.8
                  }
                />
              ))}
            <path d={`M${left} ${s.bottom} H${left + width}`} stroke="#120d0a" strokeWidth="1.5" opacity="0.6" />
          </g>
        )
      })}
      <path d={`M${left} ${SURFACE} H${left + width}`} stroke="#5d7a3a" strokeWidth="3" />
      <g stroke={OUT} strokeWidth="1.6" strokeLinejoin="round">
        <path
          d={`M${SHAFT.x - 14} ${SURFACE} L${SHAFT.x + SHAFT.w / 2} 6 L${SHAFT.x + SHAFT.w + 14} ${SURFACE}`}
          fill="none"
          stroke="#6c4227"
          strokeWidth="5"
        />
        <path d={`M${SHAFT.x - 4} ${SURFACE - 16} H${SHAFT.x + SHAFT.w + 4}`} stroke="#6c4227" strokeWidth="4" />
        <circle cx={SHAFT.x + SHAFT.w / 2} cy={10} r="8" fill="#5f676b" />
        <circle cx={SHAFT.x + SHAFT.w / 2} cy={10} r="2.4" fill={OUT} />
      </g>
      {/* the shaft, timbered, down to the rock face */}
      <rect x={SHAFT.x} y={SURFACE} width={SHAFT.w} height={bottom - SURFACE} fill="#0f0b09" />
      <path d={`M${SHAFT.x} ${SURFACE} V${bottom} M${SHAFT.x + SHAFT.w} ${SURFACE} V${bottom}`} stroke="#6c4227" strokeWidth="3" />
      {Array.from({ length: Math.floor((bottom - SURFACE) / 22) }, (_, i) => (
        <path key={i} d={`M${SHAFT.x} ${SURFACE + 16 + i * 22} H${SHAFT.x + SHAFT.w}`} stroke="#4a3626" strokeWidth="2" />
      ))}
      <path d={`M${SHAFT.x + SHAFT.w / 2} 10 V${deepestFloor - 22}`} stroke="#8d8a86" strokeWidth="1" />

      {MINE_LAYERS.filter((l) => isLayerOpen(mine, l)).map((layer) => (
        <Gallery key={layer.id} layer={layer} mine={mine} view={view} now={now} onRichVein={onRichVein} onShore={onShore} />
      ))}

      {/* the lift's cage runs between the surface and the deepest gallery */}
      <g className="mine-lift" style={{ ['--travel' as string]: `${deepestFloor - 22 - (SURFACE + 4)}px` }}>
        <rect x={SHAFT.x + 4} y={SURFACE + 4} width={SHAFT.w - 8} height="20" rx="2" fill="#7a5233" stroke={OUT} strokeWidth="1.4" />
        <path d={`M${SHAFT.x + 6} ${SURFACE + 12} H${SHAFT.x + SHAFT.w - 6}`} stroke="#c9a46a" strokeWidth="1.2" />
      </g>

      {/* the rock face at the bottom of the shaft, and the pickaxe */}
      <path
        d={`M${SHAFT.x - 2} ${bottom} l6 5 l7 -4 l8 6 l7 -5 l8 4 l4 -3`}
        fill="none"
        stroke={atBottom ? '#4a3626' : '#c98a4a'}
        strokeWidth="2"
        className="mine-face"
      />
      {!atBottom && (
        <g key={swing} className="mine-pickaxe" transform={`translate(${SHAFT.x + SHAFT.w / 2 + 10} ${bottom - 14})`}>
          <path d="M0 0 L-14 10" stroke="#6c4227" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M-20 4 C-16 0 -10 -1 -6 1 C-10 5 -14 9 -17 13 Z" fill="#9aa3a8" stroke={OUT} strokeWidth="1.2" />
        </g>
      )}
      {next && (
        <text x={SHAFT.x + SHAFT.w + 14} y={depthToY(next.depth) - 8} className="mine-label mine-label--next">
          {tMineLayer(next).name}, {next.depth} m
        </text>
      )}
    </svg>
  )
})
