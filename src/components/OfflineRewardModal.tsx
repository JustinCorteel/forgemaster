import { BALANCE } from '../data/balance'
import { MILESTONES } from '../data/milestones'
import { L } from '../i18n'
import { tMaterial } from '../i18n/data'
import type { OfflineReport } from '../types/game'
import { formatCompact, formatDuration, formatNumber, formatPercent, formatRate } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'

export function OfflineRewardModal({ report, onCollect }: { report: OfflineReport; onCollect: () => void }) {
  const capped = report.secondsAway > report.secondsCounted
  const limit = formatDuration(report.limitSeconds ?? BALANCE.offline.maxSeconds)
  const away = formatDuration(report.secondsAway)
  const counted = formatDuration(report.secondsCounted)
  return (
    <Modal
      title={L('Welcome back, smith', 'Bon retour, forgeron')}
      actions={
        <button type="button" className="button button--primary" onClick={onCollect} data-autofocus data-testid="collect-offline">
          {L(`Collect ${formatCompact(report.gain)} ingots`, `Récupérer ${formatCompact(report.gain)} lingots`)}
        </button>
      }
    >
      <p>
        {L('You were away for ', 'Vous êtes parti pendant ')}
        <strong>{away}</strong>.{' '}
        {capped
          ? L(
              `Your workers kept the fires going for ${counted}, then waited for you.`,
              `Vos ouvriers ont entretenu les feux pendant ${counted}, puis vous ont attendu.`,
            )
          : L('Your workers kept the fires going.', 'Vos ouvriers ont entretenu les feux.')}
      </p>
      <dl className="offline-stats">
        <div>
          <dt>Production</dt>
          <dd>{L(`${formatRate(report.productionPerSecond)} per second`, `${formatRate(report.productionPerSecond)} par seconde`)}</dd>
        </div>
        <div>
          <dt>{L('Efficiency while away', 'Efficacité en votre absence')}</dt>
          <dd>{formatPercent(report.efficiency)}</dd>
        </div>
        {(report.temperedSeconds ?? 0) > 0 && (
          // v0.9.1 Rune of Temper: the heat stored by striking, spent at full rate.
          <div data-testid="offline-temper">
            <dt>{L('Rune of Temper', 'Rune de Trempe')}</dt>
            <dd>
              {L(
                `${formatDuration(report.temperedSeconds ?? 0)} at full rate`,
                `${formatDuration(report.temperedSeconds ?? 0)} à plein régime`,
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>{L('Time counted', 'Temps compté')}</dt>
          <dd data-testid="offline-counted">
            {counted}
            {capped && <span className="offline-stats__limit"> {L('(limit)', '(limite)')}</span>}
          </dd>
        </div>
      </dl>
      <div className="offline-total">
        <Icon id="iron" size={40} />
        <div>
          <span className="offline-total__value" data-testid="offline-gain">
            {formatNumber(report.gain)}
          </span>
          <span className="offline-total__label">{L('ingots collected', 'lingots récupérés')}</span>
        </div>
      </div>
      {report.materials && Object.keys(report.materials).length > 0 && (
        <p className="modal__note" data-testid="offline-materials">
          {L('Also made: ', 'Également produit : ')}
          {MILESTONES.filter((m) => (report.materials?.[m.id] ?? 0) >= 1)
            .map((m) => `${formatNumber(report.materials?.[m.id] ?? 0)} ${tMaterial(m).resource.toLowerCase()}`)
            .join(', ')}
          .
        </p>
      )}
      <p className="modal__note" data-testid="offline-limit">
        {capped
          ? L(
              `The forge stops after ${limit} without you. Come back more often to keep it running.`,
              `La forge s’arrête après ${limit} sans vous. Revenez plus souvent pour qu’elle continue de tourner.`,
            )
          : L(
              `While you are away, your workers keep going for up to ${limit}.`,
              `Pendant votre absence, vos ouvriers continuent jusqu’à ${limit}.`,
            )}
      </p>
    </Modal>
  )
}
