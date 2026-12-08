import type { PatchNote } from '../data/patchNotes'
import { getLang, L } from '../i18n'
import { tPatchNote } from '../i18n/data'
import { Modal } from './Modal'

const dateFormats = {
  en: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  fr: new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
}

function releaseDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : dateFormats[getLang()].format(d)
}

/** What's new (v0.7.8): the notes of one or more stable releases, newest first. */
export function PatchNotesDialog({ notes, onClose }: { notes: readonly PatchNote[]; onClose: () => void }) {
  return (
    <Modal
      title={L("What's new", 'Nouveautés')}
      wide
      onEscape={onClose}
      actions={
        <button type="button" className="button button--primary" onClick={onClose} data-autofocus data-testid="close-notes">
          {L('Back to the forge', 'Retour à la forge')}
        </button>
      }
    >
      <div className="patch-notes" data-testid="patch-notes">
        {notes.map(tPatchNote).map((note) => (
          <section key={note.version} className="patch-note">
            <h3 className="patch-note__title">{note.title}</h3>
            <p className="patch-note__meta">
              {L(`Version ${note.version}, ${releaseDate(note.date)}`, `Version ${note.version}, ${releaseDate(note.date)}`)}
            </p>
            <ul className="patch-note__changes">
              {note.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
