import { memo } from 'react'
import type { BuyMode, ProducerDef, PurchaseQuote, UpgradeDef } from '../types/game'
import type { TierStatus } from '../systems/upgrades'
import { describeEffect, isWideEffect, shortEffect } from '../systems/upgrades'
import { L, useLang } from '../i18n'
import { tProducer, tUpgrade } from '../i18n/data'
import { formatCompact, formatNumber, formatRate } from '../utils/format'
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
  /** Material this worker makes per second in total (0 when none or not discovered yet). */
  byproductRate: number
  byproductName: string | null
  byproductIcon: string | null
  onBuy: (id: string) => void
  onBuyUpgrade: (id: string) => void
}

function buyLabel(mode: BuyMode, quote: PurchaseQuote): string {
  if (mode === 1) return L('Buy', 'Acheter')
  if (mode === 10) return L('Buy 10', 'Acheter 10')
  return quote.quantity > 0 ? L(`Buy ${quote.quantity}`, `Acheter ${quote.quantity}`) : L('Buy max', 'Acheter max')
}

function tierTitle(tier: TierView): string {
  const name = tUpgrade(tier.def).name
  if (tier.status === 'locked') return L(`${name}: revealed at ${tier.owned} owned`, `${name} : apparaît à ${tier.owned} possédés`)
  return `${name}: ${describeEffect(tier.def.effect)}${tier.status === 'owned' ? L(' (owned)', ' (achetée)') : ''}`
}

/** Re-render only when something shown on the card changed (the panel re-renders 10 times a second). */
function sameCard(a: Props, b: Props): boolean {
  for (const key of Object.keys(a) as (keyof Props)[]) {
    if (key === 'tiers' || key === 'quote') continue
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
  byproductRate,
  byproductName,
  byproductIcon,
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
                    {L(`+${formatRate(totalRate)} per strike total`, `+${formatRate(totalRate)} par coup au total`)}
                  </span>
                )}
              </>
            ) : (
              <>
                <span>{L(`${formatRate(unitRate)}/s each`, `${formatRate(unitRate)}/s chacun`)}</span>
                {owned > 0 && (
                  <span className="producer__total">
                    {L(`${formatRate(totalRate)}/s total`, `${formatRate(totalRate)}/s au total`)}
                    {shareOfProduction > 0 &&
                      L(
                        ` (${shareOfProduction < 0.01 ? '<1' : Math.round(shareOfProduction * 100)}%)`,
                        ` (${shareOfProduction < 0.01 ? '<1' : Math.round(shareOfProduction * 100)} %)`,
                      )}
                  </span>
                )}
                {byproductRate > 0 && byproductName && (
                  <span className="producer__byproduct" data-testid={`byproduct-${def.id}`}>
                    {byproductIcon && <Icon id={byproductIcon} size={16} />}+{formatRate(byproductRate)} {byproductName}/s
                  </span>
                )}
              </>
            )}
          </p>
          <span
            className={`price${quote.affordable ? '' : ' price--short'}`}
            title={L(`${formatNumber(quote.cost)} ingots`, `${formatNumber(quote.cost)} lingots`)}
          >
            <Icon id="iron" size={20} />
            {formatCompact(quote.cost)}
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
              <span className="worker-upgrades__text" title={`${offer.name}: ${offer.description}`}>
                <span className="worker-upgrades__name">{offer.name}</span>
                <span
                  className={`worker-upgrades__effect${isWideEffect(offer.effect) ? ' worker-upgrades__effect--wide' : ''}`}
                  title={describeEffect(offer.effect)}
                >
                  {shortEffect(offer.effect)}
                </span>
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
