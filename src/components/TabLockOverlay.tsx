import { L } from '../i18n'
import { Modal } from './Modal'

/** Shown in every tab except the one that plays, so two tabs never overwrite each other's save. */
export function TabLockOverlay({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <Modal
      title={L('Your forge is open in another tab', 'Votre forge est ouverte dans un autre onglet')}
      actions={
        <button type="button" className="button button--primary" onClick={onTakeOver} data-autofocus data-testid="play-here">
          {L('Play here', 'Jouer ici')}
        </button>
      }
    >
      <p>
        {L(
          'Only one tab can run the forge at a time, so your progress is never overwritten.',
          'Un seul onglet peut faire tourner la forge à la fois, pour que votre progression ne soit jamais écrasée.',
        )}
      </p>
      <p className="modal__note">
        {L(
          'Playing here pauses the other tab. It saves first, and you continue exactly where it stopped.',
          'Jouer ici met l’autre onglet en pause. Il sauvegarde d’abord, et vous reprenez exactement là où il s’est arrêté.',
        )}
      </p>
    </Modal>
  )
}
