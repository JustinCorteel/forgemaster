import { PATCH_NOTES, type PatchNote } from '../data/patchNotes'
import { STORAGE_PREFIX } from '../config'
import type { StorageLike } from './saveSystem'

/** The newest patch note this browser has shown (v0.7.8); kept apart from the save and the settings. */
export const NOTES_KEY = `${STORAGE_PREFIX}.notes`

/** Compares "0.7.10" and "0.7.9" as versions, not as text: negative, zero or positive. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

/**
 * The notes to show when the game opens: every note newer than the last one read; none for a
 * brand-new forge (nothing to catch up on). A forge that never read any note (it played before
 * notes existed) gets the releases since the version it last played, that one included, since no
 * window ever showed it; the latest one alone if the save does not say its version.
 */
export function notesToShow(
  lastSeen: string | null,
  hasProgress: boolean,
  playedVersion: string | null = null,
  notes: readonly PatchNote[] = PATCH_NOTES,
): PatchNote[] {
  if (lastSeen !== null) return notes.filter((n) => compareVersions(n.version, lastSeen) > 0)
  if (!hasProgress) return []
  if (playedVersion) {
    const since = notes.filter((n) => compareVersions(n.version, playedVersion) >= 0)
    if (since.length) return since
  }
  return notes.slice(0, 1)
}

export function readNotesSeen(storage: StorageLike | null): string | null {
  try {
    return storage?.getItem(NOTES_KEY) ?? null
  } catch {
    return null
  }
}

export function markNotesSeen(storage: StorageLike | null, notes: readonly PatchNote[] = PATCH_NOTES): void {
  if (!notes.length) return
  try {
    storage?.setItem(NOTES_KEY, notes[0].version)
  } catch {
    /* ignore: they would show again next time */
  }
}
