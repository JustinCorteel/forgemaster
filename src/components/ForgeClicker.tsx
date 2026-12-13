import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { EVENTS } from '../data/events'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import type { ActiveEffect, ComboView, SpawnedEvent } from '../types/game'
import { L } from '../i18n'
import { tComboTier, tEffectName, tEvent } from '../i18n/data'
import { formatDuration, formatNumber, formatPercent, formatRate } from '../utils/format'
import { CRYSTAL_SONG, getAnvilForm } from '../systems/anvil'
import { getToolLevel } from '../systems/tools'
import { getSocketCount } from '../systems/hammer'
import { RUNE_MAP, type RuneId } from '../data/hammer'
import { Anvil } from './Anvil'
import { IMPACT_POINT } from './anvilGeometry'
import { EmberField } from './EmberField'
import { ForgeBackdrop, type BackdropHandle } from './ForgeBackdrop'
import { workshopFor } from './workshopProps'
import { prefersReducedMotion } from './forgeScene'
import { PlaceSwitch, type Place } from './MineView'
import { FloatingNumber, type FloatItem } from './FloatingNumber'
import { GoalLine } from './GoalLine'
import { Icon } from './Icon'
import { byTestId, flash, pop, shake } from './juice'
import { MerchantDialog } from './MerchantDialog'
import { RecordStamp } from './RecordStamp'
import { RelicBanner } from './RelicBanner'

interface Props {
  snapshot: GameSnapshot
  engine: GameEngine
  /** v0.12: the Forge | Mine switch at the top of the scene. */
  onPlace?: (place: Place) => void
}

/** Bar temperature: each strike heats it, it starts cooling shortly after the last one. */
const TEMP = {
  perStrike: 0.17,
  holdMs: 280,
  /** Time constant of the cooling (seconds): about 8 s from white hot to cold iron. */
  coolSeconds: 2.8,
  /** Steam puffs when the bar goes cold after having been at least this hot. */
  steamAfter: 0.5,
  steamBelow: 0.1,
}
/** Hammer resting angle (CSS) and how long after the last strike it starts idling. */
const REST_DEG = 24
const IDLE_DELAY_MS = 1300

function currentAngle(el: Element | null): number {
  if (!el) return REST_DEG
  const m = getComputedStyle(el).transform
  const match = m.match(/matrix\(([^,]+),\s*([^,]+)/)
  return match ? (Math.atan2(Number(match[2]), Number(match[1])) * 180) / Math.PI : REST_DEG
}

export function ForgeClicker({ snapshot, engine, onPlace }: Props) {
  // What the workers brought into the forge (v0.8), as a string so the backdrop re-renders only when it changes.
  const workshop = workshopFor(snapshot.state).join(',')
  // Bonuses you can see (v0.8.1): a strike bonus makes the hammer epic, a production bonus makes
  // the fire roar (crystal blue while the crystal sings).
  const running = snapshot.effects.filter((e) => e.endsAt > snapshot.now)
  const strikeBonus = running.some((e) => e.kind === 'clickFrenzy')
    ? 'fire'
    : running.some((e) => e.kind === 'luck')
      ? 'luck'
      : running.some((e) => e.kind === 'comboLock')
        ? 'steady'
        : null
  const roar = running.some((e) => e.kind === 'productionFrenzy')
  const song = running.some((e) => e.name === CRYSTAL_SONG)
  const strikeBonusRef = useRef(strikeBonus)
  strikeBonusRef.current = strikeBonus
  const trailRef = useRef<SVGPathElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const artRef = useRef<HTMLButtonElement>(null)
  const hammerRef = useRef<SVGGElement>(null)
  const anvilRef = useRef<SVGGElement>(null)
  const ingotRef = useRef<SVGGElement>(null)
  const backdropRef = useRef<BackdropHandle>(null)
  const [floats, setFloats] = useState<FloatItem[]>([])
  const [merchantOpen, setMerchantOpen] = useState(false)
  const floatId = useRef(0)

  const temp = useRef(0)
  const peakTemp = useRef(0)
  const lastStrikeAt = useRef(-Infinity)
  const coolFrame = useRef<number | null>(null)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hovering = useRef(false)
  const lastTier = useRef<string | null>(null)
  const idleAnim = useRef<Animation | null>(null)
  const strikeAnim = useRef<Animation | null>(null)
  /** Stage position and impact point, measured on resize/scroll instead of on every frame. */
  const geometry = useRef<{ impact: { x: number; y: number } | null; left: number; top: number }>({
    impact: null,
    left: 0,
    top: 0,
  })

  const addFloat = useCallback(
    (x: number, y: number, text: string, variant: FloatItem['variant'], scale?: number) => {
      const id = ++floatId.current
      setFloats((list) => [...list.slice(-24), { id, x, y, text, variant, scale }])
    },
    [],
  )
  const removeFloat = useCallback((id: number) => setFloats((list) => list.filter((f) => f.id !== id)), [])

  const measure = useCallback(() => {
    const stage = stageRef.current?.getBoundingClientRect()
    const art = artRef.current?.querySelector('svg')?.getBoundingClientRect()
    if (!stage || !art) return
    // The drawing is the square the SVG box fits around its centre (xMidYMid meet), even if the
    // box itself is not quite square.
    const side = Math.min(art.width, art.height)
    geometry.current = {
      impact: {
        x: art.left - stage.left + (art.width - side) / 2 + side * IMPACT_POINT.x,
        y: art.top - stage.top + (art.height - side) / 2 + side * IMPACT_POINT.y,
      },
      left: stage.left,
      top: stage.top,
    }
  }, [])

  useEffect(() => {
    measure()
    const observer = new ResizeObserver(measure)
    if (stageRef.current) observer.observe(stageRef.current)
    const svg = artRef.current?.querySelector('svg')
    if (svg) observer.observe(svg)
    window.addEventListener('scroll', measure, { passive: true, capture: true })
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', measure, { capture: true })
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  /** Impact point in stage pixels (cached: reading layout every frame is expensive). */
  const impactPoint = useCallback((): { x: number; y: number } | null => geometry.current.impact, [])

  // ---------------------------------------------------------------- bar temperature

  const spawnSteam = useCallback(() => {
    const layer = fxRef.current
    const at = impactPoint()
    if (!layer || !at || prefersReducedMotion()) return
    for (let i = 0; i < 4; i++) {
      const puff = document.createElement('span')
      puff.className = 'steam'
      puff.style.left = `${at.x + (i - 1.5) * 18 + (Math.random() - 0.5) * 10}px`
      puff.style.top = `${at.y - 4}px`
      puff.style.setProperty('--dx', `${(Math.random() - 0.5) * 30}px`)
      puff.style.setProperty('--dur', `${1300 + Math.random() * 700}ms`)
      puff.style.animationDelay = `${i * 90}ms`
      puff.addEventListener('animationend', () => puff.remove())
      layer.appendChild(puff)
    }
  }, [impactPoint])

  const applyTemp = useCallback(() => {
    ingotRef.current?.style.setProperty('--temp', temp.current.toFixed(3))
  }, [])

  /** One animation-frame loop that runs only while the bar is warm. */
  const startCooling = useCallback(() => {
    if (coolFrame.current !== null) return
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (now - lastStrikeAt.current > TEMP.holdMs) {
        temp.current *= Math.exp(-dt / TEMP.coolSeconds)
        if (temp.current < TEMP.steamBelow && peakTemp.current >= TEMP.steamAfter) {
          peakTemp.current = 0
          spawnSteam()
          sound.hiss()
        }
        if (temp.current < 0.004) temp.current = 0
      }
      applyTemp()
      coolFrame.current = temp.current > 0 ? requestAnimationFrame(step) : null
    }
    coolFrame.current = requestAnimationFrame(step)
  }, [applyTemp, spawnSteam])

  const heatUp = useCallback(() => {
    temp.current = Math.min(1, temp.current + TEMP.perStrike)
    peakTemp.current = Math.max(peakTemp.current, temp.current)
    lastStrikeAt.current = performance.now()
    applyTemp()
    startCooling()
  }, [applyTemp, startCooling])

  // ---------------------------------------------------------------- hammer idle

  const stopIdle = useCallback(() => {
    if (idleTimer.current !== null) clearTimeout(idleTimer.current)
    idleTimer.current = null
    idleAnim.current?.cancel()
    idleAnim.current = null
  }, [])

  /** Slow breathing sway while nobody strikes; a raised, twitchy "ready" stance on hover. */
  const startIdle = useCallback(() => {
    const hammer = hammerRef.current
    if (!hammer || prefersReducedMotion()) return
    stopIdle()
    const from = currentAngle(hammer)
    const anim = hovering.current
      ? hammer.animate(
          [
            { transform: `rotate(${from}deg)`, easing: 'cubic-bezier(.3,0,.2,1)' },
            { transform: 'rotate(36deg)', offset: 0.25, easing: 'ease-in-out' },
            { transform: 'rotate(33deg)', offset: 0.55, easing: 'ease-in-out' },
            { transform: 'rotate(36deg)', offset: 0.8, easing: 'ease-in-out' },
            { transform: 'rotate(35deg)' },
          ],
          { duration: 900, fill: 'forwards' },
        )
      : hammer.animate(
          [
            { transform: `rotate(${from}deg)`, easing: 'ease-in-out' },
            { transform: 'rotate(29deg)', offset: 0.42, easing: 'ease-in-out' },
            { transform: 'rotate(21.5deg)', offset: 0.82, easing: 'ease-in-out' },
            { transform: `rotate(${REST_DEG}deg)` },
          ],
          { duration: 3200, iterations: Infinity },
        )
    idleAnim.current = anim
  }, [stopIdle])

  const scheduleIdle = useCallback(
    (delay = IDLE_DELAY_MS) => {
      if (idleTimer.current !== null) clearTimeout(idleTimer.current)
      idleTimer.current = setTimeout(startIdle, delay)
    },
    [startIdle],
  )

  useEffect(() => {
    scheduleIdle(600)
    return () => {
      stopIdle()
      if (coolFrame.current !== null) cancelAnimationFrame(coolFrame.current)
    }
  }, [scheduleIdle, stopIdle])

  // ---------------------------------------------------------------- the anvil striking on its own

  const autoStrikes = snapshot.anvil.autoStrikes
  const seenAutoStrikes = useRef(autoStrikes)
  useEffect(() => {
    if (autoStrikes <= seenAutoStrikes.current) return
    seenAutoStrikes.current = autoStrikes
    const at = impactPoint()
    if (!at) return
    // The anvil rings by itself: a soft flash on the bar, a few sparks, a small number.
    ingotRef.current?.animate([{ filter: 'brightness(1.35)' }, { filter: 'brightness(1)' }], {
      duration: 220,
      easing: 'ease-out',
    })
    if (!prefersReducedMotion()) {
      const layer = fxRef.current
      if (layer && layer.childElementCount < 60) {
        for (let i = 0; i < 3; i++) {
          const sp = document.createElement('span')
          sp.className = 'spark'
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI
          const dist = 20 + Math.random() * 30
          sp.style.left = `${at.x + (Math.random() - 0.5) * 50}px`
          sp.style.top = `${at.y}px`
          sp.style.setProperty('--dx', `${Math.cos(angle) * dist}px`)
          sp.style.setProperty('--dy', `${Math.sin(angle) * dist}px`)
          sp.style.setProperty('--dur', '360ms')
          sp.addEventListener('animationend', () => sp.remove())
          layer.appendChild(sp)
        }
      }
    }
    addFloat(at.x + (Math.random() - 0.5) * 80, at.y - 30, `+${formatRate(snapshot.anvil.autoIncome / Math.max(1, snapshot.anvil.autoPerSecond))}`, 'auto')
  }, [autoStrikes, addFloat, impactPoint, snapshot.anvil.autoIncome, snapshot.anvil.autoPerSecond])

  // ---------------------------------------------------------------- strike

  const playStrikeAnimation = (hotness: number) => {
    const reduced = prefersReducedMotion()
    const hammer = hammerRef.current
    const from = Math.max(14, currentAngle(hammer))
    stopIdle()
    strikeAnim.current?.cancel()
    if (!reduced) {
      // From wherever the hammer is (idle sway, raised on hover): accelerate into the bar,
      // then a damped lift back to rest.
      strikeAnim.current = hammer?.animate(
        [
          { transform: `rotate(${from}deg)`, easing: 'cubic-bezier(.55,0,1,.45)' },
          { transform: 'rotate(-1.5deg)', offset: 0.2, easing: 'cubic-bezier(.15,.7,.3,1)' },
          { transform: `rotate(${REST_DEG + 6}deg)`, offset: 0.7, easing: 'ease-in-out' },
          { transform: `rotate(${REST_DEG}deg)` },
        ],
        { duration: 340 },
      ) ?? null
      anvilRef.current?.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(2.5px)', offset: 0.25 }, { transform: 'translateY(0)' }],
        { duration: 150 },
      )
      // A strike bonus leaves a streak behind the head as it comes down (v0.8.1).
      if (strikeBonusRef.current) {
        // An afterimage of the downswing: it lights up as the head lands (about 68 ms in), above it,
        // and is gone a tenth of a second later.
        trailRef.current?.animate(
          [{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 0.95, offset: 0.32 }, { opacity: 0, offset: 0.75 }, { opacity: 0 }],
          { duration: 220, easing: 'ease-out' },
        )
      }
    }
    ingotRef.current?.animate(
      [{ filter: `brightness(${1.5 + hotness * 0.6})` }, { filter: 'brightness(1)' }],
      { duration: 260, easing: 'ease-out' },
    )
    scheduleIdle()
  }

  const spawnSparks = (x: number, y: number, count: number, hotness: number) => {
    const layer = fxRef.current
    if (!layer || prefersReducedMotion() || layer.childElementCount > 90) return
    const ring = document.createElement('span')
    ring.className = 'impact-ring'
    ring.style.left = `${x}px`
    ring.style.top = `${y}px`
    ring.style.opacity = String(0.35 + hotness * 0.65)
    ring.addEventListener('animationend', () => ring.remove())
    layer.appendChild(ring)
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span')
      s.className = 'spark'
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5
      const dist = (30 + Math.random() * 60) * (0.7 + hotness * 0.6)
      s.style.left = `${x + (Math.random() - 0.5) * 40}px`
      s.style.top = `${y}px`
      s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`)
      s.style.setProperty('--dy', `${Math.sin(angle) * dist}px`)
      s.style.setProperty('--dur', `${380 + Math.random() * 260}ms`)
      s.addEventListener('animationend', () => s.remove())
      layer.appendChild(s)
    }
  }

  const strike = (clientX?: number, clientY?: number) => {
    const result = engine.click()
    heatUp()
    const hotness = temp.current
    sound.strike(result.comboMultiplier, hotness)
    haptics.play(result.jackpot === 'starfall' ? 'starfall' : result.jackpot ? 'jackpot' : result.isCritical ? 'crit' : 'strike')
    playStrikeAnimation(hotness)
    backdropRef.current?.strike(Math.max(hotness, snapshot.combo.ratio))
    const { impact: measured, left, top } = geometry.current
    const impact = measured ?? { x: 0, y: 0 }
    // Small scatter so fast clicking on one spot stays readable.
    const jitterX = (Math.random() - 0.5) * 44
    const jitterY = (Math.random() - 0.5) * 16
    const x = (clientX !== undefined ? clientX - left : impact.x) + jitterX
    const y = (clientY !== undefined ? clientY - top - 24 : impact.y - 40) + jitterY

    // Reaching a combo tier: a banner over the anvil, the meter flares, the stage jolts. It is
    // placed first, so the other banners of the same strike (Rings true! on the 50th) make room.
    const tier = engine.getSnapshot().combo.tierName
    const tierReached = tier !== null && tier !== lastTier.current
    lastTier.current = tier
    if (tierReached) {
      addFloat(impact.x, impact.y - 120, `${tier}!`, 'tier')
      flash(stageRef.current?.parentElement?.querySelector('.combo__track'), 'rgba(255, 150, 60, 0.8)')
      shake(stageRef.current, 4)
      if (!result.jackpot) haptics.play('tier')
    } else if (hotness > 0.95 && result.comboMultiplier > 1.4) {
      shake(stageRef.current, 1.5)
    }

    if (result.isCritical) {
      // A perfect strike (anvil perk): big gold number, a burst of sparks, a jolt.
      addFloat(x, y - 10, L(`Critical! +${formatRate(result.gain)}`, `Critique ! +${formatRate(result.gain)}`), 'crit', 1 + hotness * 0.2)
      spawnSparks(impact.x, impact.y, 18, 1)
      shake(stageRef.current, 3.5)
      pop(byTestId('ingots'), 1.6)
    } else {
      addFloat(x, y, `+${formatRate(result.gain)}`, result.comboMultiplier > 1 ? 'hot' : 'normal', 0.9 + hotness * 0.35)
      // More sparks while a strike bonus runs (v0.8.1).
      spawnSparks(impact.x, impact.y, (2 + Math.round(hotness * 9)) * (strikeBonusRef.current ? 2 : 1), strikeBonusRef.current ? 1 : hotness)
      pop(byTestId('ingots'), 0.4 + hotness * 0.4)
    }
    if (result.jackpot) {
      // v0.6 jackpots: a Golden Spark (1 in 800) or a Starfall (1 in 15,000).
      const star = result.jackpot === 'starfall'
      const label = star ? L('Starfall!', 'Étoile filante !') : L('Golden Spark!', 'Étincelle dorée !')
      addFloat(impact.x, impact.y - (star ? 60 : 45), `${label} +${formatRate(result.gain)}`, star ? 'starfall' : 'jackpot')
      spawnSparks(impact.x, impact.y, star ? 60 : 30, 1)
      flash(stageRef.current, star ? 'rgba(255, 244, 200, 0.95)' : 'rgba(255, 214, 110, 0.8)')
      shake(stageRef.current, star ? 9 : 5)
      pop(byTestId('ingots'), star ? 2.4 : 1.9)
      sound.jackpot(star)
    }
    if (result.finisher) {
      // v0.9.1 Rune of the Final Blow: White heat cashed in, the combo back to Hot iron.
      addFloat(impact.x, impact.y - 95, L(`Final blow! +${formatRate(result.gain)}`, `Coup final ! +${formatRate(result.gain)}`), 'finisher')
      spawnSparks(impact.x, impact.y, 40, 1)
      flash(stageRef.current, 'rgba(255, 190, 90, 0.85)')
      flash(stageRef.current?.parentElement?.querySelector('.combo__track'), 'rgba(255, 210, 120, 0.9)')
      shake(stageRef.current, 6)
      pop(byTestId('ingots'), 2)
      sound.jackpot(false)
      if (!result.jackpot) haptics.play('jackpot')
    }
    if (result.ringing) {
      // Steel anvil (v0.7): the tenth strike of the rhythm rings true.
      addFloat(impact.x - 110, impact.y - 70, L(`Rings true! +${formatRate(result.gain)}`, `Sonne juste ! +${formatRate(result.gain)}`), 'ring')
      spawnSparks(impact.x, impact.y, 14, 1)
      shake(stageRef.current, 2.5)
      sound.ring()
      if (!result.jackpot && !result.isCritical) haptics.play('crit')
    }
    if (result.song) {
      // Crystal anvil (v0.7.4): the crystal is full, it sings and the workshop works to it.
      addFloat(impact.x + 110, impact.y - 70, L('The crystal sings!', 'Le cristal chante !'), 'song')
      flash(stageRef.current, 'rgba(150, 230, 230, 0.7)')
      pop(byTestId('per-second'), 1.6)
      sound.crystalSong()
      if (!result.jackpot) haptics.play('tier')
    }
    if (result.coins > 0) {
      // Coin Mold: a drop of gold fell into the mold.
      addFloat(
        impact.x + 50,
        impact.y - 70,
        L(`+${result.coins} Gold Coin${result.coins > 1 ? 's' : ''}`, `+${result.coins} pièce${result.coins > 1 ? 's' : ''} d’or`),
        'coin',
      )
      sound.coin()
      if (!result.jackpot) haptics.play('coin')
      pop(byTestId('gold-coins'), 1.6)
    }
  }

  const collect = (event: SpawnedEvent) => {
    const outcome = engine.collectEvent(event.id)
    if (!outcome) return
    sound.collect()
    haptics.play('collect')
    const stage = stageRef.current?.getBoundingClientRect()
    if (!stage) return
    const text = outcome.reward > 0 ? `+${formatNumber(outcome.reward)}` : tEvent(EVENTS[event.kind]).name
    addFloat(outcome.x * stage.width, outcome.y * stage.height, text, 'event')
    if (outcome.reward > 0) pop(byTestId('ingots'), 1.4)
  }

  const heat = snapshot.combo.ratio
  // The music swells with the combo and settles when it drains. A combo held up by the adamantite
  // anvil (v0.7) keeps the forge warm, but the music only plays along while you strike.
  const { combo } = snapshot
  const musicHeat = combo.floor > 0 && combo.draining && combo.count <= combo.floor ? 0 : heat
  useEffect(() => sound.setHeat(musicHeat), [musicHeat])

  // v0.9.1: the hammer's open sockets, in the colour of the rune set in each.
  const runeColors = snapshot.state.hammer.slots
    .slice(0, getSocketCount(getToolLevel(snapshot.state.tools, 'hammer')))
    .map((id) => (id ? (RUNE_MAP[id as RuneId]?.color ?? null) : null))

  return (
    <section className="panel forge" aria-label="Forge" style={{ '--heat': heat } as CSSProperties}>
      <BuffBar effects={snapshot.effects} now={snapshot.now} />

      <div className="forge__stage" ref={stageRef}>
        <ForgeBackdrop ref={backdropRef} workshop={workshop} roar={roar} song={song} />
        {onPlace && <PlaceSwitch snapshot={snapshot} engine={engine} place="forge" onPlace={onPlace} />}
        <EmberField production={snapshot.effectiveProduction} heat={heat} getHotBar={impactPoint} roar={roar} />

        <button
          ref={artRef}
          type="button"
          className="anvil-button"
          aria-label={L(`Strike the anvil for ${formatRate(snapshot.strikeValue)} ingots`, `Frapper l’enclume pour ${formatRate(snapshot.strikeValue)} lingots`)}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.preventDefault()
            strike(e.clientX, e.clientY)
          }}
          onPointerEnter={(e) => {
            if (e.pointerType !== 'mouse') return
            hovering.current = true
            if (performance.now() - lastStrikeAt.current > 400) startIdle()
          }}
          onPointerLeave={() => {
            hovering.current = false
            scheduleIdle(150)
          }}
          onClick={(e) => {
            // Keyboard (Enter/Space) and assistive tech produce clicks with detail 0.
            if (e.detail === 0) strike()
          }}
          onKeyDown={(e) => {
            if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
          }}
        >
          <Anvil
            hammerRef={hammerRef}
            anvilRef={anvilRef}
            ingotRef={ingotRef}
            form={getAnvilForm(snapshot.state.anvil).id}
            hammer={getToolLevel(snapshot.state.tools, 'hammer')}
            runes={runeColors}
            bonus={strikeBonus}
            trailRef={trailRef}
          />
        </button>

        {snapshot.anvil.songStrikes > 0 && (
          // Crystal anvil: the veins fill as you strike and light the anvil from within; while the
          // crystal sings (v0.7.4) they glow bright and fade with the song.
          <span
            className={`crystal-charge${
              snapshot.anvil.song > 0 ? ' crystal-charge--singing' : snapshot.anvil.charge >= 0.85 ? ' crystal-charge--full' : ''
            }`}
            style={
              {
                '--glow': snapshot.anvil.song > 0 ? 0.55 + 0.45 * snapshot.anvil.song : snapshot.anvil.charge ** 2,
              } as CSSProperties
            }
            aria-hidden="true"
            data-testid="crystal-charge"
          />
        )}
        <div className="forge__fx" ref={fxRef} aria-hidden="true" />
        <div className="forge__floats" aria-hidden="true">
          {floats.map((f) => (
            <FloatingNumber key={f.id} item={f} onDone={removeFloat} />
          ))}
        </div>

        {snapshot.spawnedEvent && (
          <EventCollectible event={snapshot.spawnedEvent} now={snapshot.now} onCollect={collect} />
        )}

        <RecordStamp record={snapshot.record} />
        <RelicBanner found={snapshot.relicFound} />

        {snapshot.merchant.offer && (
          <button
            type="button"
            className="merchant-badge"
            onClick={() => setMerchantOpen(true)}
            data-testid="merchant-badge"
          >
            <Icon id="scroll" size={34} />
            <span>
              <strong>{L('A merchant is here', 'Un marchand est là')}</strong>
              <span className="merchant-badge__hint">{L('Three scrolls, take one', 'Trois parchemins, prenez-en un')}</span>
            </span>
          </button>
        )}
      </div>
      {merchantOpen && snapshot.merchant.offer && (
        <MerchantDialog offer={snapshot.merchant.offer} engine={engine} onClose={() => setMerchantOpen(false)} />
      )}

      <div className="forge__footer">
        <p className="strike-value">
          <span className="strike-value__num">+{formatRate(snapshot.strikeValue)}</span> {L('ingots per strike', 'lingots par coup')}
          {snapshot.anvil.rhythmEvery > 0 && (
            <RhythmPips every={snapshot.anvil.rhythmEvery} streak={combo.draining ? 0 : snapshot.anvil.streak} />
          )}
          {snapshot.anvil.songStrikes > 0 && (
            <CrystalGauge
              charge={snapshot.anvil.charge}
              song={snapshot.anvil.song}
              strikes={snapshot.anvil.songStrikes}
              seconds={snapshot.anvil.songSeconds}
              multiplier={snapshot.anvil.songMultiplier}
            />
          )}
        </p>
        <ComboMeter combo={snapshot.combo} elan={snapshot.hammer.elan} />
        <GoalLine snapshot={snapshot} engine={engine} />
      </div>
    </section>
  )
}

const percent = (bonus: number) => `+${formatPercent(bonus)}`

function ComboMeter({ combo, elan }: { combo: ComboView; elan: number }) {
  // The tiers as they pay now: the bellows add to every tier (v0.7.2).
  const tiers = combo.tiers
  const top = tiers[tiers.length - 1].threshold
  // v0.9.1 Rune of Drive: the workers get their share of the combo too.
  const workers = elan > 1.0001 ? L(`, workers ${percent(elan - 1)}`, `, ouvriers ${percent(elan - 1)}`) : ''
  const hint = combo.tierName
    ? L(`${combo.tierName}: strikes ${percent(combo.multiplier - 1)}`, `${tComboTier(combo.tierName)} : coups ${percent(combo.multiplier - 1)}`) + workers
    : L(
        `Keep striking: ${tiers[0].threshold} in a row gives ${percent(tiers[0].bonus)}`,
        `Continuez : ${tiers[0].threshold} coups d’affilée donnent ${percent(tiers[0].bonus)}`,
      )
  return (
    <div className={`combo${combo.draining ? ' combo--draining' : ''}${combo.tierName ? ' combo--active' : ''}`}>
      <div className="combo__labels">
        <span className="combo__count">
          {L('Combo', 'Combo')} <strong>{combo.count}</strong>
        </span>
        <span className="combo__hint">{hint}</span>
      </div>
      <div
        className="combo__track"
        role="meter"
        aria-label="Combo"
        aria-valuemin={0}
        aria-valuemax={top}
        aria-valuenow={Math.min(combo.count, top)}
      >
        <div className="combo__fill" style={{ width: `${combo.ratio * 100}%` }} />
        {tiers.map((t) => (
          <span
            key={t.threshold}
            className={`combo__notch${combo.floor === t.threshold ? ' combo__notch--floor' : ''}`}
            style={{ left: `${(t.threshold / top) * 100}%` }}
            title={
              combo.floor === t.threshold
                ? L(
                    'Adamantite anvil: once reached, the combo never falls below this',
                    'Enclume d’adamantite : une fois atteint, le combo ne redescend jamais sous ce palier',
                  )
                : undefined
            }
          >
            <span className="combo__notch-label">
              {percent(t.bonus)}
              {combo.floor === t.threshold && L(' held', ' tenu')}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** Steel anvil (v0.7): the strikes of the current rhythm; the last pip is the one that rings. */
function RhythmPips({ every, streak }: { every: number; streak: number }) {
  const lit = streak % every
  return (
    <span
      className="rhythm"
      role="img"
      aria-label={L(`Rhythm: ${lit} of ${every}, the ${every}th strike rings true`, `Rythme : ${lit} sur ${every}, le ${every}e coup sonne juste`)}
      data-testid="rhythm"
    >
      {Array.from({ length: every }, (_, i) => (
        <span key={i} className={`rhythm__pip${i < lit ? ' rhythm__pip--on' : ''}${i === every - 1 ? ' rhythm__pip--bell' : ''}`} />
      ))}
    </span>
  )
}

/**
 * Crystal anvil (v0.7.4): a crystal that fills as you strike; full, it sings, glows and empties as the
 * song plays, with what it does to the workers beside it.
 */
function CrystalGauge({
  charge,
  song,
  strikes,
  seconds,
  multiplier,
}: {
  charge: number
  song: number
  strikes: number
  seconds: number
  multiplier: number
}) {
  const clip = useId()
  const singing = song > 0
  const level = singing ? song : charge
  const label = singing
    ? L(
        `The crystal sings: workers ×${multiplier}, ${Math.ceil(song * seconds)} s left`,
        `Le cristal chante : ouvriers ×${multiplier}, encore ${Math.ceil(song * seconds)} s`,
      )
    : L(
        `Crystal: ${Math.round(charge * strikes)} of ${strikes} strikes, then it sings (workers ×${multiplier} for ${seconds} s)`,
        `Cristal : ${Math.round(charge * strikes)} coups sur ${strikes}, puis il chante (ouvriers ×${multiplier} pendant ${seconds} s)`,
      )
  return (
    <span
      className={`crystal-gauge${singing ? ' crystal-gauge--singing' : ''}`}
      role="img"
      aria-label={label}
      title={label}
      data-testid="crystal-gauge"
    >
      <svg viewBox="0 0 16 24" aria-hidden="true">
        <defs>
          <clipPath id={clip}>
            <path d="M8 1 L14 7 L14 17 L8 23 L2 17 L2 7 Z" />
          </clipPath>
        </defs>
        <path className="crystal-gauge__shell" d="M8 1 L14 7 L14 17 L8 23 L2 17 L2 7 Z" />
        <g clipPath={`url(#${clip})`}>
          <rect className="crystal-gauge__fill" x="0" y="0" width="16" height="24" style={{ transform: `scaleY(${level})` }} />
        </g>
        <path className="crystal-gauge__facet" d="M8 1 L8 23 M2 7 L8 11 L14 7" />
      </svg>
      {singing && <span className="crystal-gauge__label">×{multiplier}</span>}
    </span>
  )
}

function BuffBar({ effects, now }: { effects: ActiveEffect[]; now: number }) {
  return (
    <div className="buffs" aria-live="polite">
      {effects.map((e) => {
        const remaining = Math.max(0, e.endsAt - now)
        const ratio = remaining / (e.endsAt - e.startedAt)
        return (
          <div key={`${e.kind}-${e.name}`} className={`buff buff--${e.kind}`}>
            <Icon id={e.icon} size={28} />
            <div className="buff__text">
              <span className="buff__name">{tEffectName(e.name)}</span>
              <span className="buff__detail">
                {e.kind === 'comboLock'
                  ? L('Combo held', 'Combo tenu')
                  : e.kind === 'luck'
                    ? L(`Golden Sparks ×${e.multiplier}`, `Étincelles ×${e.multiplier}`)
                    : `${e.kind === 'clickFrenzy' ? L('Strikes', 'Coups') : 'Production'} ×${e.multiplier}`}
                {L(`, ${formatDuration(Math.ceil(remaining / 1000))} left`, `, encore ${formatDuration(Math.ceil(remaining / 1000))}`)}
              </span>
            </div>
            <span className="buff__bar" style={{ transform: `scaleX(${ratio})` }} />
          </div>
        )
      })}
    </div>
  )
}

function EventCollectible({
  event,
  now,
  onCollect,
}: {
  event: SpawnedEvent
  now: number
  onCollect: (e: SpawnedEvent) => void
}) {
  const def = tEvent(EVENTS[event.kind])
  const life = event.expiresAt - event.spawnedAt
  const ratio = Math.max(0, (event.expiresAt - now) / life)
  const circumference = 2 * Math.PI * 34
  return (
    <button
      type="button"
      className={`collectible collectible--${event.kind}`}
      style={{ left: `${event.x * 100}%`, top: `${event.y * 100}%` }}
      onClick={() => onCollect(event)}
      aria-label={`${def.name}: ${def.description}`}
      title={`${def.name}: ${def.description}`}
    >
      <svg className="collectible__ring" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r="34" className="collectible__ring-track" />
        <circle
          cx="38"
          cy="38"
          r="34"
          className="collectible__ring-fill"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <Icon id={def.icon} size={52} />
    </button>
  )
}
