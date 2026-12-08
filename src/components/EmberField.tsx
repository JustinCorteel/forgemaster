import { useEffect, useRef } from 'react'
import { HEARTH, prefersReducedMotion, sceneToPixels } from './forgeScene'

interface Props {
  /** Passive production per second: more output, more embers. */
  production: number
  /** Combo heat, 0..1. */
  heat: number
  /** v0.8.1: a production bonus runs, the fire roars and throws many more embers. */
  roar?: boolean
  /** Hot bar position in stage pixels, or null if unknown. */
  getHotBar: () => { x: number; y: number } | null
}

interface Particle {
  kind: 'ember' | 'smoke'
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  sway: number
  swayFreq: number
  phase: number
}

const MAX_EMBERS = 110
const MAX_SMOKE = 12
/** Embers are drawn at 30 fps: plenty for soft particles, half the cost. */
const FRAME_MS = 1000 / 30

/** Rising embers and faint smoke, drawn on a canvas behind the anvil. */
export function EmberField({ production, heat, getHotBar, roar = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const inputs = useRef({ production, heat, getHotBar, roar })

  useEffect(() => {
    inputs.current = { production, heat, getHotBar, roar }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || prefersReducedMotion()) return

    let width = 0
    let height = 0
    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    // Pre-rendered soft smoke puff.
    const puff = document.createElement('canvas')
    puff.width = puff.height = 64
    const pctx = puff.getContext('2d')
    if (pctx) {
      const g = pctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, 'rgba(120,105,95,1)')
      g.addColorStop(1, 'rgba(120,105,95,0)')
      pctx.fillStyle = g
      pctx.fillRect(0, 0, 64, 64)
    }

    // Pre-rendered ember: warm halo + bright core, drawn with one drawImage per particle.
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 32
    const sctx = sprite.getContext('2d')
    if (sctx) {
      const halo = sctx.createRadialGradient(16, 16, 0, 16, 16, 16)
      halo.addColorStop(0, 'rgba(255,236,190,1)')
      halo.addColorStop(0.18, 'rgba(255,190,110,0.9)')
      halo.addColorStop(0.35, 'rgba(255,120,40,0.28)')
      halo.addColorStop(1, 'rgba(255,100,30,0)')
      sctx.fillStyle = halo
      sctx.fillRect(0, 0, 32, 32)
    }

    const particles: Particle[] = []
    let smokeCount = 0
    let hearthAcc = 0
    let barAcc = 0
    let smokeAcc = 0
    let last = performance.now()
    let raf = 0
    let sinceDraw = 0

    const spawnEmber = (x: number, y: number, spreadX: number, speed: number) => {
      if (particles.length - smokeCount >= MAX_EMBERS) return
      particles.push({
        kind: 'ember',
        x: x + (Math.random() - 0.5) * 2 * spreadX,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 14,
        vy: -(speed * (0.6 + Math.random() * 0.8)),
        age: 0,
        life: 1.8 + Math.random() * 2.6,
        size: 0.9 + Math.random() * 1.7,
        sway: 6 + Math.random() * 16,
        swayFreq: 1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      })
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      sinceDraw += now - last
      last = now
      if (sinceDraw < FRAME_MS - 1) return
      const dt = Math.min(0.08, sinceDraw / 1000)
      sinceDraw = 0
      const { production: pps, heat: h, getHotBar: hot, roar: roaring } = inputs.current
      const toPx = sceneToPixels(width, height)
      const hearth = toPx(HEARTH.x, HEARTH.y)
      const smokeOrigin = toPx(HEARTH.x, HEARTH.smokeY)
      const spread = HEARTH.halfWidth * hearth.scale

      // Emission rates per second.
      hearthAcc += dt * (4 + Math.min(14, Math.log10(1 + pps) * 2.2) + h * 8 + (roaring ? 14 : 0))
      barAcc += dt * (0.5 + h * 5)
      smokeAcc += dt * 0.55
      while (hearthAcc >= 1) {
        hearthAcc -= 1
        spawnEmber(hearth.x, hearth.y, spread, 55 * hearth.scale + 25)
      }
      const bar = hot()
      while (barAcc >= 1) {
        barAcc -= 1
        if (bar) spawnEmber(bar.x, bar.y, 34, 40)
      }
      while (smokeAcc >= 1) {
        smokeAcc -= 1
        if (smokeCount < MAX_SMOKE) {
          smokeCount++
          particles.push({
            kind: 'smoke',
            x: smokeOrigin.x + (Math.random() - 0.5) * 40 * hearth.scale,
            y: smokeOrigin.y,
            vx: 4 + Math.random() * 6,
            vy: -(12 + Math.random() * 10),
            age: 0,
            life: 7 + Math.random() * 4,
            size: 22 * hearth.scale + 10,
            sway: 8,
            swayFreq: 0.3,
            phase: Math.random() * Math.PI * 2,
          })
        }
      }

      ctx.clearRect(0, 0, width, height)

      // Smoke first, normal blending.
      ctx.globalCompositeOperation = 'source-over'
      for (const p of particles) {
        if (p.kind !== 'smoke') continue
        const t = p.age / p.life
        const alpha = Math.sin(Math.PI * t) * 0.07
        const r = p.size * (1 + t * 2.2)
        ctx.globalAlpha = alpha
        ctx.drawImage(puff, p.x - r, p.y - r, r * 2, r * 2)
      }

      // Embers, additive.
      ctx.globalCompositeOperation = 'lighter'
      for (const p of particles) {
        if (p.kind !== 'ember') continue
        const t = p.age / p.life
        const flicker = 0.65 + 0.35 * Math.sin(p.age * 18 + p.phase)
        ctx.globalAlpha = (1 - t) * (t < 0.08 ? t / 0.08 : 1) * flicker
        const r = p.size * (1 - t * 0.5) * 4
        ctx.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'

      // Update.
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.age += dt
        if (p.age >= p.life || p.y < -20) {
          if (p.kind === 'smoke') smokeCount--
          particles.splice(i, 1)
          continue
        }
        p.x += (p.vx + Math.sin(p.age * p.swayFreq + p.phase) * p.sway) * dt
        p.y += p.vy * dt
        if (p.kind === 'ember') p.vy *= 1 - 0.25 * dt // embers slow down as they cool
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} className="forge-embers" aria-hidden="true" />
}
