import { useCallback } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { BALANCE } from '../data/balance'
import { PRODUCERS } from '../data/producers'
import { L } from '../i18n'
import { tMaterial, tProducer } from '../i18n/data'
import { canAfford, getBulkPrice, getPurchaseQuote } from '../systems/economy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import {
  getAvailableProducers,
  getProducerUnitClickBonus,
  getProducerUnitRate,
  getRevealedProducerCount,
  isProducerAvailable,
} from '../systems/production'
import { aggregateEffects, getProducerUpgradeTrack, isWideEffect } from '../systems/upgrades'
import { getGuildEffects } from '../systems/guild'
import { gainOfUpgrade, gainOfWorkers } from '../systems/preview'
import { getBlessingMultiplier } from '../systems/production'
import { gainText } from '../i18n/gain'
import type { BuyMode } from '../types/game'
import { formatNumber } from '../utils/format'
import { MILESTONES } from '../data/milestones'
import { Icon } from './Icon'
import { ProducerCard } from './ProducerCard'
import { goalText, type WorkerGoal } from '../i18n/goal'
import { LEGACY } from '../data/legacy'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'
import { UPGRADE_MAP } from '../data/upgrades'

const MODES: { mode: BuyMode; label: () => string }[] = [
  { mode: 1, label: () => '×1' },
  { mode: 10, label: () => '×10' },
  { mode: 'max', label: () => L('Max', 'Max') },
]

const MATERIAL_INFO = Object.fromEntries(MILESTONES.map((m) => [m.id, m]))

export function ProducerPanel({ snapshot, engine }: { snapshot: GameSnapshot; engine: GameEngine }) {
  const { state, buyMode } = snapshot
  const effects = aggregateEffects(state.purchasedUpgrades)
  const available = getAvailableProducers(state)
  const revealed = getRevealedProducerCount(state)
  const teaser = available[revealed] ?? null
  // Once every worker is found, the heirs-only one shows as a promise of the Legacy tab.
  const heirTeaser = teaser ? null : (PRODUCERS.find((p) => !isProducerAvailable(p, state)) ?? null)
  // The anvil, the legacy, the Guild Hall and the merchant's blessings lift every worker: shown in
  // each card's rate (v0.9: the guild and the blessings too, so the cards add up to the total).
  const globalRate =
    snapshot.anvil.productionMultiplier *
    snapshot.legacy.boosts.production *
    getGuildEffects(state.guild ?? {}).production *
    getBlessingMultiplier(state)
  // v0.12.1: and the mine's iron, each kind of worker its own (shown on the card, in its rate).
  const ironFlow = state.mine.open ? snapshot.mine.flow.iron : null
  const onBuy = useCallback(
    (id: string) => {
      if (!engine.buyProducer(id)) return
      sound.purchase()
      haptics.play('buy')
      afterPaint(() => {
        const card = byTestId(`producer-${id}`)
        flash(card)
        bounce(card?.querySelector('.slot'))
        pop(card?.querySelector('.producer__owned'), 1.6)
        dip(byTestId('ingots'))
      })
    },
    [engine],
  )
  const onBuyUpgrade = useCallback(
    (id: string) => {
      if (!engine.buyUpgrade(id)) return
      sound.chime(true)
      haptics.play('buy')
      afterPaint(() => {
        const unlock = UPGRADE_MAP[id]?.unlock
        const card = unlock?.type === 'producerOwned' ? byTestId(`producer-${unlock.producerId}`) : null
        flash(card, 'rgba(241, 204, 125, 0.75)')
        bounce(byTestId(`tier-${id}`))
        bounce(card?.querySelector('.slot'))
        dip(byTestId('ingots'))
      })
    },
    [engine],
  )

  return (
    <div className="side-panel__content" id="tab-workers" role="tabpanel" aria-labelledby="tab-button-workers">
      <div className="side-panel__toolbar">
        <span className="side-panel__hint">
          {L('Hire workers. Their upgrades appear under each card.', 'Embauchez des ouvriers. Leurs améliorations apparaissent sous chaque carte.')}
        </span>
        <div className="segmented" role="radiogroup" aria-label={L('Quantity to buy', 'Quantité à acheter')}>
          {MODES.map(({ mode, label }) => (
            <button
              key={String(mode)}
              type="button"
              role="radio"
              aria-checked={buyMode === mode}
              className={`segmented__option${buyMode === mode ? ' segmented__option--on' : ''}`}
              onClick={() => engine.setBuyMode(mode)}
              data-testid={`mode-${mode}`}
            >
              {label()}
            </button>
          ))}
        </div>
      </div>
      <ul className="producer-list">
        {available.slice(0, revealed).map((def) => {
          const owned = state.producers[def.id] ?? 0
          const iron = def.iron && ironFlow ? ironFlow[def.iron].multiplier : null
          const unitRate = def.clickBonus
            ? getProducerUnitClickBonus(def, effects)
            : getProducerUnitRate(def, effects) * globalRate * (iron ?? 1)
          const totalRate = unitRate * owned
          const track = getProducerUpgradeTrack(def.id, state)
          const material = def.byproduct ? MATERIAL_INFO[def.byproduct.material] : undefined
          const materialRate = def.byproduct ? (snapshot.materialRates[def.byproduct.material] ?? 0) : 0
          // This worker's share of that material (several workers could make the same one).
          const byproductRate =
            def.byproduct && materialRate > 0
              ? owned *
                def.byproduct.perSecond *
                (effects.producer[def.id] ?? 1) *
                (effects.material[def.byproduct.material] ?? 1) *
                snapshot.legacy.boosts.materials
              : 0
          const quote = getPurchaseQuote(def, owned, state.ingots, buyMode, snapshot.legacy.boosts.workerPrice)
          // v0.9: what this purchase adds (one worker when Max can't afford any yet).
          const gain = gainOfWorkers(state, def.id, quote.quantity > 0 ? quote.quantity : 1)
          const offerGain = track.available ? gainOfUpgrade(state, track.available.id) : null
          const goal = track.available ? null : workerGoal(def.id, owned, track, snapshot)
          return (
            <ProducerCard
              key={def.id}
              def={def}
              owned={owned}
              mode={buyMode}
              quote={quote}
              gain={gain}
              offerGain={offerGain}
              gainKey={`${gainText(gain)}|${gainText(offerGain)}`}
              unitRate={unitRate}
              totalRate={totalRate}
              shareOfProduction={
                !def.clickBonus && state.productionPerSecond > 0 ? totalRate / state.productionPerSecond : 0
              }
              tierKey={track.tiers.map((t) => t.status).join(',')}
              tiers={track.tiers}
              offer={track.available}
              offerAffordable={track.available !== null && canAfford(state.ingots, track.available.cost)}
              nextTierAt={track.nextLocked?.owned ?? null}
              goal={goal}
              goalKey={goal ? goalText(goal, owned, def) : ''}
              mastered={snapshot.legacy.revealed && owned >= LEGACY.mastery.owned}
              byproductRate={byproductRate}
              byproductName={material ? tMaterial(material).resource.toLowerCase() : null}
              byproductIcon={material?.icon ?? null}
              iron={iron}
              onBuy={onBuy}
              onBuyUpgrade={onBuyUpgrade}
            />
          )
        })}
        {teaser && (
          <li className="producer producer--hidden" data-testid="producer-teaser">
            <span className="slot slot--empty">
              <Icon id="lock" size={34} />
            </span>
            <div className="producer__body">
              <h3 className="producer__name">{L('Undiscovered worker', 'Ouvrier inconnu')}</h3>
              <p className="producer__desc">
                {L(
                  `Appears at ${formatNumber(teaser.baseCost * BALANCE.producerRevealShare)} ingots produced.`,
                  `Apparaît à ${formatNumber(teaser.baseCost * BALANCE.producerRevealShare)} lingots produits.`,
                )}{' '}
                {available.length - revealed > 1 &&
                  L(`${available.length - revealed} workers left to discover.`, `Encore ${available.length - revealed} ouvriers à découvrir.`)}
              </p>
            </div>
          </li>
        )}
        {heirTeaser && (
          <li className="producer producer--hidden producer--heir" data-testid="producer-heir-teaser">
            <span className="slot slot--empty">
              <Icon id={heirTeaser.icon} size={40} />
            </span>
            <div className="producer__body">
              <h3 className="producer__name">{tProducer(heirTeaser).name}</h3>
              <p className="producer__desc">
                {L(
                  'Only an heir can light it. Pass the forge on in the Legacy tab to hire it.',
                  'Seul un héritier peut l’allumer. Transmettez la forge dans l’onglet Héritage pour l’embaucher.',
                )}
              </p>
            </div>
          </li>
        )}
      </ul>
    </div>
  )
}

/**
 * v0.11: the next upgrade of a worker that isn't on offer yet, and what getting there costs: the price
 * of the workers missing, and how long the forge takes to make it. When that upgrade only boosts the
 * worker, the next one that reaches the whole forge is named too, as the reason to keep going.
 */
function workerGoal(
  id: string,
  owned: number,
  track: ReturnType<typeof getProducerUpgradeTrack>,
  snapshot: GameSnapshot,
): WorkerGoal | null {
  const next = track.nextLocked
  const def = PRODUCERS.find((p) => p.id === id)
  if (!next || !def) return null
  const { state } = snapshot
  const missing = Math.max(0, next.owned - owned)
  const cost = getBulkPrice(def.baseCost * snapshot.legacy.boosts.workerPrice, owned, missing)
  const later = isWideEffect(next.def.effect)
    ? undefined
    : track.tiers.find((t) => t.status === 'locked' && t.owned > next.owned && isWideEffect(t.def.effect))
  return {
    at: next.owned,
    effect: next.def.effect,
    then: later ? { at: later.owned, effect: later.def.effect } : null,
    cost,
    seconds: state.productionPerSecond > 0 ? cost / state.productionPerSecond : null,
    affordable: canAfford(state.ingots, cost),
    masteryEmbers:
      snapshot.legacy.revealed && owned < LEGACY.mastery.owned && next.owned === LEGACY.mastery.owned ? LEGACY.mastery.embers : 0,
  }
}
