import {
  memo,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react'
import { BACKDROP_IMAGE } from './backdropArt'
import { HEARTH, HEARTH_TABLE, prefersReducedMotion, sceneToPixels } from './forgeScene'
import { cog, GEARS, workshopBox, workshopImage } from './workshopProps'

/** The swing started by the last strike on each hanging tool (restarted, never stacked). */
const toolSwings = new WeakMap<Element, Animation>()

export interface BackdropHandle {
  /** React to a strike on the anvil: tools swing, the hearth flares. */
  strike(heat: number): void
}

// Performance note: everything that moves lives in small, separately composited layers
// (fire, tool rack, light overlays). The wall is a background image (see backdropArt.ts).

/** Fire layer bounds and tool rack bounds, in scene units (viewBox 0 0 1000 600). */
const FIRE_BOX = { x0: 146, y0: 180, x1: 374, y1: HEARTH_TABLE.y }
const RACK_BOX = { x0: 700, y0: 160, x1: 976, y1: 340 }

// Flames: x offset from the hearth centre, height, half-width, duration (s), delay (s).
const FLAMES = [
  { x: -56, h: 80, w: 24, d: 1.3, delay: -0.4, core: false },
  { x: -20, h: 118, w: 31, d: 1.05, delay: -0.1, core: false },
  { x: 18, h: 132, w: 34, d: 1.25, delay: -0.7, core: false },
  { x: 54, h: 94, w: 26, d: 0.95, delay: -0.3, core: false },
  { x: -34, h: 58, w: 16, d: 0.8, delay: -0.2, core: true },
  { x: 4, h: 80, w: 20, d: 0.9, delay: -0.5, core: true },
  { x: 38, h: 60, w: 15, d: 0.75, delay: -0.15, core: true },
]

function flamePath(h: number, w: number): string {
  return `M${-w} 0 C${-w} ${-h * 0.38} ${-w * 0.25} ${-h * 0.55} ${w * 0.1} ${-h} C${w * 0.45} ${-h * 0.62} ${w} ${-h * 0.4} ${w} 0 Z`
}

// Tools hanging from the rack: peg x, and the drawing relative to the peg.
const TOOLS: { x: number; draw: ReactNode }[] = [
  {
    x: 742,
    draw: (
      <>
        <path d="M0 4 L-13 118 M0 4 L13 118" stroke="#1d140e" strokeWidth="5.6" strokeLinecap="round" />
        <path d="M0 4 L-13 118 M0 4 L13 118" stroke="#5b534c" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M-13 118 C-18 128 -10 136 -4 134 M13 118 C18 128 10 136 4 134" stroke="#3a3530" strokeWidth="4" fill="none" />
        <circle cx="0" cy="40" r="4" fill="#6b4a2c" />
      </>
    ),
  },
  {
    x: 806,
    draw: (
      <>
        <path d="M0 4 V96" stroke="#24170f" strokeWidth="6.6" strokeLinecap="round" />
        <path d="M0 4 V96" stroke="#5a3a24" strokeWidth="4" strokeLinecap="round" />
        <rect x="-17" y="92" width="34" height="18" rx="2" fill="#3a3632" stroke="#1d140e" strokeWidth="1.6" />
        <path d="M-13 96 H11" stroke="#7d756d" strokeWidth="1.5" />
      </>
    ),
  },
  {
    x: 866,
    draw: (
      <>
        <path d="M0 4 V30" stroke="#4a3a2c" strokeWidth="2" />
        <path d="M-16 34 C-20 74 20 74 16 34" stroke="#1d140e" strokeWidth="8.4" fill="none" strokeLinecap="round" />
        <path d="M-16 34 C-20 74 20 74 16 34" stroke="#5b534c" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    x: 928,
    draw: (
      <>
        <path d="M0 4 V104" stroke="#1d140e" strokeWidth="4.8" strokeLinecap="round" />
        <path d="M0 4 V104" stroke="#58504a" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="0" cy="114" rx="15" ry="11" fill="#2f2b28" stroke="#1d140e" strokeWidth="1.6" />
        <path d="M-9 110 C-4 106 4 106 9 110" stroke="#7d756d" strokeWidth="1.5" fill="none" />
      </>
    ),
  },
]

type Box = { x0: number; y0: number; x1: number; y1: number }

/**
 * The workshop behind the anvil: brick wall, a hearth with live fire, hanging tools, and (v0.8)
 * what your workers bring into it. `workshop` lists those props' ids, comma-separated, so the
 * backdrop only re-renders when one arrives.
 */
export const ForgeBackdrop = memo(function ForgeBackdrop({
  ref,
  workshop = '',
  roar = false,
  song = false,
}: {
  ref?: Ref<BackdropHandle>
  workshop?: string
  /** v0.8.1: a production bonus runs: the fire roars. */
  roar?: boolean
  /** v0.8.1: the crystal sings: the fire turns crystal blue. */
  song?: boolean
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const ids = useMemo(() => (workshop ? workshop.split(',') : []), [workshop])
  const propsImage = useMemo(() => workshopImage(ids), [ids])
  // A prop that arrives while you play is greeted by a short glow (not the ones already there).
  const known = useRef<Set<string> | null>(null)
  const [arrivals, setArrivals] = useState<string[]>([])
  useEffect(() => {
    if (!known.current) {
      known.current = new Set(ids)
      return
    }
    const fresh = ids.filter((id) => !known.current!.has(id))
    for (const id of fresh) known.current.add(id)
    if (!fresh.length) return
    setArrivals((a) => [...a, ...fresh])
    const timer = setTimeout(() => setArrivals((a) => a.filter((id) => !fresh.includes(id))), 1800)
    return () => clearTimeout(timer)
  }, [ids])
  const toolsRef = useRef<SVGGElement>(null)
  const flareRef = useRef<HTMLDivElement>(null)
  const flip = useRef(1)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const toPx = sceneToPixels(size.w, size.h)
  const place = (b: Box): CSSProperties => {
    const a = toPx(b.x0, b.y0)
    const c = toPx(b.x1, b.y1)
    return { left: a.x, top: a.y, width: c.x - a.x, height: c.y - a.y }
  }
  const viewBox = (b: Box) => `${b.x0} ${b.y0} ${b.x1 - b.x0} ${b.y1 - b.y0}`

  useImperativeHandle(
    ref,
    () => ({
      strike(heat: number) {
        flareRef.current?.animate([{ opacity: 0.35 + heat * 0.35 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
        if (prefersReducedMotion()) return
        flip.current = -flip.current
        const tools = toolsRef.current?.querySelectorAll<SVGGElement>('.fb-tool') ?? []
        tools.forEach((tool, i) => {
          const amp = (1.6 + heat * 2.4) * (i % 2 === 0 ? 1 : -1) * flip.current * (0.8 + Math.random() * 0.4)
          toolSwings.get(tool)?.cancel()
          const swing = tool.animate(
            [
              { transform: 'rotate(0deg)' },
              { transform: `rotate(${amp}deg)`, offset: 0.18 },
              { transform: `rotate(${-amp * 0.55}deg)`, offset: 0.45 },
              { transform: `rotate(${amp * 0.25}deg)`, offset: 0.72 },
              { transform: 'rotate(0deg)' },
            ],
            { duration: 1100 + i * 60, delay: i * 25, easing: 'ease-out' },
          )
          toolSwings.set(tool, swing)
        })
      },
    }),
    [],
  )

  const ready = size.w > 0
  const hearth = toPx(HEARTH.x, HEARTH.y)
  const lightPosition = ready
    ? ({ '--hearth-x': `${(hearth.x / size.w) * 100}%`, '--hearth-y': `${(hearth.y / size.h) * 100}%` } as CSSProperties)
    : undefined
  return (
    <div
      className="forge-backdrop"
      ref={wrapRef}
      style={lightPosition}
      aria-hidden="true"
      data-roar={roar || undefined}
      data-song={song || undefined}
      data-testid="forge-backdrop"
    >
      {/* Static scene: an image, rasterised once per size */}
      <div className="fb-static" style={{ backgroundImage: BACKDROP_IMAGE }} />
      {/* What the workers brought (v0.8): one more image, rebuilt only when something arrives */}
      {propsImage && (
        <div className="fb-static fb-props" style={{ backgroundImage: propsImage }} data-testid="workshop-props" data-props={workshop} />
      )}

      {ready && (
        <>
          {/* Fire: a small layer of its own, so only it repaints */}
          <div className={`fb-fire${ids.includes('hood') ? ' fb-fire--hot' : ''}`} style={place(FIRE_BOX)}>
            <div className="fb-fire__glow" />
            <svg viewBox={viewBox(FIRE_BOX)} preserveAspectRatio="none" focusable="false">
              <defs>
                <linearGradient id="fb-flame" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" stopColor="#ffc56a" />
                  <stop offset="0.35" stopColor="#f2873a" />
                  <stop offset="0.75" stopColor="#c94a1b" stopOpacity="0.8" />
                  <stop offset="1" stopColor="#a8380f" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="fb-core" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" stopColor="#ffe9b0" />
                  <stop offset="0.6" stopColor="#ffc163" />
                  <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="fb-coalbed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#f09a45" />
                  <stop offset="0.55" stopColor="#a63c16" />
                  <stop offset="1" stopColor="#3a120a" />
                </linearGradient>
              </defs>
              <g className="fb-flames">
                {FLAMES.map((f, i) => (
                  <g key={i} transform={`translate(${HEARTH.x + f.x} ${HEARTH.y + 6})`}>
                    <path
                      className="fb-flame"
                      d={flamePath(f.h, f.w)}
                      fill={f.core ? 'url(#fb-core)' : 'url(#fb-flame)'}
                      opacity={f.core ? 0.8 : 0.85}
                      style={{ '--d': `${f.d}s`, animationDelay: `${f.delay}s` } as CSSProperties}
                    />
                  </g>
                ))}
              </g>
              <path
                d="M150 362 Q172 338 198 348 Q222 330 250 344 Q276 328 304 342 Q332 332 370 362 Z"
                fill="url(#fb-coalbed)"
                stroke="#1a0c06"
                strokeWidth="2"
              />
            </svg>
            <div className="fb-fire__flare" ref={flareRef} />
          </div>

          {/* Tool rack: its own layer, animates only after a strike */}
          <svg className="fb-rack" style={place(RACK_BOX)} viewBox={viewBox(RACK_BOX)} preserveAspectRatio="none" focusable="false">
            <g ref={toolsRef}>
              {TOOLS.map((t, i) => (
                <g key={i} transform={`translate(${t.x} 178)`}>
                  <circle r="4.5" fill="#4a3a2c" stroke="#120b07" strokeWidth="1.5" />
                  <g className="fb-tool">{t.draw}</g>
                </g>
              ))}
            </g>
          </svg>

          {ids.includes('gears') && (
            // Mechanical Hammers: two cogs turning on the wall, a layer of their own.
            <svg className="fb-gears" style={place(GEARS.box)} viewBox={viewBox(GEARS.box)} preserveAspectRatio="none" focusable="false">
              <g transform={`translate(${GEARS.small.x} ${GEARS.small.y})`}>
                <g className="fb-cog fb-cog--small" dangerouslySetInnerHTML={{ __html: cog(GEARS.small.r, GEARS.small.teeth) }} />
              </g>
              <g transform={`translate(${GEARS.big.x} ${GEARS.big.y})`}>
                <g className="fb-cog fb-cog--big" dangerouslySetInnerHTML={{ __html: cog(GEARS.big.r, GEARS.big.teeth) }} />
              </g>
            </svg>
          )}

          {arrivals.map((id) => {
            const box = workshopBox(id)
            return box ? <div key={id} className="fb-arrival" style={place(box)} /> : null
          })}
        </>
      )}

      {/* Light overlays: opacity-only animations, handled by the compositor */}
      <div className="fb-firelight" />
      {/* v0.8.1: the roaring fire's light, only seen during a production bonus */}
      <div className="fb-roarlight" />
      <div className="fb-vignette" />
    </div>
  )
})
