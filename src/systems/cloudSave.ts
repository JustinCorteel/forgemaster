import { L } from '../i18n'

// Copy of the save kept outside the browser (the player's Claude account when the
// game runs as a published artifact). Framework-agnostic: the engine owns one
// CloudSync once a RemoteSaveStore is available.

/** Where the cloud copy lives. Implemented with the artifact `db` capability in hooks/cloudStore.ts. */
export interface RemoteSaveStore {
  /** The stored save JSON, or null when there is none yet. */
  load(): Promise<string | null>
  save(json: string): Promise<void>
}

export type CloudState = 'off' | 'connecting' | 'ready' | 'saving' | 'error'

export interface CloudStatus {
  state: CloudState
  /** `lastSavedAt` of the newest save confirmed in the cloud. */
  lastSyncedAt: number | null
  message?: string
}

export const CLOUD_OFF: CloudStatus = { state: 'off', lastSyncedAt: null }

/** Shown to viewers who may open the page but not write to it (e.g. friends on a public link). */
export function cloudNoAccess(): string {
  return L(
    'Not available with your access to this page. Your progress is saved in this browser; keep a save code to be safe.',
    'Indisponible avec votre accès à cette page. Votre progression est enregistrée dans ce navigateur ; gardez un code de sauvegarde par sécurité.',
  )
}

/** At most one cloud write per this interval, except forced writes (manual save, leaving the page). */
export const CLOUD_MIN_INTERVAL_MS = 30_000
export const CLOUD_TIMEOUT_MS = 10_000

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

function errorCode(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : undefined
}

function describeError(e: unknown): string {
  const code = errorCode(e)
  if (code === 'quota_exceeded') return L('Cloud storage is full.', 'Le stockage en ligne est plein.')
  if (code === 'revoked') return L('Cloud save is no longer available on this page.', 'La sauvegarde en ligne n’est plus disponible sur cette page.')
  return L(
    'Could not reach your cloud save. Your progress is still saved in this browser.',
    'Impossible de joindre votre sauvegarde en ligne. Votre progression reste enregistrée dans ce navigateur.',
  )
}

/**
 * Throttled writer: one write at a time, the newest state always wins, and a
 * write is retried once if the platform reports a transient failure.
 */
export class CloudSync {
  private readonly store: RemoteSaveStore
  private readonly now: () => number
  private readonly onStatus: (status: CloudStatus) => void
  private status: CloudStatus
  private pending: { json: string; stamp: number } | null = null
  private forceNext = false
  private inFlight = false
  private lastWriteAt = 0
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Set when the platform refuses this viewer's writes: no further attempts this visit. */
  private disabled = false

  constructor(
    store: RemoteSaveStore,
    now: () => number,
    initial: CloudStatus,
    onStatus: (status: CloudStatus) => void,
  ) {
    this.store = store
    this.now = now
    this.status = initial
    this.onStatus = onStatus
  }

  /** Queue the latest save. `force` skips the throttle (manual save, page hide). */
  request(json: string, stamp: number, force = false): void {
    if (this.disabled) return
    this.pending = { json, stamp }
    if (force) this.forceNext = true
    if (this.inFlight) return
    const wait = this.forceNext ? 0 : Math.max(0, this.lastWriteAt + CLOUD_MIN_INTERVAL_MS - this.now())
    if (wait === 0) {
      void this.flush()
    } else if (this.timer === null) {
      this.timer = setTimeout(() => {
        this.timer = null
        void this.flush()
      }, wait)
    }
  }

  private async flush(): Promise<void> {
    if (this.inFlight || !this.pending) return
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    const { json, stamp } = this.pending
    this.pending = null
    this.forceNext = false
    this.inFlight = true
    this.setStatus({ ...this.status, state: 'saving' })
    try {
      await this.writeWithRetry(json)
      this.lastWriteAt = this.now()
      this.setStatus({ state: 'ready', lastSyncedAt: stamp })
    } catch (e) {
      this.lastWriteAt = this.now()
      if (errorCode(e) === 'invalid_argument') {
        // This viewer may play but not write here (view-only access): a normal situation, not an error.
        this.disabled = true
        this.pending = null
        this.setStatus({ state: 'off', lastSyncedAt: null, message: cloudNoAccess() })
      } else {
        this.setStatus({ state: 'error', lastSyncedAt: this.status.lastSyncedAt, message: describeError(e) })
      }
    } finally {
      this.inFlight = false
    }
    if (this.pending) {
      const next: { json: string; stamp: number } = this.pending
      this.request(next.json, next.stamp)
    }
  }

  private async writeWithRetry(json: string): Promise<void> {
    try {
      await withTimeout(this.store.save(json), CLOUD_TIMEOUT_MS, 'timeout')
    } catch (e) {
      const code = errorCode(e)
      if (code && code !== 'unavailable') throw e
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 800))
      await withTimeout(this.store.save(json), CLOUD_TIMEOUT_MS, 'timeout')
    }
  }

  private setStatus(status: CloudStatus): void {
    this.status = status
    this.onStatus(status)
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }
}
