import { Modal } from './Modal'

export function ConfirmResetDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal
      title="Reset the forge?"
      tone="danger"
      onEscape={onCancel}
      actions={
        <>
          <button type="button" className="button button--quiet-dark" onClick={onCancel} data-autofocus>
            Keep playing
          </button>
          <button type="button" className="button button--danger" onClick={onConfirm} data-testid="confirm-reset">
            Erase save and restart
          </button>
        </>
      }
    >
      <p>
        This erases your ingots, workers, upgrades and achievements, then starts a new forge from zero. It can't be
        undone.
      </p>
    </Modal>
  )
}
