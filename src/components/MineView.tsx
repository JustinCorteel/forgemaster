import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { MINE_LAYERS } from '../data/mine'
import { L } from '../i18n'
import { MINE_WORDS, tMineLayer } from '../i18n/mine'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import type { IronKind } from '../types/game'
import { isSectionOpen } from '../systems/guide'
import { isLayerOpen, MINE_MAX_DEPTH } from '../systems/mine'
import { formatDecimal, formatNumber, formatRate, formatTimes } from '../utils/format'
import { FloatingNumber, type FloatItem } from './FloatingNumber'
import { GoalLine } from './GoalLine'
import { Icon } from './Icon'
import { byTestId, pop, shake } from './juice'
import { MineScene } from './MineScene'
import { MINE_H, MINE_W } from './mineGeometry'

export type Place = 'forge' | 'mine'

/**
 * v0.12: Forge | Mine, at the top of the scene. Shown once the mine's section is open; the first
 * tap on Mine reopens grandfather's mine (the guide's goal).
 */
export function PlaceSwitch({
  snapshot,
  engine,
  place,
  onPlace,
}: {
  snapshot: GameSnapshot
  engine: GameEngine
  place: Place
  onPlace: (place: Place) => void
}) {
  if (!isSectionOpen(snapshot.state, 'mine')) return null
  const { richVein, caveIn } = snapshot.mine
  const mineCalls = place === 'forge' && ((richVein && !richVein.activeUntil) || (caveIn && !caveIn.downUntil))
  const closed = !snapshot.state.mine.open
  const go = (to: Place) => {
    if (to === place) return
    if (to === 'mine' && closed) {
      if (!engine.openMine()) return
      sound.chime()
    }
    onPlace(to)
  }
  return (
    <div className="place-switch" role="tablist" aria-label={L('Forge or mine', 'Forge ou mine')}>
      {(['forge', 'mine'] as const).map((p) => (
        <button
          key={p}
          type="button"
          role="tab"
          aria-selected={place === p}
          className={`place-switch__option${place === p ? ' place-switch__option--on' : ''}${p === 'mine' && closed ? ' place-switch__option--new' : ''}`}
          onClick={() => go(p)}
          data-testid={`place-${p}`}
        >
          <Icon id={p === 'forge' ? 'anvil' : 'pickaxe'} size={20} />
          {p === 'forge' ? MINE_WORDS.forge() : MINE_WORDS.mine()}
          {p === 'mine' && (mineCalls || closed) && (
            <span className="place-switch__dot" aria-label={L('Something is happening', 'Il se passe quelque chose')} />
          )}
        </button>
      ))}
    </div>
  )
}

/** The mine's column: the shaft in cross-section (tap to dig), what reaches the forge, the next layer. */
export function MineView({
  snapshot,
  engine,
  place,
  onPlace,
}: {
  snapshot: GameSnapshot
  engine: GameEngine
  place: Place
  onPlace: (place: Place) => void
}) {
  const { state } = snapshot
  const mine = state.mine
  const stageRef = useRef<HTMLDivElement>(null)
  const [swing, setSwing] = useState(0)
  const [floats, setFloats] = useState<FloatItem[]>([])
  const nextId = useRef(1)
  const removeFloat = useCallback((id: number) => setFloats((f) => f.filter((x) => x.id !== id)), [])
  // The drawing takes the stage's shape (no black bars on a wide screen).
  const [aspect, setAspect] = useState(MINE_W / MINE_H)
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setAspect(Math.round((r.width / r.height) * 100) / 100)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const strike = (clientX?: number, clientY?: number) => {
    const result = engine.strikeRock()
    setSwing((n) => n + 1)
    sound.pick()
    haptics.play('strike')
    const stage = stageRef.current?.getBoundingClientRect()
    if (!stage) return
    const x = clientX !== undefined ? clientX - stage.left : stage.width * 0.3
    const y = clientY !== undefined ? clientY - stage.top : stage.height * 0.6
    const add = (text: string, variant: FloatItem['variant'], dx = 0, dy = 0) =>
      setFloats((f) => [...f.slice(-14), { id: nextId.current++, x: x + dx, y: y + dy, text, variant }])
    // A strike in the Deep Iron digs 0.01 m: two decimals there, not "+0 m".
    if (result.dug > 0) add(`+${formatDecimal(result.dug, result.dug < 0.1 ? 2 : 1)} m`, 'auto')
    if (result.geode > 0) {
      add(L(`Geode! +${formatNumber(result.geode)}`, `Géode ! +${formatNumber(result.geode)}`), 'jackpot', 0, -40)
      sound.jackpot(false)
      haptics.play('jackpot')
      shake(stageRef.current, 5)
      pop(byTestId('ingots'), 1.8)
    }
  }

  const onRichVein = useCallback(() => {
    if (!engine.tapRichVein()) return
    sound.collect()
    haptics.play('collect')
  }, [engine])
  const onShore = useCallback(() => {
    if (!engine.shoreCaveIn()) return
    sound.coin()
    haptics.play('buy')
  }, [engine])

  return (
    <section className="panel forge mine-view" aria-label={MINE_WORDS.title()} data-testid="mine-view">
      <div
        className="forge__stage mine-view__stage"
        ref={stageRef}
        role="button"
        tabIndex={0}
        aria-label={L('Dig the rock face', 'Piocher la paroi')}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          strike(e.clientX, e.clientY)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            if (!e.repeat) strike()
          }
        }}
        data-testid="mine-stage"
      >
        <MineScene
          aspect={aspect}
          mine={mine}
          view={snapshot.mine}
          now={snapshot.now}
          swing={swing}
          onRichVein={onRichVein}
          onShore={onShore}
        />
        <div className="forge__floats" aria-hidden="true">
          {floats.map((f) => (
            <FloatingNumber key={f.id} item={f} onDone={removeFloat} />
          ))}
        </div>
        <div onPointerDown={(e) => e.stopPropagation()}>
          <PlaceSwitch snapshot={snapshot} engine={engine} place={place} onPlace={onPlace} />
        </div>
      </div>
      <div className="forge__footer mine-view__footer">
        <MineFlowLine snapshot={snapshot} />
        <DigLine snapshot={snapshot} />
        <GoalLine snapshot={snapshot} engine={engine} />
      </div>
    </section>
  )
}

/**
 * What reaches the forge: the artisans' raw iron and the machines' quality iron, each against what
 * they ask, and what it does for them (v0.12.1).
 */
function MineFlowLine({ snapshot }: { snapshot: GameSnapshot }) {
  const { flow } = snapshot.mine
  const full = flow.liftShare < 0.999
  const part = (kind: IronKind) => {
    const supply = flow.iron[kind]
    return (
      <span className="mine-flow__part" data-testid={`mine-iron-${kind}`}>
        {kind === 'raw' ? L('Artisans’ iron: ', 'Fer des artisans : ') : L('Machines’ iron: ', 'Fer des machines : ')}
        <strong>{formatRate(supply.used)}</strong> / {formatRate(supply.demand)}
        {L(' per s ', ' par s ')}
        <span className="mine-flow__mult">
          <strong>{formatTimes(supply.multiplier)}</strong>
        </span>
      </span>
    )
  }
  return (
    <p className="mine-flow" data-testid="mine-flow">
      {part('raw')}
      {flow.iron.quality.demand > 0 && part('quality')}
      {full && (
        <span className="mine-flow__full" data-testid="mine-lift-full">
          {L(
            `The lift is full: ${formatRate(flow.liftCapacity)} of ${formatRate(flow.load)} per s`,
            `Le monte-charge est plein : ${formatRate(flow.liftCapacity)} sur ${formatRate(flow.load)} par s`,
          )}
        </span>
      )}
    </p>
  )
}

/** How far the next layer is, and how fast the miners dig towards it. */
function DigLine({ snapshot }: { snapshot: GameSnapshot }) {
  const mine = snapshot.state.mine
  const next = MINE_LAYERS.find((l) => !isLayerOpen(mine, l)) ?? null
  if (!next || mine.depth >= MINE_MAX_DEPTH - 1e-9) {
    return (
      <p className="mine-dig mine-dig--bottom" data-testid="mine-dig">
        {L('Deeper, the rock waits for a later version.', 'Plus profond, la roche attend une prochaine version.')}
      </p>
    )
  }
  const previous = [...MINE_LAYERS].reverse().find((l) => isLayerOpen(mine, l))
  const from = previous?.depth ?? 0
  const left = Math.max(0, next.depth - mine.depth)
  const progress = Math.min(1, (mine.depth - from) / (next.depth - from))
  const rate = snapshot.mine.flow.digRate
  return (
    <div className="mine-dig" data-testid="mine-dig">
      <span className="mine-dig__text">
        {tMineLayer(next).name}
        {L(': ', ' : ')}
        {L('still ', 'encore ')}
        <strong>{formatDecimal(left, left < 10 ? 1 : 0)}&nbsp;m</strong>
        {rate > 0 && <span className="mine-dig__rate"> ({formatDecimal(rate, 2)}&nbsp;m/s)</span>}
      </span>
      <span className="mine-dig__bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </span>
    </div>
  )
}
