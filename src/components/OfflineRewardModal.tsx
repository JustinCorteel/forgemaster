import { BALANCE } from '../data/balance'
import { MILESTONES } from '../data/milestones'
import { L } from '../i18n'
import { tMaterial } from '../i18n/data'
import type { OfflineReport } from '../types/game'
import { formatCompact, formatDuration, formatNumber, formatPercent, formatRate } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'

export function OfflineRewardModal({ report, onCollect }: { report: OfflineReport; onCollect: () => void }) {
  const fullLimit = report.limitSeconds ?? BALANCE.offline.maxSeconds
  const slowLimit = report.slowLimitSeconds ?? BALANCE.offline.slowSeconds
  const slow = report.slowSeconds ?? 0
  const slowRate = report.slowEfficiency ?? BALANCE.offline.slowEfficiency
  const stopped = report.secondsAway > report.secondsCounted + slow + 1
  const away = formatDuration(report.secondsAway)
  const counted = formatDuration(report.secondsCounted)
  const total = fullLimit + slowLimit
  // How far the absence went along the fires: full, then low, then out.
  const reach = Math.min(1, (report.secondsCounted + slow) / total)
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
        {slow > 0
          ? stopped
            ? L(
                `Your workers kept the fires going for ${counted}, let them burn low for ${formatDuration(slow)}, then waited for you.`,
                `Vos ouvriers ont entretenu les feux pendant ${counted}, les ont laissés couver ${formatDuration(slow)}, puis vous ont attendu.`,
              )
            : L(
                `Your workers kept the fires going for ${counted}, then let them burn low.`,
                `Vos ouvriers ont entretenu les feux pendant ${counted}, puis les ont laissés couver.`,
              )
          : L('Your workers kept the fires going.', 'Vos ouvriers ont entretenu les feux.')}
      </p>
      {/* v0.10: the absence along the fires: full (50%), then low (15%), then the forge waits. */}
      <div className="offline-fires" data-testid="offline-fires" aria-hidden="true">
        <span className="offline-fires__full" style={{ flexGrow: fullLimit }}>
          {L(`${formatDuration(fullLimit)} at ${formatPercent(report.efficiency)}`, `${formatDuration(fullLimit)} à ${formatPercent(report.efficiency)}`)}
        </span>
        <span className="offline-fires__low" style={{ flexGrow: slowLimit }}>
          {L(`then ${formatDuration(slowLimit)} at ${formatPercent(slowRate)}`, `puis ${formatDuration(slowLimit)} à ${formatPercent(slowRate)}`)}
        </span>
        <span className="offline-fires__mark" style={{ left: `${reach * 100}%` }} />
      </div>
      <dl className="offline-stats">
        <div>
          <dt>Production</dt>
          <dd>{L(`${formatRate(report.productionPerSecond)} per second`, `${formatRate(report.productionPerSecond)} par seconde`)}</dd>
        </div>
        <div>
          <dt>{L(`Full fires (${formatPercent(report.efficiency)})`, `Plein feu (${formatPercent(report.efficiency)})`)}</dt>
          <dd data-testid="offline-counted">{counted}</dd>
        </div>
        {slow > 0 && (
          <div>
            <dt>{L(`Low fires (${formatPercent(slowRate)})`, `Feux couvés (${formatPercent(slowRate)})`)}</dt>
            <dd data-testid="offline-slow">{formatDuration(slow)}</dd>
          </div>
        )}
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
        {stopped
          ? L(
              `The forge stops after ${formatDuration(total)} without you. Come back sooner to keep it burning.`,
              `La forge s’arrête après ${formatDuration(total)} sans vous. Revenez plus tôt pour qu’elle continue de brûler.`,
            )
          : L(
              `While you are away: ${formatDuration(fullLimit)} at ${formatPercent(report.efficiency)}, then low fires at ${formatPercent(slowRate)} up to ${formatDuration(total)}.`,
              `Pendant votre absence : ${formatDuration(fullLimit)} à ${formatPercent(report.efficiency)}, puis des feux couvés à ${formatPercent(slowRate)} jusqu’à ${formatDuration(total)}.`,
            )}
      </p>
    </Modal>
  )
}
