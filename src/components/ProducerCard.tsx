import { memo } from 'react'
import type { BuyMode, IronKind, ProducerDef, PurchaseQuote, UpgradeDef } from '../types/game'
import type { TierStatus } from '../systems/upgrades'
import { describeEffect, isWideEffect, shortEffect } from '../systems/upgrades'
import { L, useLang } from '../i18n'
import { tProducer, tUpgrade } from '../i18n/data'
import type { Gain } from '../systems/preview'
import { formatCompact, formatNumber, formatPercent, formatRate, formatTimes } from '../utils/format'
import { gainText } from '../i18n/gain'
import { GainTag } from './GainTag'
import { goalEffect, roughDuration, type WorkerGoal } from '../i18n/goal'
import { Emphasize } from './Emphasize'
import { Icon } from './Icon'

export interface TierView {
  def: UpgradeDef
  status: TierStatus
  /** Workers needed to reveal this upgrade. */
  owned: number
}

interface Props {
  def: ProducerDef
  owned: number
  quote: PurchaseQuote
  mode: BuyMode
  /** Ingots per second of one unit, or ingots per strike for Strikers. */
  unitRate: number
  totalRate: number
  shareOfProduction: number
  /** Joined tier statuses ("owned,available,locked,locked"), so memo can compare a string. */
  tierKey: string
  tiers: readonly TierView[]
  /** The upgrade on offer under the card (cheapest revealed one not bought yet). */
  offer: UpgradeDef | null
  offerAffordable: boolean
  /** Workers needed for the next hidden upgrade, if any. */
  nextTierAt: number | null
  /** v0.11: what that upgrade does and what it costs to get there (shown when nothing is on offer). */
  goal: WorkerGoal | null
  /** The goal as it reads, so memo compares a string. */
  goalKey: string
  /** v0.11: owned 100 times while the Legacy is known: passing the forge on gives an Ember more. */
  mastered: boolean
  /** Material this worker makes per second in total (0 when none or not discovered yet). */
  byproductRate: number
  byproductName: string | null
  byproductIcon: string | null
  /**
   * v0.12.1: this worker's multiplier from the mine's iron (already in its rate): raw iron for the
   * artisans, quality iron for the machines. Null without iron, or while the mine is shut.
   */
  iron: number | null
  /** v0.9: what buying (the quantity of the current mode) adds, and the upgrade on offer. */
  gain: Gain | null
  offerGain: Gain | null
  /** Their words, so memo compares strings rather than new objects every tick. */
  gainKey: string
  onBuy: (id: string) => void
  onBuyUpgrade: (id: string) => void
}

/**
 * v0.12.1: what the mine's iron does for this worker. Artisans: "×1.5 raw iron". Machines: "×2.5
 * quality iron", or, on scrap alone, that they run at a third (why the Deep Iron matters to them).
 */
function IronLine({ kind, multiplier, id }: { kind: IronKind; multiplier: number; id: string }) {
  const full = kind === 'raw' ? 1.5 : 2.5
  const short = multiplier < full - 0.0005
  const onScrap = kind === 'quality' && multiplier < 1.0005
  const text = onScrap
    ? L('On scrap: a third of its output', 'Sur ferraille : un tiers de sa force')
    : `${formatTimes(multiplier)} ${kind === 'raw' ? L('raw iron', 'fer brut') : L('quality iron', 'fer de qualité')}${short ? L(' (short)', ' (il en manque)') : ''}`
  return (
    <span
      className={`producer__iron${short ? ' producer__iron--short' : ''}`}
      data-testid={`iron-${id}`}
      title={
        kind === 'raw'
          ? L(
              'Raw iron from the Iron Seam: your artisans work it half again as well as scrap.',
              'Fer brut du Filon de fer : vos artisans le travaillent moitié mieux que la ferraille.',
            )
          : L(
              'On scrap, the machines make a third of their output; quality iron from the Deep Iron gives them ×2.5.',
              'Sur de la ferraille, les machines ne font qu’un tiers de leur production ; le fer de qualité du Fer profond leur donne ×2,5.',
            )
      }
    >
      <Icon id={kind === 'raw' ? 'iron' : 'steel'} size={22} />
      {text}
    </span>
  )
}

function buyLabel(mode: BuyMode, quote: PurchaseQuote): string {
  if (mode === 1) return L('Buy', 'Acheter')
  if (mode === 10) return L('Buy 10', 'Acheter 10')
  return quote.quantity > 0 ? L(`Buy ${quote.quantity}`, `Acheter ${quote.quantity}`) : L('Buy max', 'Acheter max')
}

function tierTitle(tier: TierView): string {
  const name = tUpgrade(tier.def).name
  if (tier.status === 'locked')
    return L(
      `${name}: revealed at ${tier.owned} owned (${describeEffect(tier.def.effect)})`,
      `${name} : apparaît à ${tier.owned} possédés (${describeEffect(tier.def.effect)})`,
    )
  return `${name}: ${describeEffect(tier.def.effect)}${tier.status === 'owned' ? L(' (owned)', ' (achetée)') : ''}`
}

/** Re-render only when something shown on the card changed (the panel re-renders 10 times a second). */
function sameCard(a: Props, b: Props): boolean {
  for (const key of Object.keys(a) as (keyof Props)[]) {
    if (key === 'tiers' || key === 'quote' || key === 'gain' || key === 'offerGain' || key === 'goal') continue
    if (a[key] !== b[key]) return false
  }
  return (
    a.quote.quantity === b.quote.quantity && a.quote.cost === b.quote.cost && a.quote.affordable === b.quote.affordable
  )
}

export const ProducerCard = memo(function ProducerCard({
  def: entry,
  owned,
  quote,
  mode,
  unitRate,
  totalRate,
  shareOfProduction,
  tiers,
  offer: offerEntry,
  offerAffordable,
  nextTierAt,
  goal,
  mastered,
  byproductRate,
  byproductName,
  byproductIcon,
  iron,
  gain,
  offerGain,
  onBuy,
  onBuyUpgrade,
}: Props) {
  // v0.8.5: memo keeps the card still between ticks; the language still redraws it.
  useLang()
  const def = tProducer(entry)
  const offer = offerEntry ? tUpgrade(offerEntry) : null
  const striker = Boolean(def.clickBonus)
  return (
    <li
      className={`producer${quote.affordable ? ' producer--affordable' : ''}${mode === 'max' ? ' producer--max' : ''}`}
      data-testid={`producer-${def.id}`}
    >
      <span className="slot">
        <Icon id={def.icon} size={46} />
      </span>
      <div className="producer__body">
        <div className="producer__top">
          <h3 className="producer__name">{def.name}</h3>
          {mastered && (
            <span
              className="producer__mastered"
              title={L('Mastered: passing the forge on gives an Ember more', 'Maîtrisé : transmettre la forge donne une Braise de plus')}
              data-testid={`mastered-${def.id}`}
            >
              <Icon id="ember" size={16} />
              {L('Mastered', 'Maîtrisé')}
            </span>
          )}
          <span className="producer__owned" title={L(`${owned} owned`, `${owned} possédés`)} aria-label={L(`${owned} owned`, `${owned} possédés`)}>
            {owned}
          </span>
        </div>
        <p className="producer__desc">{def.description}</p>
        <div className="producer__buy">
          <p className="producer__rate">
            {striker ? (
              <>
                <span>{L(`+${formatRate(unitRate)} per strike each`, `+${formatRate(unitRate)} par coup chacun`)}</span>
                {owned > 0 && (
                  <span className="producer__total">
                    {L(`In all: +${formatRate(totalRate)} per strike`, `En tout : +${formatRate(totalRate)} par coup`)}
                  </span>
                )}
              </>
            ) : (
              <>
                <span>{L(`${formatRate(unitRate)}/s each`, `${formatRate(unitRate)}/s chacun`)}</span>
                {owned > 0 && (
                  <span className="producer__total" data-testid={`total-${def.id}`}>
                    {L(`In all: ${formatRate(totalRate)}/s`, `En tout : ${formatRate(totalRate)}/s`)}
                    {shareOfProduction > 0 && (
                      <span
                        className="producer__share"
                        title={L('Of all your production', 'De toute votre production')}
                      >
                        {` (${shareOfProduction < 0.01 ? '<1%' : formatPercent(shareOfProduction)})`}
                      </span>
                    )}
                  </span>
                )}
                {byproductRate > 0 && byproductName && (
                  <span className="producer__byproduct" data-testid={`byproduct-${def.id}`}>
                    {byproductIcon && <Icon id={byproductIcon} size={16} />}+{formatRate(byproductRate)} {byproductName}/s
                  </span>
                )}
                {iron !== null && def.iron && <IronLine kind={def.iron} multiplier={iron} id={def.id} />}
              </>
            )}
          </p>
          <span className="producer__deal">
            <GainTag gain={gain} short testId={`gain-${def.id}`} />
            <span
              className={`price${quote.affordable ? '' : ' price--short'}`}
              title={L(`${formatNumber(quote.cost)} ingots`, `${formatNumber(quote.cost)} lingots`)}
            >
              <Icon id="iron" size={20} />
              {formatCompact(quote.cost)}
            </span>
          </span>
          <button
            type="button"
            className="button button--buy"
            disabled={!quote.affordable}
            onClick={() => onBuy(def.id)}
            data-testid={`buy-${def.id}`}
          >
            {mode === 'max' ? (
              <>
                {/* Holds the width of the widest label, so the button never changes size. */}
                <span className="button__fit" aria-hidden="true">
                  {L('Buy max', 'Acheter max')}
                </span>
                <span className="button__text">{buyLabel(mode, quote)}</span>
              </>
            ) : (
              buyLabel(mode, quote)
            )}
          </button>
        </div>
      </div>
      {tiers.length > 0 && (
        <div
          className={`worker-upgrades${offer ? ' worker-upgrades--offer' : ''}${offerAffordable ? ' worker-upgrades--ready' : ''}`}
          data-testid={`worker-upgrades-${def.id}`}
        >
          <ol className="tiers" aria-label={L(`${def.name} upgrades`, `Améliorations : ${def.name}`)}>
            {tiers.map((tier) => (
              <li
                key={tier.def.id}
                className={`tier tier--${tier.status}${isWideEffect(tier.def.effect) ? ' tier--wide' : ''}`}
                title={tierTitle(tier)}
                aria-label={tierTitle(tier)}
                data-testid={`tier-${tier.def.id}`}
              >
                {tier.owned}
              </li>
            ))}
          </ol>
          {offer ? (
            <div className="worker-upgrades__offer">
              <span
                className="worker-upgrades__text"
                title={`${offer.name}: ${offer.description}${offerGain ? ` (${gainText(offerGain)})` : ''}`}
              >
                <span className="worker-upgrades__name">{offer.name}</span>
                <span
                  className={`worker-upgrades__effect${isWideEffect(offer.effect) ? ' worker-upgrades__effect--wide' : ''}`}
                  title={describeEffect(offer.effect)}
                >
                  {shortEffect(offer.effect)}
                </span>
                <GainTag gain={offerGain} short ratio={false} testId={`gain-upgrade-${offer.id}`} />
              </span>
              <span
                className={`price price--small${offerAffordable ? '' : ' price--short'}`}
                title={L(`${formatNumber(offer.cost)} ingots`, `${formatNumber(offer.cost)} lingots`)}
              >
                <Icon id="iron" size={16} />
                {formatCompact(offer.cost)}
              </span>
              <button
                type="button"
                className="button button--buy button--small"
                disabled={!offerAffordable}
                onClick={() => onBuyUpgrade(offer.id)}
                data-testid={`buy-upgrade-${offer.id}`}
              >
                {L('Upgrade', 'Améliorer')}
              </button>
            </div>
          ) : goal ? (
            <Goal goal={goal} owned={owned} def={def} />
          ) : (
            <span className="worker-upgrades__hint">
              {nextTierAt !== null
                ? L(`Next upgrade at ${nextTierAt} owned`, `Prochaine amélioration à ${nextTierAt} possédés`)
                : L('All upgrades bought', 'Toutes les améliorations achetées')}
            </span>
          )}
        </div>
      )}
    </li>
  )
}, sameCard)

/** v0.11: the next upgrade, how far it is, and what the missing workers cost in time. */
function Goal({ goal, owned, def }: { goal: WorkerGoal; owned: number; def: ProducerDef }) {
  const missing = Math.max(0, goal.at - owned)
  const progress = Math.min(1, owned / goal.at)
  return (
    <div className="worker-goal" data-testid={`goal-${def.id}`}>
      <p className="worker-goal__head">
        <span className="worker-goal__at">{L(`At ${goal.at}:`, `À ${goal.at} :`)}</span>{' '}
        <span className={`worker-goal__effect${isWideEffect(goal.effect) ? ' worker-goal__effect--wide' : ''}`}>
          <Emphasize text={goalEffect(goal.effect, def)} />
        </span>
        {goal.masteryEmbers > 0 && (
          <span className="worker-goal__mastery" data-testid={`goal-mastery-${def.id}`}>
            {L(' and ', ' et ')}
            <Icon id="ember" size={14} />
            {L(`+${goal.masteryEmbers} Ember of mastery`, `+${goal.masteryEmbers} Braise de maîtrise`)}
          </span>
        )}
        {goal.then && (
          <span className="worker-goal__then">
            {L(`, then at ${goal.then.at}: `, `, puis à ${goal.then.at} : `)}
            <span className="worker-goal__effect worker-goal__effect--wide">
              <Emphasize text={goalEffect(goal.then.effect, def)} />
            </span>
          </span>
        )}
      </p>
      <div className="worker-goal__road">
        <span className="progress worker-goal__bar" aria-hidden="true">
          <span className="progress__fill" style={{ width: `${progress * 100}%` }} />
        </span>
        <span className={`worker-goal__cost${goal.affordable ? ' worker-goal__cost--ready' : ''}`} data-testid={`goal-cost-${def.id}`}>
          {L(`${missing} more`, `Encore ${missing}`)}
          {goal.affordable
            ? L(', within reach now', ', déjà à votre portée')
            : goal.seconds !== null &&
              L(`, about ${roughDuration(goal.seconds)} of production`, `, soit environ ${roughDuration(goal.seconds)} de production`)}
        </span>
      </div>
    </div>
  )
}
