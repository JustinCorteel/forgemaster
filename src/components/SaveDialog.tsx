import { useEffect, useRef, useState } from 'react'
import { sound } from '../audio/sound'
import { cloudNoAccess } from '../systems/cloudSave'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { getTotalOwned } from '../systems/production'
import { GAME_VERSION } from '../systems/saveSystem'
import type { GameState } from '../types/game'
import { getClaudeRuntime, getDownloads, type DownloadsNs } from '../utils/claudeRuntime'
import { L } from '../i18n'
import { formatAgo, formatDateTime, formatNumber } from '../utils/format'
import { Modal } from './Modal'
import { useConfirmPurchases } from '../hooks/purchaseConfirm'

interface Props {
  snapshot: GameSnapshot
  engine: GameEngine
  onClose: () => void
  onRequestReset: () => void
  /** v0.7.8: What's new, reachable here on phones (the header hides the version there). */
  onOpenNotes: () => void
}

/** The phone's share sheet (v0.7.5): to send the code to yourself, by mail, message or nearby share. */
const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canReadClipboard = () => typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function'

function fileDate(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function SaveDialog({ snapshot, engine, onClose, onRequestReset, onOpenNotes }: Props) {
  const [confirmBuys, setConfirmBuys] = useConfirmPurchases()
  const inArtifact = getClaudeRuntime() !== null
  const [exported, setExported] = useState(() => engine.exportSave())
  const [downloads, setDownloads] = useState<DownloadsNs | null>(null)
  // Shown next to the buttons that caused it, so it is on screen on a phone too.
  const [notice, setNotice] = useState<{ text: string; where: 'status' | 'code' | 'load' } | null>(null)
  const [importText, setImportText] = useState('')
  const [preview, setPreview] = useState<{ state: GameState } | { error: string } | null>(null)
  const codeRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (inArtifact) void getDownloads().then(setDownloads)
  }, [inArtifact])

  const say = (text: string, where: 'status' | 'code' | 'load' = 'status') => setNotice({ text, where })

  const saveNow = () => {
    const ok = engine.saveNow()
    setExported(engine.exportSave())
    if (ok) sound.purchase()
    say(
      ok
        ? L('Saved.', 'Enregistré.')
        : L('The save failed. Your previous save was kept.', 'La sauvegarde a échoué. La précédente a été gardée.'),
    )
  }

  const copyCode = async () => {
    if (!exported) return
    try {
      await navigator.clipboard.writeText(exported.code)
      say(L('Save code copied.', 'Code de sauvegarde copié.'), 'code')
    } catch {
      codeRef.current?.select()
      say(
        L(
          'Copying was blocked here. The code is selected: press Ctrl+C (Cmd+C on Mac).',
          'La copie est bloquée ici. Le code est sélectionné : appuyez sur Ctrl+C (Cmd+C sur Mac).',
        ),
        'code',
      )
    }
  }

  /** Sends the code to your other device through the share sheet; copies it where there is none. */
  const sendCode = async () => {
    const fresh = engine.exportSave()
    if (!fresh) return
    setExported(fresh)
    const text = L(
      `My FORGEMASTER save (${formatDateTime(Date.now())}). On your other device: Save & load, then Paste.\n\n${fresh.code}`,
      `Ma sauvegarde FORGEMASTER (${formatDateTime(Date.now())}). Sur l’autre appareil : Sauvegarde, puis Coller.\n\n${fresh.code}`,
    )
    try {
      await navigator.share({ title: L('My FORGEMASTER save', 'Ma sauvegarde FORGEMASTER'), text })
      say(
        L(
          'Sent. On your other device, open Save & load and tap Paste.',
          'Envoyé. Sur l’autre appareil, ouvrez Sauvegarde et touchez Coller.',
        ),
        'code',
      )
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(text)
        say(
          L(
            'Sharing is not available here, so the code was copied: send it to yourself, then Paste it on the other device.',
            'Le partage n’est pas disponible ici, alors le code a été copié : envoyez-le-vous, puis collez-le sur l’autre appareil.',
          ),
          'code',
        )
      } catch {
        codeRef.current?.select()
        say(
          L(
            'Sharing is not available here. The code is selected: copy it and send it to yourself.',
            'Le partage n’est pas disponible ici. Le code est sélectionné : copiez-le et envoyez-le-vous.',
          ),
          'code',
        )
      }
    }
  }

  /** Reads a code from the clipboard and shows what it holds, ready to load. */
  const pasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setPreview({
          error: L(
            'The clipboard is empty. Copy the save code on your other device first.',
            'Le presse-papiers est vide. Copiez d’abord le code de sauvegarde sur l’autre appareil.',
          ),
        })
        return
      }
      setImportText(text.length > 20_000 ? `${text.slice(0, 200)}…` : text)
      checkImport(text)
    } catch {
      importRef.current?.focus()
      say(
        L(
          'Pasting was blocked here: paste the code into the box (Ctrl+V, or a long press on a phone).',
          'Le collage est bloqué ici : collez le code dans la case (Ctrl+V, ou un appui long sur téléphone).',
        ),
        'load',
      )
    }
  }

  const downloadFile = async () => {
    const fresh = engine.exportSave()
    if (!fresh) return
    setExported(fresh)
    const filename = `forgemaster-save-${fileDate()}.json`
    if (inArtifact) {
      if (!downloads) {
        say(
          L(
            'Downloads are not available here. Copy the save code instead.',
            'Les téléchargements ne sont pas disponibles ici. Copiez plutôt le code.',
          ),
          'code',
        )
        return
      }
      try {
        await downloads.save({ filename, data: fresh.json })
        say(L('Save file downloaded.', 'Fichier de sauvegarde téléchargé.'), 'code')
      } catch (e) {
        const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
        say(
          code === 'declined'
            ? L('Download cancelled.', 'Téléchargement annulé.')
            : L('The download did not go through. Copy the save code instead.', 'Le téléchargement n’a pas abouti. Copiez plutôt le code.'),
          'code',
        )
      }
      return
    }
    const url = URL.createObjectURL(new Blob([fresh.json], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    say(L('Save file downloaded.', 'Fichier de sauvegarde téléchargé.'), 'code')
  }

  const checkImport = (text: string) => {
    const result = engine.previewImport(text)
    setPreview(result.ok ? { state: result.state } : { error: result.error })
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      setImportText(text.length > 20_000 ? `${text.slice(0, 200)}…` : text)
      checkImport(text)
    } catch {
      setPreview({ error: L('That file could not be read.', 'Ce fichier n’a pas pu être lu.') })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const confirmImport = () => {
    if (!preview || !('state' in preview)) return
    engine.importSave(preview.state)
    sound.collect()
    onClose()
  }

  const { saveStatus, now } = snapshot
  const local = !saveStatus.persistent
    ? L(
        'Blocked by this browser. Use a save code to keep your progress.',
        'Bloqué par ce navigateur. Utilisez un code de sauvegarde pour garder votre progression.',
      )
    : !saveStatus.ok
      ? L('The last save failed. Your previous save was kept.', 'La dernière sauvegarde a échoué. La précédente a été gardée.')
      : saveStatus.lastSavedAt === null
        ? L('Not saved yet', 'Pas encore enregistré')
        : L(`Saved ${formatAgo(now - saveStatus.lastSavedAt)}`, `Enregistré ${formatAgo(now - saveStatus.lastSavedAt)}`)
  const cloud = saveStatus.cloud
  const cloudText =
    cloud.state === 'off'
      ? (cloud.message ??
        (inArtifact
          ? cloudNoAccess()
          : L(
              'Available when the game is played as a published Claude artifact.',
              'Disponible quand le jeu est joué comme artifact Claude publié.',
            )))
      : cloud.state === 'connecting'
        ? L('Connecting…', 'Connexion…')
        : cloud.state === 'saving'
          ? L('Saving…', 'Enregistrement…')
          : cloud.state === 'error'
            ? (cloud.message ?? L('Unavailable.', 'Indisponible.'))
            : cloud.lastSyncedAt
              ? L(`Synced ${formatAgo(now - cloud.lastSyncedAt)}`, `Synchronisé ${formatAgo(now - cloud.lastSyncedAt)}`)
              : L('Ready', 'Prêt')

  return (
    <Modal
      title={L('Save & load', 'Sauvegarde')}
      wide
      onEscape={onClose}
      actions={
        <button type="button" className="button button--quiet-dark" onClick={onClose} data-autofocus>
          {L('Close', 'Fermer')}
        </button>
      }
    >
      <section className="save-section">
        <p>
          {L(
            'Your forge saves itself every 10 seconds, after each purchase and when you leave the page.',
            'Votre forge s’enregistre toute seule toutes les 10 secondes, après chaque achat et quand vous quittez la page.',
          )}
        </p>
        <dl className="save-status">
          <div>
            <dt>{L('This browser', 'Ce navigateur')}</dt>
            <dd data-testid="local-status">{local}</dd>
          </div>
          <div>
            <dt>{L('Your Claude account', 'Votre compte Claude')}</dt>
            <dd data-testid="cloud-status" className={`cloud-status cloud-status--${cloud.state}`}>
              {cloudText}
            </dd>
          </div>
        </dl>
        <div className="save-row">
          <button type="button" className="button button--primary" onClick={saveNow} data-testid="save-now">
            {L('Save now', 'Enregistrer')}
          </button>
          <button type="button" className="button button--parchment" onClick={onOpenNotes} data-testid="open-notes-saves">
            {L(`What's new in ${GAME_VERSION}`, `Nouveautés de la ${GAME_VERSION}`)}
          </button>
          <button
            type="button"
            className="button button--parchment"
            onClick={() => {
              engine.replayTips()
              onClose()
            }}
            data-testid="replay-tips"
          >
            {L('Show the tutorial again', 'Revoir le tutoriel')}
          </button>
          {notice?.where === 'status' && (
            <span className="save-notice" role="status">
              {notice.text}
            </span>
          )}
        </div>
        {/* v0.10.2: whether purchases outside the Workers tab ask first, on this device. */}
        <label className="save-toggle">
          <input type="checkbox" checked={confirmBuys} onChange={(e) => setConfirmBuys(e.target.checked)} data-testid="confirm-purchases" />
          <span>
            {L(
              'Ask before each purchase (workers and their upgrades aside)',
              'Demander confirmation avant chaque achat (sauf les ouvriers et leurs améliorations)',
            )}
          </span>
        </label>
      </section>

      <section className="save-section">
        <h3 className="save-section__title">{L('Save code', 'Code de sauvegarde')}</h3>
        <p className="save-section__hint">
          {L(
            'To play on another device, send this code to yourself, then paste it there. You can also keep it to restore your forge later.',
            'Pour jouer sur un autre appareil, envoyez-vous ce code, puis collez-le là-bas. Vous pouvez aussi le garder pour restaurer votre forge plus tard.',
          )}
        </p>
        <textarea
          ref={codeRef}
          className="save-code"
          readOnly
          value={exported?.code ?? ''}
          aria-label={L('Your save code', 'Votre code de sauvegarde')}
          data-testid="save-code"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="save-row">
          {canShare() && (
            <button type="button" className="button button--primary" onClick={() => void sendCode()} data-testid="send-code">
              {L('Send to another device', 'Envoyer vers un autre appareil')}
            </button>
          )}
          <button type="button" className="button button--parchment" onClick={() => void copyCode()} data-testid="copy-code">
            {L('Copy code', 'Copier le code')}
          </button>
          {(!inArtifact || downloads) && (
            <button type="button" className="button button--parchment" onClick={() => void downloadFile()} data-testid="download-save">
              {L('Download save file', 'Télécharger la sauvegarde')}
            </button>
          )}
        </div>
        {notice?.where === 'code' && (
          <p className="save-notice" role="status" data-testid="code-notice">
            {notice.text}
          </p>
        )}
      </section>

      <section className="save-section">
        <h3 className="save-section__title">{L('Load a save', 'Charger une sauvegarde')}</h3>
        <textarea
          ref={importRef}
          className="save-code save-code--input"
          value={importText}
          placeholder={L(
            'Paste a save code, or the whole message it came in',
            'Collez un code de sauvegarde, ou tout le message qui le contient',
          )}
          aria-label={L('Save code to load', 'Code de sauvegarde à charger')}
          data-testid="import-code"
          onChange={(e) => {
            setImportText(e.target.value)
            setPreview(null)
          }}
          onPaste={(e) => {
            // A pasted code is checked at once (v0.7.5): one step less before loading it.
            const text = e.clipboardData.getData('text')
            if (!text.trim()) return
            e.preventDefault()
            setImportText(text.length > 20_000 ? `${text.slice(0, 200)}…` : text)
            checkImport(text)
          }}
        />
        <div className="save-row">
          {canReadClipboard() && (
            <button type="button" className="button button--primary" onClick={() => void pasteCode()} data-testid="paste-code">
              {L('Paste', 'Coller')}
            </button>
          )}
          <button
            type="button"
            className="button button--parchment"
            onClick={() => checkImport(importText)}
            disabled={!importText.trim()}
            data-testid="check-import"
          >
            {L('Load code', 'Charger le code')}
          </button>
          <button type="button" className="button button--parchment" onClick={() => fileRef.current?.click()}>
            {L('Open save file', 'Ouvrir un fichier')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.txt,application/json,text/plain"
            hidden
            data-testid="import-file"
            onChange={(e) => void openFile(e.target.files?.[0])}
          />
        </div>
        {notice?.where === 'load' && (
          <p className="save-notice" role="status">
            {notice.text}
          </p>
        )}
        {preview && 'error' in preview && (
          <p className="save-error" role="alert">
            {preview.error}
          </p>
        )}
        {preview && 'state' in preview && (
          <div className="import-preview" data-testid="import-preview">
            <p>
              {L('Save from ', 'Sauvegarde du ')}
              <strong>{formatDateTime(preview.state.lastSavedAt)}</strong>
              {L(
                `: ${formatNumber(preview.state.ingots)} ingots, ${formatNumber(preview.state.totalProduced)} produced, ${getTotalOwned(preview.state.producers)} workers and machines, ${preview.state.purchasedUpgrades.length} upgrades.`,
                ` : ${formatNumber(preview.state.ingots)} lingots, ${formatNumber(preview.state.totalProduced)} produits, ${getTotalOwned(preview.state.producers)} ouvriers et machines, ${preview.state.purchasedUpgrades.length} améliorations.`,
              )}
            </p>
            <p className="save-section__hint">
              {L('Loading it replaces your current forge.', 'La charger remplace votre forge actuelle.')}
            </p>
            <div className="save-row">
              <button type="button" className="button button--danger" onClick={confirmImport} data-testid="confirm-import">
                {L('Replace my forge', 'Remplacer ma forge')}
              </button>
              <button type="button" className="button button--quiet-dark" onClick={() => setPreview(null)}>
                {L('Cancel', 'Annuler')}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="save-section save-section--danger">
        <h3 className="save-section__title">{L('Start over', 'Recommencer')}</h3>
        <div className="save-row">
          <button type="button" className="button button--quiet-dark" onClick={onRequestReset} data-testid="open-reset">
            {L('Reset the forge…', 'Réinitialiser la forge…')}
          </button>
        </div>
      </section>
    </Modal>
  )
}
