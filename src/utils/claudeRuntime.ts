// Optional platform features available when the game runs as a published Claude artifact.
// Outside of it (npm run dev, a plain web host) window.claude is absent and every helper
// here returns null, so the game falls back to LocalStorage and normal browser downloads.

import type { RemoteSaveStore } from '../systems/cloudSave'
import { GAME_VERSION } from '../systems/saveSystem'

interface ClaudeRuntime {
  use(name: string): Promise<unknown>
}

interface DocSnapshot {
  exists: boolean
  data(): Record<string, unknown> | undefined
}

interface DocRef {
  get(): Promise<DocSnapshot>
  set(data: Record<string, unknown>): Promise<void>
}

interface Db {
  doc(path: string): DocRef
}

interface UserNs {
  id(): Promise<string | null>
}

export interface DownloadsNs {
  save(request: { filename: string; data: string | Blob }): Promise<{ status: string }>
}

export function getClaudeRuntime(): ClaudeRuntime | null {
  if (typeof window === 'undefined') return null
  const c = (window as unknown as { claude?: ClaudeRuntime }).claude
  return c && typeof c.use === 'function' ? c : null
}

/** The player's private cloud save: one document in their own `data/users/<id>/` subtree. */
export async function connectCloudStore(): Promise<RemoteSaveStore | null> {
  const runtime = getClaudeRuntime()
  if (!runtime) return null
  try {
    const [db, user] = (await Promise.all([runtime.use('db'), runtime.use('user')])) as [Db | null, UserNs | null]
    if (!db || !user) return null
    const id = await user.id()
    if (!id) return null
    const doc = db.doc(`data/users/${id}/forgemaster`)
    return {
      async load() {
        const snap = await doc.get()
        const body = snap.exists ? snap.data() : undefined
        return typeof body?.save === 'string' ? body.save : null
      },
      save: (json) => doc.set({ save: json, gameVersion: GAME_VERSION }),
    }
  } catch {
    return null
  }
}

let downloadsPromise: Promise<DownloadsNs | null> | null = null

/** The artifact's download capability, or null outside an artifact / when unavailable. */
export function getDownloads(): Promise<DownloadsNs | null> {
  const runtime = getClaudeRuntime()
  if (!runtime) return Promise.resolve(null)
  downloadsPromise ??= runtime.use('downloads').then(
    (ns) => (ns as DownloadsNs | null) ?? null,
    () => null,
  )
  return downloadsPromise
}
