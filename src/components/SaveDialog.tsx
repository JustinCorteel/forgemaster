import { useEffect, useRef, useState } from 'react'
import { sound } from '../audio/sound'
import { CLOUD_NO_ACCESS } from '../systems/cloudSave'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { getTotalOwned } from '../systems/production'
import { GAME_VERSION } from '../systems/saveSystem'
import type { GameState } from '../types/game'
import { getClaudeRuntime, getDownloads, type DownloadsNs } from '../utils/claudeRuntime'
import { formatAgo, formatNumber } from '../utils/format'
import { Modal } from './Modal'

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
    say(ok ? 'Saved.' : 'The save failed. Your previous save was kept.')
  }

  const copyCode = async () => {
    if (!exported) return
    try {
      await navigator.clipboard.writeText(exported.code)
      say('Save code copied.', 'code')
    } catch {
      codeRef.current?.select()
      say('Copying was blocked here. The code is selected: press Ctrl+C (Cmd+C on Mac).', 'code')
    }
  }

  /** Sends the code to your other device through the share sheet; copies it where there is none. */
  const sendCode = async () => {
    const fresh = engine.exportSave()
    if (!fresh) return
    setExported(fresh)
    const text = `My FORGEMASTER save (${new Date().toLocaleString()}). On your other device: Save & load, then Paste.\n\n${fresh.code}`
    try {
      await navigator.share({ title: 'My FORGEMASTER save', text })
      say('Sent. On your other device, open Save & load and tap Paste.', 'code')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(text)
        say('Sharing is not available here, so the code was copied: send it to yourself, then Paste it on the other device.', 'code')
      } catch {
        codeRef.current?.select()
        say('Sharing is not available here. The code is selected: copy it and send it to yourself.', 'code')
      }
    }
  }

  /** Reads a code from the clipboard and shows what it holds, ready to load. */
  const pasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setPreview({ error: 'The clipboard is empty. Copy the save code on your other device first.' })
        return
      }
      setImportText(text.length > 20_000 ? `${text.slice(0, 200)}…` : text)
      checkImport(text)
    } catch {
      importRef.current?.focus()
      say('Pasting was blocked here: paste the code into the box (Ctrl+V, or a long press on a phone).', 'load')
    }
  }

  const downloadFile = async () => {
    const fresh = engine.exportSave()
    if (!fresh) return
    setExported(fresh)
    const filename = `forgemaster-save-${fileDate()}.json`
    if (inArtifact) {
      if (!downloads) {
        say('Downloads are not available here. Copy the save code instead.', 'code')
        return
      }
      try {
        await downloads.save({ filename, data: fresh.json })
        say('Save file downloaded.', 'code')
      } catch (e) {
        const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
        say(code === 'declined' ? 'Download cancelled.' : 'The download did not go through. Copy the save code instead.', 'code')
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
    say('Save file downloaded.', 'code')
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
      setPreview({ error: 'That file could not be read.' })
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
    ? 'Blocked by this browser. Use a save code to keep your progress.'
    : !saveStatus.ok
      ? 'The last save failed. Your previous save was kept.'
      : saveStatus.lastSavedAt === null
        ? 'Not saved yet'
        : `Saved ${formatAgo(now - saveStatus.lastSavedAt)}`
  const cloud = saveStatus.cloud
  const cloudText =
    cloud.state === 'off'
      ? (cloud.message ??
        (inArtifact ? CLOUD_NO_ACCESS : 'Available when the game is played as a published Claude artifact.'))
      : cloud.state === 'connecting'
        ? 'Connecting…'
        : cloud.state === 'saving'
          ? 'Saving…'
          : cloud.state === 'error'
            ? (cloud.message ?? 'Unavailable.')
            : cloud.lastSyncedAt
              ? `Synced ${formatAgo(now - cloud.lastSyncedAt)}`
              : 'Ready'

  return (
    <Modal
      title="Save & load"
      wide
      onEscape={onClose}
      actions={
        <button type="button" className="button button--quiet-dark" onClick={onClose} data-autofocus>
          Close
        </button>
      }
    >
      <section className="save-section">
        <p>Your forge saves itself every 10 seconds, after each purchase and when you leave the page.</p>
        <dl className="save-status">
          <div>
            <dt>This browser</dt>
            <dd data-testid="local-status">{local}</dd>
          </div>
          <div>
            <dt>Your Claude account</dt>
            <dd data-testid="cloud-status" className={`cloud-status cloud-status--${cloud.state}`}>
              {cloudText}
            </dd>
          </div>
        </dl>
        <div className="save-row">
          <button type="button" className="button button--primary" onClick={saveNow} data-testid="save-now">
            Save now
          </button>
          <button type="button" className="button button--parchment" onClick={onOpenNotes} data-testid="open-notes-saves">
            What's new in {GAME_VERSION}
          </button>
          {notice?.where === 'status' && (
            <span className="save-notice" role="status">
              {notice.text}
            </span>
          )}
        </div>
      </section>

      <section className="save-section">
        <h3 className="save-section__title">Save code</h3>
        <p className="save-section__hint">
          To play on another device, send this code to yourself, then paste it there. You can also keep it to restore your
          forge later.
        </p>
        <textarea
          ref={codeRef}
          className="save-code"
          readOnly
          value={exported?.code ?? ''}
          aria-label="Your save code"
          data-testid="save-code"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="save-row">
          {canShare() && (
            <button type="button" className="button button--primary" onClick={() => void sendCode()} data-testid="send-code">
              Send to another device
            </button>
          )}
          <button type="button" className="button button--parchment" onClick={() => void copyCode()} data-testid="copy-code">
            Copy code
          </button>
          {(!inArtifact || downloads) && (
            <button type="button" className="button button--parchment" onClick={() => void downloadFile()} data-testid="download-save">
              Download save file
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
        <h3 className="save-section__title">Load a save</h3>
        <textarea
          ref={importRef}
          className="save-code save-code--input"
          value={importText}
          placeholder="Paste a save code, or the whole message it came in"
          aria-label="Save code to load"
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
              Paste
            </button>
          )}
          <button
            type="button"
            className="button button--parchment"
            onClick={() => checkImport(importText)}
            disabled={!importText.trim()}
            data-testid="check-import"
          >
            Load code
          </button>
          <button type="button" className="button button--parchment" onClick={() => fileRef.current?.click()}>
            Open save file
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
              Save from <strong>{new Date(preview.state.lastSavedAt).toLocaleString()}</strong>:{' '}
              {formatNumber(preview.state.ingots)} ingots, {formatNumber(preview.state.totalProduced)} produced,{' '}
              {getTotalOwned(preview.state.producers)} workers and machines, {preview.state.purchasedUpgrades.length} upgrades.
            </p>
            <p className="save-section__hint">Loading it replaces your current forge.</p>
            <div className="save-row">
              <button type="button" className="button button--danger" onClick={confirmImport} data-testid="confirm-import">
                Replace my forge
              </button>
              <button type="button" className="button button--quiet-dark" onClick={() => setPreview(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="save-section save-section--danger">
        <h3 className="save-section__title">Start over</h3>
        <div className="save-row">
          <button type="button" className="button button--quiet-dark" onClick={onRequestReset} data-testid="open-reset">
            Reset the forge…
          </button>
        </div>
      </section>
    </Modal>
  )
}
