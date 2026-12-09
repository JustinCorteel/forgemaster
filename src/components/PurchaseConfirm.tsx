import { useState } from 'react'
import { answerPurchase, usePendingPurchase } from '../hooks/purchaseConfirm'
import { L, useLang } from '../i18n'
import { formatNumber } from '../utils/format'
import { GainTag } from './GainTag'
import { Icon } from './Icon'
import { Modal } from './Modal'

// v0.10.2: "Buy this?" before anything outside the Workers tab spends your ingots, coins,
// materials or Embers (see hooks/purchaseConfirm.ts).

export function PurchaseConfirm() {
  useLang()
  const request = usePendingPurchase()
  const [stopAsking, setStopAsking] = useState(false)
  if (!request) return null
  const close = () => {
    setStopAsking(false)
    answerPurchase(false)
  }
  const buy = () => {
    const stop = stopAsking
    setStopAsking(false)
    answerPurchase(true, stop)
  }
  return (
    <Modal
      title={L('Buy this?', 'Confirmer l’achat ?')}
      onEscape={close}
      actions={
        <>
          <button type="button" className="button button--quiet-dark" onClick={close} data-testid="purchase-cancel">
            {L('Cancel', 'Annuler')}
          </button>
          <button type="button" className="button button--primary" onClick={buy} data-autofocus data-testid="purchase-confirm">
            {request.verb}
          </button>
        </>
      }
    >
      <div className="purchase" data-testid="purchase-dialog">
        <p className="purchase__name">{request.name}</p>
        {request.detail && <p className="purchase__detail">{request.detail}</p>}
        {request.gain && (
          <p className="purchase__gain">
            <GainTag gain={request.gain} testId="purchase-gain" />
          </p>
        )}
        <ul className="purchase__costs" aria-label={L('Price', 'Prix')}>
          {request.costs.map((cost) => (
            <li key={cost.name} className="purchase__cost">
              <Icon id={cost.icon} size={22} />
              <span>
                {formatNumber(cost.amount)} {cost.name}
              </span>
            </li>
          ))}
        </ul>
        <label className="purchase__stop">
          <input
            type="checkbox"
            checked={stopAsking}
            onChange={(e) => setStopAsking(e.target.checked)}
            data-testid="purchase-stop-asking"
          />
          <span>
            {L(
              'Don’t ask again on this device (you can turn it back on in Save & load)',
              'Ne plus demander sur cet appareil (réactivable dans Sauvegarde)',
            )}
          </span>
        </label>
      </div>
    </Modal>
  )
}
