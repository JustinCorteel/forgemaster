import { describe, expect, it } from 'vitest'
import { PATCH_NOTES } from '../src/data/patchNotes'
import { GAME_VERSION, SAVE_KEY, createInitialState, createMemoryStorage, loadGame, serializeState } from '../src/systems/saveSystem'
import { compareVersions, markNotesSeen, NOTES_KEY, notesToShow, readNotesSeen } from '../src/systems/patchNotes'

const notes = [
  { version: '0.7.10', date: '2026-12-20', title: 'C', changes: ['c'] },
  { version: '0.7.9', date: '2026-12-15', title: 'B', changes: ['b'] },
  { version: '0.7.7', date: '2026-12-08', title: 'A', changes: ['a'] },
]

describe('patch notes (v0.7.8)', () => {
  it('compares versions as numbers', () => {
    expect(compareVersions('0.7.10', '0.7.9')).toBeGreaterThan(0)
    expect(compareVersions('0.7.7', '0.7.7')).toBe(0)
    expect(compareVersions('0.8', '0.7.12')).toBeGreaterThan(0)
    expect(compareVersions('0.7.2', '0.7.10')).toBeLessThan(0)
  })

  it('a brand-new forge has nothing to catch up on', () => {
    expect(notesToShow(null, false, null, notes)).toEqual([])
  })

  it('a forge from before the notes sees the releases since the version it played, that one included (v0.7.9)', () => {
    expect(notesToShow(null, true, '0.7.9', notes).map((n) => n.version)).toEqual(['0.7.10', '0.7.9'])
    expect(notesToShow(null, true, '0.7.8', notes).map((n) => n.version)).toEqual(['0.7.10', '0.7.9'])
    // A save that does not say its version, or is newer than every note: the latest one.
    expect(notesToShow(null, true, null, notes).map((n) => n.version)).toEqual(['0.7.10'])
    expect(notesToShow(null, true, '0.8.0', notes).map((n) => n.version)).toEqual(['0.7.10'])
  })

  it('after an update, every release not read yet, newest first', () => {
    expect(notesToShow('0.7.7', true, '0.7.7', notes).map((n) => n.version)).toEqual(['0.7.10', '0.7.9'])
    expect(notesToShow('0.7.10', true, '0.7.10', notes)).toEqual([])
  })

  it('remembers the newest note read', () => {
    const storage = createMemoryStorage()
    expect(readNotesSeen(storage)).toBeNull()
    markNotesSeen(storage, notes)
    expect(storage.getItem(NOTES_KEY)).toBe('0.7.10')
    expect(readNotesSeen(storage)).toBe('0.7.10')
  })

  it('the shipped notes are newest first, dated, and never ahead of the game', () => {
    for (let i = 1; i < PATCH_NOTES.length; i++) {
      expect(compareVersions(PATCH_NOTES[i - 1].version, PATCH_NOTES[i].version)).toBeGreaterThan(0)
    }
    for (const n of PATCH_NOTES) {
      expect(n.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(n.changes.length).toBeGreaterThan(0)
      expect(compareVersions(n.version, GAME_VERSION)).toBeLessThanOrEqual(0)
    }
  })

  it('a save tells which version wrote it', () => {
    const storage = createMemoryStorage()
    const json = serializeState(createInitialState(0), 0)!
    storage.setItem(SAVE_KEY, json.replace(`"gameVersion":"${GAME_VERSION}"`, '"gameVersion":"0.7.7"'))
    expect(loadGame(storage).gameVersion).toBe('0.7.7')
  })
})
