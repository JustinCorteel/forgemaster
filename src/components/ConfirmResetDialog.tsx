import { L } from '../i18n'
import { Modal } from './Modal'

export function ConfirmResetDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal
      title={L('Reset the forge?', 'Réinitialiser la forge ?')}
      tone="danger"
      onEscape={onCancel}
      actions={
        <>
          <button type="button" className="button button--quiet-dark" onClick={onCancel} data-autofocus>
            {L('Keep playing', 'Continuer à jouer')}
          </button>
          <button type="button" className="button button--danger" onClick={onConfirm} data-testid="confirm-reset">
            {L('Erase save and restart', 'Effacer et recommencer')}
          </button>
        </>
      }
    >
      <p>
        {L(
          "This erases your ingots, workers, upgrades and achievements, then starts a new forge from zero. It can't be undone.",
          'Cela efface vos lingots, ouvriers, améliorations et succès, puis démarre une nouvelle forge de zéro. Impossible de revenir en arrière.',
        )}
      </p>
    </Modal>
  )
}
