import { Modal } from './Modal'

/** Shown in every tab except the one that plays, so two tabs never overwrite each other's save. */
export function TabLockOverlay({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <Modal
      title="Your forge is open in another tab"
      actions={
        <button type="button" className="button button--primary" onClick={onTakeOver} data-autofocus data-testid="play-here">
          Play here
        </button>
      }
    >
      <p>Only one tab can run the forge at a time, so your progress is never overwritten.</p>
      <p className="modal__note">Playing here pauses the other tab. It saves first, and you continue exactly where it stopped.</p>
    </Modal>
  )
}
