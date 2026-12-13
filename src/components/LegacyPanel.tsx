import { useCallback, useEffect, useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { LEGACY, MASTERS } from '../data/legacy'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import {
  describeMaster,
  getEarnedEmbers,
  getMasteredWorkers,
  getMasterCost,
  getMasterLevel,
  isMasterMaxed,
  totalEmbersFor,
} from '../systems/legacy'
import { PRODUCER_MAP, PRODUCERS } from '../data/producers'
import { L, plural } from '../i18n'
import { tMaster, tProducer } from '../i18n/data'
import { formatCompact, formatDuration, formatFixed, formatNumber, formatPercent } from '../utils/format'
import { Icon } from './Icon'
import { afterPaint, bounce, byTestId, dip, flash, pop } from './juice'
import { Modal } from './Modal'
import { confirmPurchase } from '../hooks/purchaseConfirm'
import { costEmbers, PURCHASE_VERBS } from '../i18n/purchase'

const pct = (x: number) => formatPercent(x)
const mult = (x: number) => (x >= 100 ? formatCompact(x) : x >= 10 ? formatFixed(x, 1) : formatFixed(x, 2))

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
  // v0.11: the Embers of production, plus one for each kind of worker mastered (100 owned).
  const gain = view.pending + view.mastery
  const heirMultiplier = 1 + perEmber * (legacy.totalEmbers + gain)
  const masteredIds = getMasteredWorkers(state.producers)
  // v0.10: before the forge can pass on, what an heir would get at the threshold.
  const embersAtUnlock = Math.max(0, totalEmbersFor(legacy.pastProduced + LEGACY.unlockAt) - getEarnedEmbers(legacy))
  const heirAtUnlock = 1 + perEmber * (legacy.totalEmbers + embersAtUnlock)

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
    const entry = MASTERS.find((m) => m.id === id)
    if (!entry) return
    const def = tMaster(entry)
    const level = getMasterLevel(legacy, id)
    if (isMasterMaxed(def, level)) return
    // v0.10.2: Embers are hard won: asks first.
    confirmPurchase(
      {
        name: L(`${def.name}, level ${level + 1}`, `${def.name}, niveau ${level + 1}`),
        detail: describeMaster(def, level + 1),
        costs: [costEmbers(getMasterCost(def, level + 1))],
        verb: PURCHASE_VERBS.learn(),
      },
      () => learnNow(id),
    )
  }
  const learnNow = (id: string) => {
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
        {L(
          `Pass the forge on to an heir. Everything this run built starts over, but every Legendary Ember your line has earned adds ${pct(perEmber)} to production and to your blow, even once spent.`,
          `Transmettez la forge à un héritier. Tout ce que cette partie a bâti repart de zéro, mais chaque Braise légendaire gagnée par votre lignée ajoute ${pct(perEmber)} à la production et à votre frappe, même une fois dépensée.`,
        )}
      </p>

      <section className="legacy-hero" data-testid="legacy-hero">
        <span className="slot slot--ember">
          <Icon id="ember" size={52} />
        </span>
        <div className="legacy-hero__body">
          <p className="legacy-hero__generation">
            {L(`Generation ${view.generation}`, `Génération ${view.generation}`)}
            {runTime && <span className="legacy-hero__run">{L(`, this run ${runTime}`, `, cette partie ${runTime}`)}</span>}
          </p>
          <p className="legacy-hero__embers">
            <strong data-testid="embers-earned">{formatNumber(legacy.totalEmbers)}</strong>{' '}
            {L(
              `${legacy.totalEmbers === 1 ? 'Ember' : 'Embers'} earned, `,
              `${plural(legacy.totalEmbers, 'Braise gagnée', 'Braises gagnées')}, `,
            )}
            <strong data-testid="embers">{formatNumber(legacy.embers)}</strong> {L('to spend', 'à dépenser')}
          </p>
          <p className="legacy-hero__bonus">
            {L(`×${mult(view.boosts.embers)} production and blow`, `×${mult(view.boosts.embers)} production et frappe`)}
          </p>
        </div>
      </section>

      <section className={`legacy-retire${view.canRetire ? ' legacy-retire--ready' : ''}`} data-testid="legacy-retire">
        {view.runProduced < LEGACY.unlockAt ? (
          <>
            <p className="legacy-retire__text">
              {L(
                `The forge can be passed on once this run has produced ${formatCompact(LEGACY.unlockAt)} ingots.`,
                `La forge pourra être transmise quand cette partie aura produit ${formatCompact(LEGACY.unlockAt)} lingots.`,
              )}
            </p>
            <div className="progress progress--legacy" aria-hidden="true">
              <span className="progress__fill" style={{ width: `${Math.min(1, view.runProduced / LEGACY.unlockAt) * 100}%` }} />
            </div>
            <p className="legacy-retire__hint">
              {L(
                `${formatCompact(view.runProduced)} of ${formatCompact(LEGACY.unlockAt)}`,
                `${formatCompact(view.runProduced)} sur ${formatCompact(LEGACY.unlockAt)}`,
              )}
            </p>
            {embersAtUnlock > 0 && (
              <p className="legacy-retire__preview" data-testid="legacy-preview">
                {L('There, your heir would receive ', 'À ce moment-là, votre héritier recevrait ')}
                <strong>
                  {L(
                    `${formatNumber(embersAtUnlock)} Embers`,
                    `${formatNumber(embersAtUnlock)} ${plural(embersAtUnlock, 'Braise', 'Braises')}`,
                  )}
                </strong>
                {L(
                  `: ×${mult(heirAtUnlock)} production and blow from the first strike, for good. And more if you keep forging first.`,
                  ` : ×${mult(heirAtUnlock)} en production et en frappe dès le premier coup, pour toujours. Et plus encore si vous continuez de forger avant.`,
                )}
              </p>
            )}
          </>
        ) : view.pending < 1 ? (
          <p className="legacy-retire__text">
            {L(
              `Embers count every ingot your line has ever made, so an heir has to go further than you did. Produce ${formatCompact(toNextEmber)} more ingots to earn the next one.`,
              `Les Braises comptent chaque lingot jamais produit par votre lignée : un héritier doit aller plus loin que vous. Produisez encore ${formatCompact(toNextEmber)} lingots pour gagner la suivante.`,
            )}
          </p>
        ) : (
          <>
            <p className="legacy-retire__text">
              {L('Passing the forge on now gives ', 'Transmettre la forge maintenant donne ')}
              <strong className="legacy-retire__gain" data-testid="legacy-pending">
                {L(`+${formatNumber(gain)} Embers`, `+${formatNumber(gain)} ${plural(gain, 'Braise', 'Braises')}`)}
              </strong>
              {view.mastery > 0 && (
                <span className="legacy-retire__mastery" data-testid="legacy-pending-mastery">
                  {L(
                    `, ${formatNumber(view.mastery)} of them for your mastered workers.`,
                    `, dont ${formatNumber(view.mastery)} pour vos ouvriers maîtrisés.`,
                  )}
                </span>
              )}
            </p>
            <p className="legacy-retire__hint">
              {L(
                `Your heir starts at ×${mult(heirMultiplier)} production and blow, against ×${mult(view.boosts.embers)} today. The next Ember comes in ${formatCompact(toNextEmber)} ingots.`,
                `Votre héritier démarre à ×${mult(heirMultiplier)} en production et en frappe, contre ×${mult(view.boosts.embers)} aujourd’hui. La prochaine Braise vient dans ${formatCompact(toNextEmber)} lingots.`,
              )}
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
          {L('Pass the forge on', 'Transmettre la forge')}
        </button>
      </section>

      {/* v0.11: mastery, the reason to take the old workers further */}
      <p className="legacy-mastery" data-testid="legacy-mastery">
        <span className="legacy-mastery__count">
          <strong>
            {L(`Mastery: ${masteredIds.length} of ${PRODUCERS.length}`, `Maîtrise : ${masteredIds.length} sur ${PRODUCERS.length}`)}
          </strong>
          {masteredIds.length > 0 && (
            <span className="legacy-mastery__names" data-testid="legacy-mastered">
              {' '}
              ({masteredIds.map((id) => tProducer(PRODUCER_MAP[id]).name).join(', ')})
            </span>
          )}
        </span>
        {L(
          `Each kind of worker you own ${LEGACY.mastery.owned} of when you pass the forge on brings `,
          `Chaque type d’ouvrier dont vous possédez ${LEGACY.mastery.owned} exemplaires au moment de transmettre la forge rapporte `,
        )}
        <strong className="figure">
          {L(
            `+${LEGACY.mastery.embers} ${LEGACY.mastery.embers === 1 ? 'Ember' : 'Embers'}`,
            `+${LEGACY.mastery.embers} ${plural(LEGACY.mastery.embers, 'Braise', 'Braises')}`,
          )}
        </strong>
        {L(', on top of those from production.', ', en plus de celles de la production.')}
      </p>

      <p className="legacy-note" data-testid="legacy-rule">
        {L(
          `Embers count everything your line has ever made: ${LEGACY.embersPerDecade} when it reaches ${formatCompact(LEGACY.emberBase * 10)}, then ${LEGACY.embersPerDecade} more each time it grows tenfold.`,
          `Les Braises comptent tout ce que votre lignée a produit : ${LEGACY.embersPerDecade} quand elle atteint ${formatCompact(LEGACY.emberBase * 10)}, puis ${LEGACY.embersPerDecade} de plus chaque fois que ce total est multiplié par dix.`,
        )}
      </p>

      <h3 className="legacy-heading">{L('Old Masters', 'Anciens Maîtres')}</h3>
      <p className="legacy-note">
        {L(
          `Spend Embers to learn from the smiths who came before. Their gifts are permanent, and a spent Ember keeps its ${pct(perEmber)}.`,
          `Dépensez des Braises pour apprendre des forgerons qui vous ont précédé. Leurs dons sont permanents, et une Braise dépensée garde ses ${pct(perEmber)}.`,
        )}
      </p>
      <ul className="master-list">
        {MASTERS.map((entry) => {
          const def = tMaster(entry)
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
                <p className="master__effect">{level > 0 ? describeMaster(def, level) : L('Not learned yet', 'Pas encore appris')}</p>
                {cost !== null ? (
                  <div className="master__buy">
                    <span className="master__next">
                      {L(`Next: ${describeMaster(def, level + 1)}`, `Ensuite : ${describeMaster(def, level + 1)}`)}
                    </span>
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
                      {L('Learn', 'Apprendre')}
                    </button>
                  </div>
                ) : (
                  <p className="master__max">{L('Mastered.', 'Maîtrisé.')}</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {legacy.retirements > 0 && (
        <p className="legacy-stats" data-testid="legacy-stats">
          {L(
            `Best run: ${formatCompact(legacy.bestRun)} ingots. Embers earned in all: ${formatNumber(legacy.totalEmbers)}.`,
            `Meilleure partie : ${formatCompact(legacy.bestRun)} lingots. Braises gagnées en tout : ${formatNumber(legacy.totalEmbers)}.`,
          )}
        </p>
      )}

      {confirming && (
        <ConfirmRetireDialog pending={gain} generation={view.generation + 1} onConfirm={retire} onCancel={() => setConfirming(false)} />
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
      title={L('Pass the forge on?', 'Transmettre la forge ?')}
      onEscape={onCancel}
      actions={
        <>
          <button type="button" className="button button--quiet-dark" onClick={onCancel} data-autofocus>
            {L('Keep forging', 'Continuer à forger')}
          </button>
          <button type="button" className="button button--legacy" onClick={onConfirm} data-testid="confirm-retire">
            {L(
              `Pass it on for ${formatNumber(pending)} Embers`,
              `Transmettre pour ${formatNumber(pending)} ${plural(pending, 'Braise', 'Braises')}`,
            )}
          </button>
        </>
      }
    >
      <p>
        {L(`Your heir takes over as generation ${generation}, with `, `Votre héritier reprend la forge en génération ${generation}, avec `)}
        <strong>
          {L(
            `${formatNumber(pending)} new Legendary Embers`,
            `${formatNumber(pending)} ${plural(pending, 'nouvelle Braise légendaire', 'nouvelles Braises légendaires')}`,
          )}
        </strong>
        .
      </p>
      <div className="retire-lists">
        <div>
          <h4>{L('Starts over', 'Repart de zéro')}</h4>
          <ul>
            <li>{L('Iron ingots and Gold Coins', 'Lingots de fer et pièces d’or')}</li>
            <li>{L('Workers and their upgrades', 'Ouvriers et leurs améliorations')}</li>
            <li>{L('Upgrades, tools and the anvil', 'Améliorations, outils et enclume')}</li>
            <li>{L('Materials and armory orders', 'Matériaux et commandes de l’armurerie')}</li>
          </ul>
        </div>
        <div>
          <h4>{L('Stays', 'Reste')}</h4>
          <ul>
            <li>{L('Legendary Embers', 'Braises légendaires')}</li>
            <li>{L('Old Masters', 'Anciens Maîtres')}</li>
            <li>{L('Achievements', 'Succès')}</li>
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
        <p className="ceremony__title">{L(`Generation ${generation}`, `Génération ${generation}`)}</p>
        <p className="ceremony__text">
          {L(
            `The forge is yours now. ${formatNumber(embers)} Embers glow in the hearth.`,
            `La forge est à vous désormais. ${formatNumber(embers)} ${plural(embers, 'Braise rougeoie', 'Braises rougeoient')} dans le foyer.`,
          )}
        </p>
      </div>
    </div>
  )
}
