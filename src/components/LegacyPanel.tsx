import { useCallback, useEffect, useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { LEGACY, MASTERS } from '../data/legacy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { describeMaster, getMasterCost, getMasterLevel, isMasterMaxed } from '../systems/legacy'
import { formatCompact, formatDuration, formatNumber } from '../utils/format'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'
import { Modal } from './Modal'

const pct = (x: number) => `${Math.round(x * 100)}%`
const mult = (x: number) => (x >= 100 ? formatCompact(x) : x >= 10 ? x.toFixed(1) : x.toFixed(2))

/** Legacy tab: pass the forge on for Legendary Embers, spend them on the Old Masters. */
export function LegacyPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, legacy: view, now } = snapshot
  const legacy = state.legacy
  const [confirming, setConfirming] = useState(false)
  const [ceremony, setCeremony] = useState<{ generation: number; embers: number } | null>(null)
  // Stable, so the ceremony's timer isn't restarted by the ~10 renders per second.
  const endCeremony = useCallback(() => setCeremony(null), [])
  const perEmber = view.boosts.perEmber
  const runTime = legacy.runStartedAt > 0 ? formatDuration((now - legacy.runStartedAt) / 1000) : null
  const toNextEmber = Math.max(0, view.nextEmberAt - state.totalProduced)
  const heirMultiplier = 1 + perEmber * (legacy.totalEmbers + view.pending)

  const retire = () => {
    setConfirming(false)
    const generation = view.generation + 1
    const embers = engine.retire()
    if (embers <= 0) return
    sound.chime()
    haptics.play('record')
    setCeremony({ generation, embers })
    afterPaint(() => {
      pop(byTestId('embers-earned'), 1.6)
      pop(byTestId('embers'), 1.6)
      pop(byTestId('header-embers'), 1.6)
    })
  }

  const learn = (id: string) => {
    if (!engine.buyMaster(id)) return
    sound.chime(true)
    haptics.play('buy')
    afterPaint(() => {
      const card = byTestId(`master-${id}`)
      flash(card, 'rgba(255, 179, 71, 0.6)')
      bounce(card?.querySelector('.slot'))
      pop(byTestId(`master-level-${id}`), 1.5)
      dip(byTestId('embers'))
      dip(byTestId('header-embers'))
    })
  }

  return (
    <div className="side-panel__content side-panel__body" id="tab-legacy" role="tabpanel" aria-labelledby="tab-button-legacy">
      <p className="side-panel__intro">
        Pass the forge on to an heir. Everything this run built starts over, but every Legendary Ember your line has
        earned adds {pct(perEmber)} to production and to your blow, even once spent.
      </p>

      <section className="legacy-hero" data-testid="legacy-hero">
        <span className="slot slot--ember">
          <Icon id="ember" size={52} />
        </span>
        <div className="legacy-hero__body">
          <p className="legacy-hero__generation">
            Generation {view.generation}
            {runTime && <span className="legacy-hero__run">, this run {runTime}</span>}
          </p>
          <p className="legacy-hero__embers">
            <strong data-testid="embers-earned">{formatNumber(legacy.totalEmbers)}</strong>{' '}
            {legacy.totalEmbers === 1 ? 'Ember' : 'Embers'} earned,{' '}
            <strong data-testid="embers">{formatNumber(legacy.embers)}</strong> to spend
          </p>
          <p className="legacy-hero__bonus">×{mult(view.boosts.embers)} production and blow</p>
        </div>
      </section>

      <section className={`legacy-retire${view.canRetire ? ' legacy-retire--ready' : ''}`} data-testid="legacy-retire">
        {view.runProduced < LEGACY.unlockAt ? (
          <>
            <p className="legacy-retire__text">
              The forge can be passed on once this run has produced {formatCompact(LEGACY.unlockAt)} ingots.
            </p>
            <div className="progress progress--legacy" aria-hidden="true">
              <span className="progress__fill" style={{ width: `${Math.min(1, view.runProduced / LEGACY.unlockAt) * 100}%` }} />
            </div>
            <p className="legacy-retire__hint">
              {formatCompact(view.runProduced)} of {formatCompact(LEGACY.unlockAt)}
            </p>
          </>
        ) : view.pending < 1 ? (
          <p className="legacy-retire__text">
            Embers count every ingot your line has ever made, so an heir has to go further than you did. Produce{' '}
            {formatCompact(toNextEmber)} more ingots to earn the next one.
          </p>
        ) : (
          <>
            <p className="legacy-retire__text">
              Passing the forge on now gives{' '}
              <strong className="legacy-retire__gain" data-testid="legacy-pending">
                +{formatNumber(view.pending)} Embers
              </strong>
            </p>
            <p className="legacy-retire__hint">
              Your heir starts at ×{mult(heirMultiplier)} production and blow, against ×{mult(view.boosts.embers)}{' '}
              today. The next Ember comes in {formatCompact(toNextEmber)} ingots.
            </p>
          </>
        )}
        <button
          type="button"
          className="button button--legacy"
          disabled={!view.canRetire}
          onClick={() => setConfirming(true)}
          data-testid="open-retire"
        >
          Pass the forge on
        </button>
      </section>

      <p className="legacy-note" data-testid="legacy-rule">
        Embers count everything your line has ever made: {LEGACY.embersPerDecade} when it reaches{' '}
        {formatCompact(LEGACY.emberBase * 10)}, then {LEGACY.embersPerDecade} more each time it grows tenfold.
      </p>

      <h3 className="legacy-heading">Old Masters</h3>
      <p className="legacy-note">
        Spend Embers to learn from the smiths who came before. Their gifts are permanent, and a spent Ember keeps its{' '}
        {pct(perEmber)}.
      </p>
      <ul className="master-list">
        {MASTERS.map((def) => {
          const level = getMasterLevel(legacy, def.id)
          const maxed = isMasterMaxed(def, level)
          const cost = maxed ? null : getMasterCost(def, level + 1)
          const affordable = cost !== null && legacy.embers >= cost
          return (
            <li
              key={def.id}
              className={`master${affordable ? ' master--ready' : ''}${level === 0 ? ' master--new' : ''}`}
              data-testid={`master-${def.id}`}
            >
              <span className="slot slot--portrait">
                <Icon id={def.icon} size={40} />
              </span>
              <div className="master__body">
                <div className="master__top">
                  <h4 className="master__name">{def.name}</h4>
                  <span className="master__level" data-testid={`master-level-${def.id}`}>
                    {level}
                    {def.maxLevel !== undefined && `/${def.maxLevel}`}
                  </span>
                </div>
                <p className="master__title">{def.title}</p>
                <p className="master__effect">{level > 0 ? describeMaster(def, level) : 'Not learned yet'}</p>
                {cost !== null ? (
                  <div className="master__buy">
                    <span className="master__next">Next: {describeMaster(def, level + 1)}</span>
                    <span className={`price price--embers${affordable ? '' : ' price--short'}`}>
                      <Icon id="ember" size={18} />
                      {formatNumber(cost)}
                    </span>
                    <button
                      type="button"
                      className="button button--buy"
                      disabled={!affordable}
                      onClick={() => learn(def.id)}
                      data-testid={`learn-${def.id}`}
                    >
                      Learn
                    </button>
                  </div>
                ) : (
                  <p className="master__max">Mastered.</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {legacy.retirements > 0 && (
        <p className="legacy-stats" data-testid="legacy-stats">
          Best run: {formatCompact(legacy.bestRun)} ingots. Embers earned in all: {formatNumber(legacy.totalEmbers)}.
        </p>
      )}

      {confirming && (
        <ConfirmRetireDialog
          pending={view.pending}
          generation={view.generation + 1}
          onConfirm={retire}
          onCancel={() => setConfirming(false)}
        />
      )}
      {ceremony && <Ceremony {...ceremony} onDone={endCeremony} />}
    </div>
  )
}

function ConfirmRetireDialog({
  pending,
  generation,
  onConfirm,
  onCancel,
}: {
  pending: number
  generation: number
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      title="Pass the forge on?"
      onEscape={onCancel}
      actions={
        <>
          <button type="button" className="button button--quiet-dark" onClick={onCancel} data-autofocus>
            Keep forging
          </button>
          <button type="button" className="button button--legacy" onClick={onConfirm} data-testid="confirm-retire">
            Pass it on for {formatNumber(pending)} Embers
          </button>
        </>
      }
    >
      <p>
        Your heir takes over as generation {generation}, with <strong>{formatNumber(pending)} new Legendary Embers</strong>.
      </p>
      <div className="retire-lists">
        <div>
          <h4>Starts over</h4>
          <ul>
            <li>Iron ingots and Gold Coins</li>
            <li>Workers and their upgrades</li>
            <li>Upgrades, tools and the anvil</li>
            <li>Materials and armory orders</li>
          </ul>
        </div>
        <div>
          <h4>Stays</h4>
          <ul>
            <li>Legendary Embers</li>
            <li>Old Masters</li>
            <li>Achievements</li>
          </ul>
        </div>
      </div>
    </Modal>
  )
}

/** A short title card when the forge changes hands. */
function Ceremony({ generation, embers, onDone }: { generation: number; embers: number; onDone: () => void }) {
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const id = window.setTimeout(onDone, reduced ? 1400 : 2600)
    return () => window.clearTimeout(id)
  }, [onDone])
  return (
    <div className="ceremony" role="status" data-testid="ceremony" onClick={onDone}>
      <div className="ceremony__card">
        <Icon id="ember" size={72} />
        <p className="ceremony__title">Generation {generation}</p>
        <p className="ceremony__text">The forge is yours now. {formatNumber(embers)} Embers glow in the hearth.</p>
      </div>
    </div>
  )
}
