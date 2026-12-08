import { BALANCE } from '../data/balance'
import { MILESTONES } from '../data/milestones'
import type { OfflineReport } from '../types/game'
import { formatCompact, formatDuration, formatNumber, formatRate } from '../utils/format'
import { Icon } from './Icon'
import { Modal } from './Modal'

export function OfflineRewardModal({ report, onCollect }: { report: OfflineReport; onCollect: () => void }) {
  const capped = report.secondsAway > report.secondsCounted
  const limit = formatDuration(report.limitSeconds ?? BALANCE.offline.maxSeconds)
  return (
    <Modal
      title="Welcome back, smith"
      actions={
        <button type="button" className="button button--primary" onClick={onCollect} data-autofocus data-testid="collect-offline">
          Collect {formatCompact(report.gain)} ingots
        </button>
      }
    >
      <p>
        You were away for <strong>{formatDuration(report.secondsAway)}</strong>.{' '}
        {capped
          ? `Your workers kept the fires going for ${formatDuration(report.secondsCounted)}, then waited for you.`
          : 'Your workers kept the fires going.'}
      </p>
      <dl className="offline-stats">
        <div>
          <dt>Production</dt>
          <dd>{formatRate(report.productionPerSecond)} per second</dd>
        </div>
        <div>
          <dt>Efficiency while away</dt>
          <dd>{Math.round(report.efficiency * 100)}%</dd>
        </div>
        <div>
          <dt>Time counted</dt>
          <dd data-testid="offline-counted">
            {formatDuration(report.secondsCounted)}
            {capped && <span className="offline-stats__limit"> (limit)</span>}
          </dd>
        </div>
      </dl>
      <div className="offline-total">
        <Icon id="iron" size={40} />
        <div>
          <span className="offline-total__value" data-testid="offline-gain">
            {formatNumber(report.gain)}
          </span>
          <span className="offline-total__label">ingots collected</span>
        </div>
      </div>
      {report.materials && Object.keys(report.materials).length > 0 && (
        <p className="modal__note" data-testid="offline-materials">
          Also made:{' '}
          {MILESTONES.filter((m) => (report.materials?.[m.id] ?? 0) >= 1)
            .map((m) => `${formatNumber(report.materials?.[m.id] ?? 0)} ${m.resource.toLowerCase()}`)
            .join(', ')}
          .
        </p>
      )}
      <p className="modal__note" data-testid="offline-limit">
        {capped
          ? `The forge stops after ${limit} without you. Come back more often to keep it running.`
          : `While you are away, your workers keep going for up to ${limit}.`}
      </p>
    </Modal>
  )
}
