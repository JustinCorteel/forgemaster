import { memo, useEffect, useRef, type Ref } from 'react'
import { MINE_LAYERS, type MineLayerDef, type MineLayerId } from '../data/mine'
import { L } from '../i18n'
import { tMineLayer } from '../i18n/mine'
import type { GameSnapshot } from '../systems/engine'
import { isLayerOpen, MINE_MAX_DEPTH } from '../systems/mine'
import type { MineState } from '../types/game'
import { CANDLE_X, GALLERY_IMAGES, galleryBox, LAMP_X, ORE, rockImage, SHAFT_BOX, SHAFT_IMAGE, STRATA_PATHS } from './mineArt'
import { depthToY, FLOOR, MINE_H, OUT, SHAFT, SURFACE, TUNNEL_END } from './mineGeometry'

// v0.12: grandfather's mine in cross-section. The shaft goes down as it is dug; each layer reached
// has its gallery to the right, with its miners at the far end and its ore piled by the shaft
// (the pile grows when the lift can't keep up). The cage of the lift runs up and down the shaft.
// v0.12.1: the rock, the works above, the shaft and the galleries are painted images (mineArt.ts),
// drawn like the forge; what moves or changes is drawn here, over them.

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

const IRON = '#5c6368'
const CX = SHAFT.x + SHAFT.w / 2
const WHEEL = { y: 10, r: 7.4 }
const CAGE_TOP = SURFACE + 4

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** v0.12: grandfather's miners are dwarves: iron helmet with a nose guard, a beard to the belt, short and broad. */
const DWARF_TUNICS = ['#6c4a2e', '#55633a', '#7a3b2e', '#4f5b6e']
const DWARF_BEARDS = ['#b5562a', '#6b4429', '#a9a39a', '#3a2c24']

function Miner({ x, y, n, look }: { x: number; y: number; n: number; look: number }) {
  const tunic = DWARF_TUNICS[look % DWARF_TUNICS.length]
  const beard = DWARF_BEARDS[(look * 3 + 1) % DWARF_BEARDS.length]
  return (
    <g className="mine-miner" style={{ animationDelay: `${(n % 3) * -0.27}s` }}>
      <g transform={`translate(${x} ${y})`} stroke={OUT} strokeWidth="1.1" strokeLinejoin="round">
        <ellipse cx="0" cy="0.2" rx="8" ry="1.3" fill="#000" fillOpacity="0.45" stroke="none" />
        {/* the pick, raised at the rock at the end of the gallery: an iron head pointed at both ends */}
        <g className="mine-miner__pick">
          <path d="M5 -13.6 L13.6 -22.2" stroke={OUT} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M5 -13.6 L13.6 -22.2" stroke="#8a5a32" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7.4 -25.9 Q19.3 -27.9 17.3 -16 Q15.6 -24.2 7.4 -25.9 Z" fill="#a7b0b5" />
        </g>
        {/* boots, breeches, tunic and belt */}
        <path d="M-6.5 0 V-3.5 H-1 V0 Z M1 0 V-3.5 H6.5 V0 Z" fill="#33231a" />
        <rect x="-5.5" y="-7" width="11" height="4" rx="1" fill="#4a4038" />
        <path d="M-7.5 -5.5 L-6.5 -16.5 Q0 -18.5 6.5 -16.5 L7.5 -5.5 Z" fill={tunic} />
        <rect x="-7.2" y="-9.6" width="14.4" height="2.4" fill="#33231a" />
        <rect x="-1.4" y="-10" width="2.8" height="3.2" rx="0.6" fill="#d9a74a" strokeWidth="0.8" />
        {/* the arm that holds the pick */}
        <path d="M5.2 -16.4 L5.2 -13.8" stroke={OUT} strokeWidth="3.6" strokeLinecap="round" />
        <path d="M5.2 -16.4 L5.2 -13.8" stroke={tunic} strokeWidth="2" strokeLinecap="round" />
        {/* the head: a beard down to the belt, a big nose, an iron helmet with a bronze band and a nose guard */}
        <circle cx="0" cy="-20" r="4.3" fill="#d8a77c" />
        <path
          d="M-4.4 -20.5 Q-5.6 -13 -1.4 -8.6 L0.4 -10.6 L2.4 -8.4 Q6 -13 4.6 -19 Q2.4 -16.8 0 -17.4 Q-2.4 -17.4 -4.4 -20.5 Z"
          fill={beard}
        />
        <circle cx="3.6" cy="-19.4" r="1.3" fill="#c98f66" strokeWidth="0.8" />
        <circle cx="1.3" cy="-19.9" r="0.6" fill={OUT} stroke="none" />
        <path d="M-4.9 -21.6 Q-4.7 -26.8 0 -29.6 Q4.7 -26.8 4.9 -21.6 Z" fill="#8f979c" />
        <path d="M-2.6 -24.4 Q-1.6 -26.9 0.2 -28" stroke="rgba(255,255,255,.45)" strokeWidth="0.9" fill="none" />
        <rect x="-5.5" y="-22.8" width="11" height="2.1" rx="0.8" fill="#b07a3a" />
        <rect x="2.4" y="-22" width="1.2" height="3.6" fill="#8f979c" strokeWidth="0.7" />
        {/* the fist on the haft */}
        <circle cx="5" cy="-13.6" r="1.6" fill="#d8a77c" />
      </g>
    </g>
  )
}

/** The heap of ore by the shaft, lumpy, as high as the lift leaves it (`h`). */
const HEAP: [number, number][] = [
  [0, 0],
  [0.06, 0.3],
  [0.13, 0.42],
  [0.19, 0.62],
  [0.26, 0.7],
  [0.33, 0.86],
  [0.41, 0.9],
  [0.48, 1],
  [0.56, 0.94],
  [0.63, 0.97],
  [0.7, 0.78],
  [0.78, 0.66],
  [0.86, 0.44],
  [0.93, 0.3],
  [1, 0],
]
const HEAP_X = SHAFT.x + SHAFT.w + 2
const HEAP_W = 46
const heapAt = (u: number, v: number, floor: number, h: number) => `${(HEAP_X + u * HEAP_W).toFixed(1)} ${(floor - v * h).toFixed(1)}`

function heapPath(floor: number, h: number): string {
  return `M${HEAP_X} ${floor} ${HEAP.map(([u, v]) => `L${heapAt(u, v, floor, h)}`).join(' ')} Z`
}

/** The lit tops of a few lumps of the heap. */
function heapShine(floor: number, h: number): string {
  return [
    [0.19, 0.62, 0.26, 0.7],
    [0.41, 0.9, 0.48, 1],
    [0.56, 0.94, 0.63, 0.97],
  ]
    .map(([u0, v0, u1, v1]) => `M${heapAt(u0, v0 - 0.04, floor, h)} L${heapAt(u1, v1 - 0.04, floor, h)}`)
    .join(' ')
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
  const box = galleryBox(layer.id)
  const miners = mine.miners[layer.id] ?? 0
  const shown = Math.min(4, miners)
  const t = tMineLayer(layer)
  const ore = ORE[layer.id]
  const extracted = view.flow.extraction[layer.id]
  // The pile by the shaft grows with what the lift leaves behind.
  const pressure = extracted > 0 ? 1 - view.flow.liftShare : 0
  const pile = 5 + 21 * pressure
  const rich = view.richVein?.layer === layer.id ? view.richVein : null
  const cave = view.caveIn?.layer === layer.id ? view.caveIn : null
  const down = !!cave?.downUntil
  // Each gallery has its own crew: the dwarves' tunics and beards shift from one gallery to the next.
  const crew = MINE_LAYERS.findIndex((l) => l.id === layer.id)
  return (
    <g
      className={`mine-gallery${rich?.activeUntil ? ' mine-gallery--rich' : ''}${down ? ' mine-gallery--down' : ''}`}
      data-testid={`gallery-${layer.id}`}
    >
      <image href={GALLERY_IMAGES[layer.id]} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="none" />
      {/* the flames of the lamp and of the candle */}
      <ellipse className="mine-flame" cx={LAMP_X} cy={ceil + 9.8} rx="0.9" ry="1.7" fill="#fff3c4" />
      <ellipse className="mine-flame mine-flame--candle" cx={CANDLE_X} cy={floor - 10.6} rx="0.8" ry="1.5" fill="#ffd27a" />
      {rich?.activeUntil && (
        <rect className="mine-gallery__rich" x={SHAFT.x + SHAFT.w} y={ceil + 3} width={TUNNEL_END - SHAFT.x - SHAFT.w} height={floor - ceil - 4} rx="2" />
      )}
      {/* the ore waiting for the lift */}
      {extracted > 0 && (
        <g className="mine-pile">
          <path d={heapPath(floor, pile)} fill={ore.mid} stroke={OUT} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={heapShine(floor, pile)} fill="none" stroke={ore.light} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {/* the miners at the far end */}
      {Array.from({ length: shown }, (_, k) => (
        <Miner key={k} x={TUNNEL_END - 18 - k * 26} y={floor - 1} n={k} look={k + crew} />
      ))}
      {down && <rect className="mine-gallery__down" x={SHAFT.x + SHAFT.w} y={ceil} width={TUNNEL_END - SHAFT.x - SHAFT.w} height={floor - ceil} />}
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

/**
 * v0.12.1: the frame closes in on the works (the shaft and its galleries), with room above for the
 * Forge/Mine switch, down to a little below the shaft's foot, and grows to the stage's shape.
 * The depth it shows moves in steps, so the frame (and its painted rock) rarely changes.
 */
const FOCUS = { x0: SHAFT.x - 40, x1: TUNNEL_END + 16, top: -38 }
const FOCUS_STEP = 48

function frameFor(aspect: number, bottom: number): { left: number; top: number; width: number; height: number } {
  const focusBottom = Math.min(MINE_H, Math.ceil((Math.max(bottom, SURFACE + 80) + 30) / FOCUS_STEP) * FOCUS_STEP)
  const a = aspect > 0 ? Math.round(aspect * 20) / 20 : 1
  let w = FOCUS.x1 - FOCUS.x0
  let h = focusBottom - FOCUS.top
  if (w / h < a) w = h * a
  else h = w / a
  return { left: Math.round((FOCUS.x0 + FOCUS.x1) / 2 - w / 2), top: FOCUS.top, width: Math.round(w), height: Math.round(h) }
}

/**
 * v0.12.1: the lift's round. The cage goes down to the deepest gallery, loads its ore, comes back up
 * stopping at each gallery on the way to load theirs, and tips it all out at the top. The sheave
 * turns with the rope.
 */
const LIFT_SPEED = 0.11
const LIFT_LOAD = 480
const LIFT_UNLOAD = 700
const WHEEL_DEG = 180 / (Math.PI * WHEEL.r)

interface LiftStop {
  layer: MineLayerId
  /** How far down the cage goes for this gallery. */
  dy: number
}

function liftRound(stops: readonly LiftStop[]) {
  const keys: { t: number; dy: number }[] = [{ t: 0, dy: 0 }]
  let t = 0
  let dy = 0
  const loads: Partial<Record<MineLayerId, number>> = {}
  const move = (to: number) => {
    t += 260 + Math.abs(to - dy) / LIFT_SPEED
    dy = to
    keys.push({ t, dy })
  }
  for (const stop of stops) {
    move(stop.dy)
    loads[stop.layer] = t
    t += LIFT_LOAD
    keys.push({ t, dy })
  }
  move(0)
  const top = t
  t += LIFT_UNLOAD
  keys.push({ t, dy })
  return { keys, total: t, loads, top }
}

/** Lumps of ore in the cage, a row for each gallery it loads at (the deepest at the bottom). */
const LUMP = 'M-2.6 .6 L-1.8 -1.9 L.6 -2.5 L2.6 -1 L2.2 1.6 L-.4 2.3 Z'
const LUMP_ROWS = [15.6, 11.2, 6.8]

function Lift({ stops }: { stops: readonly LiftStop[] }) {
  const cage = useRef<SVGGElement>(null)
  const wheel = useRef<SVGGElement>(null)
  const loads = useRef<Partial<Record<MineLayerId, SVGGElement | null>>>({})
  const key = stops.map((s) => `${s.layer}:${Math.round(s.dy)}`).join('|')
  useEffect(() => {
    if (!key || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) return
    const round = liftRound(
      key.split('|').map((part) => {
        const [layer, dy] = part.split(':')
        return { layer: layer as MineLayerId, dy: Number(dy) }
      }),
    )
    const at = (t: number) => t / round.total
    const options = { duration: round.total, iterations: Infinity }
    const animations = [
      cage.current?.animate(
        round.keys.map((k) => ({ offset: at(k.t), transform: `translateY(${k.dy}px)`, easing: 'ease-in-out' })),
        options,
      ),
      wheel.current?.animate(
        round.keys.map((k) => ({ offset: at(k.t), transform: `rotate(${(k.dy * WHEEL_DEG).toFixed(1)}deg)`, easing: 'ease-in-out' })),
        options,
      ),
      ...Object.entries(round.loads).map(([layer, start]) =>
        loads.current[layer as MineLayerId]?.animate(
          [
            { offset: 0, opacity: 0 },
            { offset: at(start), opacity: 0 },
            { offset: at(start + LIFT_LOAD * 0.7), opacity: 1 },
            { offset: at(round.top), opacity: 1 },
            { offset: at(round.top + LIFT_UNLOAD * 0.6), opacity: 0 },
            { offset: 1, opacity: 0 },
          ],
          options,
        ),
      ),
    ]
    return () => animations.forEach((a) => a?.cancel())
  }, [key])
  return (
    <>
      {/* the cage, on its rope, its lantern lighting the shaft */}
      <g clipPath="url(#mine-cable)">
        <g ref={cage} className="mine-lift">
          <circle cx={CX} cy={CAGE_TOP + 10} r="30" fill="url(#mine-cage-glow)" />
          <path d={`M${CX} ${CAGE_TOP - 5} V${CAGE_TOP - 600}`} stroke="#2a241f" strokeWidth="1.2" />
          <path d={`M${SHAFT.x + 7} ${CAGE_TOP} L${CX} ${CAGE_TOP - 5} L${SHAFT.x + SHAFT.w - 7} ${CAGE_TOP}`} fill="none" stroke={IRON} strokeWidth="1.2" />
          <circle cx={CX} cy={CAGE_TOP - 5} r="1.2" fill="#8d8a86" stroke={OUT} strokeWidth="0.6" />
          <rect x={SHAFT.x + 4} y={CAGE_TOP} width={SHAFT.w - 8} height="20" rx="1.5" fill="url(#mine-cage-wood)" stroke={OUT} strokeWidth="1.4" />
          <rect x={SHAFT.x + 5.5} y={CAGE_TOP + 3} width={SHAFT.w - 11} height="14.6" fill="#140e0a" />
          {/* the ore it carries, a row per gallery */}
          {stops.map((stop, i) => (
            <g
              key={stop.layer}
              ref={(el) => {
                loads.current[stop.layer] = el
              }}
              className="mine-lift__load"
              opacity="0"
              data-testid={`lift-load-${stop.layer}`}
            >
              {[0, 1, 2, 3].map((k) => (
                <path
                  key={k}
                  d={LUMP}
                  transform={`translate(${SHAFT.x + 9.5 + k * 5.8 + (i % 2) * 2.6} ${CAGE_TOP + LUMP_ROWS[i]}) rotate(${k * 47 + i * 30})`}
                  fill={ORE[stop.layer].mid}
                  stroke={OUT}
                  strokeWidth="0.6"
                />
              ))}
              <path
                d={[0, 1, 2, 3].map((k) => `M${SHAFT.x + 8.6 + k * 5.8 + (i % 2) * 2.6} ${CAGE_TOP + LUMP_ROWS[i] - 1.4}h1.6`).join('')}
                stroke={ORE[stop.layer].light}
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </g>
          ))}
          <path
            d={`M${SHAFT.x + 9} ${CAGE_TOP + 4} V${CAGE_TOP + 17} M${SHAFT.x + 13.5} ${CAGE_TOP + 4} V${CAGE_TOP + 17} M${SHAFT.x + 22.5} ${CAGE_TOP + 4} V${CAGE_TOP + 17} M${SHAFT.x + 27} ${CAGE_TOP + 4} V${CAGE_TOP + 17}`}
            stroke="#3a2414"
            strokeWidth="0.9"
          />
          <path d={`M${SHAFT.x + 4} ${CAGE_TOP + 2} H${SHAFT.x + SHAFT.w - 4} M${SHAFT.x + 4} ${CAGE_TOP + 18} H${SHAFT.x + SHAFT.w - 4}`} stroke={IRON} strokeWidth="1.6" />
          <path d={`M${SHAFT.x + 5.4} ${CAGE_TOP} V${CAGE_TOP + 20} M${SHAFT.x + SHAFT.w - 5.4} ${CAGE_TOP} V${CAGE_TOP + 20}`} stroke={IRON} strokeWidth="1.2" />
          <rect x={CX - 1.8} y={CAGE_TOP - 3.4} width="3.6" height="3" rx="0.6" fill="#ffc45e" stroke={OUT} strokeWidth="0.7" />
        </g>
      </g>
      <Wheel innerRef={wheel} />
    </>
  )
}

/** The sheave on top of the headframe: it turns with the rope (Lift). */
function Wheel({ innerRef }: { innerRef: Ref<SVGGElement> }) {
  const spokes = Array.from({ length: 6 }, (_, k) => {
    const a = (k * Math.PI) / 3
    return `M${CX} ${WHEEL.y} L${(CX + Math.cos(a) * (WHEEL.r - 0.8)).toFixed(2)} ${(WHEEL.y + Math.sin(a) * (WHEEL.r - 0.8)).toFixed(2)}`
  }).join(' ')
  return (
    <g ref={innerRef} className="mine-wheel">
      <circle cx={CX} cy={WHEEL.y} r={WHEEL.r} fill="none" stroke={OUT} strokeWidth="3.4" />
      <circle cx={CX} cy={WHEEL.y} r={WHEEL.r} fill="none" stroke={IRON} strokeWidth="1.8" />
      <path d={spokes} stroke="#4a4f53" strokeWidth="1.1" />
      <circle cx={CX} cy={WHEEL.y} r="1.9" fill="#8d8a86" stroke={OUT} strokeWidth="0.8" />
      <path d={`M${CX - 5.6} ${WHEEL.y - 4.6} A${WHEEL.r} ${WHEEL.r} 0 0 1 ${CX + 2.6} ${WHEEL.y - 6.9}`} fill="none" stroke="#a9b2b8" strokeOpacity="0.6" strokeWidth="0.8" />
    </g>
  )
}

export const MineScene = memo(function MineScene({ aspect, mine, view, now, swing, onRichVein, onShore }: Props) {
  const bottom = depthToY(mine.depth)
  const { left, top, width, height } = frameFor(aspect, bottom)
  const next = MINE_LAYERS.find((l) => !isLayerOpen(mine, l)) ?? null
  // The lift stops at every gallery that sends ore, the deepest first.
  const stops: LiftStop[] = MINE_LAYERS.filter((l) => isLayerOpen(mine, l) && view.flow.extraction[l.id] > 0)
    .map((l) => ({ layer: l.id, dy: FLOOR[l.id] - 22 - CAGE_TOP }))
    .reverse()
  const atBottom = mine.depth >= MINE_MAX_DEPTH - 1e-9
  // The rock face at the bottom of the shaft: a ragged pocket, still being dug.
  const jag = `M${SHAFT.x} ${bottom} l6 5 l7 -4 l8 6 l7 -5 l8 4`
  return (
    <svg className="mine-scene" viewBox={`${left} ${top} ${width} ${height}`} preserveAspectRatio="xMidYMin meet" role="img">
      <title>{L('Grandfather’s mine, in cross-section', 'La mine de grand-père, en coupe')}</title>
      <defs>
        <clipPath id="mine-dug">
          <rect x={SHAFT.x} y={SURFACE} width={SHAFT.w} height={Math.max(0, bottom - SURFACE)} />
        </clipPath>
        <clipPath id="mine-cable">
          <rect x={SHAFT.x} y={WHEEL.y + WHEEL.r} width={SHAFT.w} height={MINE_H} />
        </clipPath>
        <radialGradient id="mine-cage-glow">
          <stop offset="0" stopColor="#ffb860" stopOpacity="0.34" />
          <stop offset="1" stopColor="#ffb860" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mine-cage-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#80552f" />
          <stop offset="1" stopColor="#4e321e" />
        </linearGradient>
      </defs>

      {/* the rock, the sky and the works above (a painted image), then a shade over the layers not reached */}
      <rect x={left} y={top} width={width} height={height} fill="#0b0a0c" />
      <image href={rockImage(left, top, width, height)} x={left} y={top} width={width} height={height} preserveAspectRatio="none" />
      {MINE_LAYERS.filter((l) => !isLayerOpen(mine, l)).map((l) => (
        <path key={l.id} d={STRATA_PATHS[l.id]} fill="#060506" opacity={l.id === next?.id ? 0.3 : 0.62} />
      ))}

      {/* the shaft, timbered, as deep as it is dug, and its rock face */}
      <image
        href={SHAFT_IMAGE}
        x={SHAFT_BOX.x}
        y={SHAFT_BOX.y}
        width={SHAFT_BOX.w}
        height={SHAFT_BOX.h}
        preserveAspectRatio="none"
        clipPath="url(#mine-dug)"
      />
      <path d={`${jag} L${SHAFT.x + SHAFT.w} ${bottom} Z`} fill="#0d0a08" />
      <path d={jag} fill="none" stroke={atBottom ? '#4a3626' : '#c98a4a'} strokeWidth="2" strokeLinejoin="round" className="mine-face" />

      {MINE_LAYERS.filter((l) => isLayerOpen(mine, l)).map((layer) => (
        <Gallery key={layer.id} layer={layer} mine={mine} view={view} now={now} onRichVein={onRichVein} onShore={onShore} />
      ))}

      <Lift stops={stops} />

      {!atBottom && (
        <g transform={`translate(${CX + 10} ${bottom - 14})`}>
          {/* the pick swings down about the grip and strikes the face */}
          <g key={swing} className="mine-pickaxe">
            <path d="M0 0 L-13 9" stroke={OUT} strokeWidth="4.6" strokeLinecap="round" />
            <path d="M0 0 L-13 9" stroke="#8a5a32" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M-6.2 15.2 Q-20.9 14.5 -16.5 0.5 Q-15.3 10.6 -6.2 15.2 Z" fill="#b8c0c4" stroke={OUT} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          {swing > 0 && (
            <g key={`chips-${swing}`} className="mine-chips" transform="translate(-6 15)">
              {[
                [-9, -8],
                [2, -11],
                [9, -6],
                [-4, -13],
              ].map(([dx, dy], i) => (
                <path
                  key={i}
                  d="M-1.2 0 L0 -1.4 L1.3 -.2 L.4 1.2 Z"
                  fill={i % 2 ? '#9a8a78' : '#6d5e50'}
                  style={{ ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px` }}
                />
              ))}
            </g>
          )}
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
