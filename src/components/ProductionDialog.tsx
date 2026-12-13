import { PRODUCER_MAP } from '../data/producers'
import { L, useLang } from '../i18n'
import { tProducer, tProducerPlural } from '../i18n/data'
import type { GameSnapshot } from '../systems/engine'
import { getBreakdown, type Factor, type FactorId } from '../systems/preview'
import { formatPercent, formatRate, formatTimes } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'

// v0.9: tap the balance to see where the ingots come from. Workers first (who makes what), then
// what multiplies them, then what a strike is made of.

function factorName(id: FactorId, snapshot: GameSnapshot): string {
  switch (id) {
    case 'upgrades':
      return L('Forge upgrades', 'Améliorations de la forge')
    case 'tools':
      return L('Your hammer', 'Votre marteau')
    case 'anvil':
      return L(`Anvil, level ${snapshot.state.anvil}`, `Enclume, niveau ${snapshot.state.anvil}`)
    case 'legacy':
      return L('Legacy: Embers and Old Masters', 'Héritage : Braises et Anciens Maîtres')
    case 'guild':
      return L('Guild Hall', 'Maison de la guilde')
    case 'blessings':
      return L(
        `Forge Blessings from the merchant (${snapshot.state.merchant.blessings})`,
        `Bénédictions de la forge du marchand (${snapshot.state.merchant.blessings})`,
      )
    case 'iron':
      return L('Iron from grandfather’s mine', 'Fer de la mine de grand-père')
  }
}

function Factors({ factors, snapshot }: { factors: Factor[]; snapshot: GameSnapshot }) {
  return (
    <>
      {factors.map((f) => (
        <li key={f.id} className="sheet__row sheet__row--factor" data-testid={`factor-${f.id}`}>
          <span className="sheet__name">{factorName(f.id, snapshot)}</span>
          <span className="sheet__value">{formatTimes(f.value)}</span>
        </li>
      ))}
    </>
  )
}

export function ProductionDialog({ snapshot, onClose }: { snapshot: GameSnapshot; onClose: () => void }) {
  useLang()
  const b = getBreakdown(snapshot.state)
  const effective = snapshot.effectiveProduction
  // v0.9.1: the Rune of Drive's share of the combo, apart from the events.
  const elan = snapshot.hammer.elan
  const events = b.perSecond > 0 ? effective / (b.perSecond * elan) : 1
  const strike = b.strike
  const strikeNow = snapshot.strikeValue
  const strikerCount = snapshot.state.producers.striker ?? 0
  const strikers = strikerCount === 1 ? tProducer(PRODUCER_MAP.striker).name : tProducerPlural(PRODUCER_MAP.striker)

  return (
    <Modal
      title={L('Your production', 'Votre production')}
      onEscape={onClose}
      wide
      actions={
        <button type="button" className="button button--primary" onClick={onClose} data-autofocus data-testid="close-production">
          {L('Back to the forge', 'Retour à la forge')}
        </button>
      }
    >
      <div className="sheet" data-testid="production-sheet">
        <section className="sheet__part" aria-labelledby="sheet-second">
          <h3 className="sheet__title" id="sheet-second">
            <span>{L('Per second', 'Par seconde')}</span>
            <strong data-testid="sheet-per-second">{formatRate(effective)}</strong>
          </h3>
          {b.workers.length === 0 ? (
            <p className="sheet__empty">
              {L(
                'No worker yet: hire an Apprentice and the forge works on its own, even while you are away.',
                'Aucun ouvrier pour l’instant : embauchez un Apprenti et la forge travaille seule, même en votre absence.',
              )}
            </p>
          ) : (
            <ul className="sheet__list">
              {b.workers.map((w) => {
                const def = PRODUCER_MAP[w.id]
                const name = w.owned === 1 ? tProducer(def).name : tProducerPlural(def)
                return (
                  <li key={w.id} className="sheet__row sheet__row--worker" data-testid={`sheet-worker-${w.id}`}>
                    <Icon id={def.icon} size={26} />
                    <span className="sheet__name">
                      {w.owned} {name}
                    </span>
                    <span className="sheet__bar" aria-hidden="true">
                      <span style={{ transform: `scaleX(${w.share})` }} />
                    </span>
                    <span className="sheet__share">{w.share < 0.01 ? '<1%' : formatPercent(w.share)}</span>
                    <span className="sheet__value">{formatRate(w.perSecond)}/s</span>
                  </li>
                )
              })}
              {b.production.length > 0 && (
                <li className="sheet__note">{L('Every worker above already counts these:', 'Chaque ouvrier ci-dessus compte déjà :')}</li>
              )}
              <Factors factors={b.production} snapshot={snapshot} />
              {elan > 1.0001 && (
                <li className="sheet__row sheet__row--factor sheet__row--event" data-testid="factor-elan">
                  <span className="sheet__name">{L('Rune of Drive: your combo, right now', 'Rune d’Élan : votre combo, en ce moment')}</span>
                  <span className="sheet__value">{formatTimes(elan)}</span>
                </li>
              )}
              {events > 1.0001 && (
                <li className="sheet__row sheet__row--factor sheet__row--event">
                  <span className="sheet__name">{L('Events right now', 'Événements en cours')}</span>
                  <span className="sheet__value">{formatTimes(events)}</span>
                </li>
              )}
            </ul>
          )}
        </section>

        <section className="sheet__part" aria-labelledby="sheet-strike">
          <h3 className="sheet__title" id="sheet-strike">
            <span>{L('Per strike', 'Par coup')}</span>
            <strong data-testid="sheet-per-strike">{formatRate(strike.total)}</strong>
          </h3>
          <ul className="sheet__list">
            <li className="sheet__row">
              <span className="sheet__name">{L('Your blow', 'Votre frappe')}</span>
              <span className="sheet__value">{formatRate(strike.base)}</span>
            </li>
            <Factors factors={strike.factors} snapshot={snapshot} />
            {strike.factors.length > 0 && (
              <li className="sheet__row sheet__row--sum">
                <span className="sheet__name">{L('Your blow, all counted', 'Votre frappe, tout compris')}</span>
                <span className="sheet__value">{formatRate(strike.blow)}</span>
              </li>
            )}
            {strike.strikers > 0 && (
              <li className="sheet__row" data-testid="sheet-strikers">
                <span className="sheet__name">
                  {L(`${strikers} at your side`, `${strikers} à vos côtés`)}
                </span>
                <span className="sheet__value">+{formatRate(strike.strikers)}</span>
              </li>
            )}
            {strike.share > 0 && (
              <li className="sheet__row" data-testid="sheet-resonance">
                <span className="sheet__name">
                  {strike.weightShare > 0 && strike.weightShare >= strike.share - 1e-9
                    ? L(
                        `The hammer's weight: ${formatPercent(strike.share, 1)} of the production per second`,
                        `Le poids du marteau : ${formatPercent(strike.share, 1)} de la production par seconde`,
                      )
                    : strike.weightShare > 0
                      ? L(
                          `The hammer's weight and more: ${formatPercent(strike.share, 1)} of the production per second`,
                          `Le poids du marteau et plus : ${formatPercent(strike.share, 1)} de la production par seconde`,
                        )
                      : L(
                          `Resonance: ${formatPercent(strike.share, 1)} of the production per second`,
                          `Résonance : ${formatPercent(strike.share, 1)} de la production par seconde`,
                        )}
                </span>
                <span className="sheet__value">+{formatRate(strike.fromProduction)}</span>
              </li>
            )}
          </ul>
          {Math.abs(strikeNow - strike.total) > 1e-6 && (
            <p className="sheet__now">
              {L(
                `With your combo and the events right now: ${formatRate(strikeNow)} per strike.`,
                `Avec votre combo et les événements en cours : ${formatRate(strikeNow)} par coup.`,
              )}
            </p>
          )}
        </section>
      </div>
    </Modal>
  )
}
