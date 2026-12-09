import { STORAGE_PREFIX } from '../config'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import type { PatchNote } from '../data/patchNotes'
import { GameEngine, type GameSnapshot } from '../systems/engine'
import { markNotesSeen, notesToShow, readNotesSeen } from '../systems/patchNotes'
import { SETTINGS_KEY, getBrowserStorage, type StorageLike } from '../systems/saveSystem'
import { connectCloudStore } from '../utils/claudeRuntime'
import { createTabLock, type TabLock } from '../utils/tabLock'

let engine: GameEngine | null = null
let storageRef: StorageLike | null = null

/** One engine per page, created lazily (and only once, even under React StrictMode). */
function getEngine(): GameEngine {
  if (!engine) {
    const { storage, persistent } = getBrowserStorage()
    storageRef = storage
    engine = new GameEngine({ storage, persistent })
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__forgemaster = engine
    }
  }
  return engine
}

export interface UseGame {
  snapshot: GameSnapshot
  engine: GameEngine
  /** Make this tab the one that plays (the other tab saves and steps aside). */
  takeOver: () => void
}

export function useGame(): UseGame {
  const e = getEngine()
  const snapshot = useSyncExternalStore(e.subscribe, e.getSnapshot)
  const lockRef = useRef<TabLock | null>(null)
  useEffect(() => {
    // Only the tab holding the lock simulates and saves (no two tabs overwriting each other).
    const lock = createTabLock(`${STORAGE_PREFIX}-game`, {
      onActive: () => e.resume(),
      onInactive: () => e.suspend(),
    })
    lockRef.current = lock
    return () => {
      lock.dispose()
      e.stop()
    }
  }, [e])
  const takeOver = useCallback(() => lockRef.current?.takeOver(), [])
  useEffect(() => {
    // Published as an artifact: keep a copy of the save in the player's Claude account.
    let cancelled = false
    void connectCloudStore().then((store) => {
      if (store && !cancelled) void e.attachRemote(store)
    })
    return () => {
      cancelled = true
    }
  }, [e])
  return { snapshot, engine: e, takeOver }
}

interface Settings {
  sound: boolean
  music: boolean
  haptics: boolean
}

function readSettings(): Settings {
  try {
    const raw = storageRef?.getItem(SETTINGS_KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    return { sound: parsed.sound !== false, music: parsed.music !== false, haptics: parsed.haptics !== false }
  } catch {
    return { sound: true, music: true, haptics: true }
  }
}

function writeSetting(patch: Partial<Settings>): void {
  try {
    // Keep the other choices stored beside these (v0.10.2: whether purchases ask first).
    const raw = storageRef?.getItem(SETTINGS_KEY)
    const others: unknown = raw ? JSON.parse(raw) : {}
    const kept = others && typeof others === 'object' ? others : {}
    storageRef?.setItem(SETTINGS_KEY, JSON.stringify({ ...kept, ...readSettings(), ...patch }))
  } catch {
    /* ignore */
  }
}

export function useSoundSetting(): [boolean, () => void] {
  getEngine()
  const [enabled, setEnabled] = useState(() => readSettings().sound)
  useEffect(() => {
    sound.setEnabled(enabled)
    writeSetting({ sound: enabled })
  }, [enabled])
  const toggle = useCallback(() => setEnabled((v) => !v), [])
  return [enabled, toggle]
}

export function useMusicSetting(): [boolean, () => void] {
  getEngine()
  const [enabled, setEnabled] = useState(() => readSettings().music)
  useEffect(() => {
    sound.setMusicEnabled(enabled)
    writeSetting({ music: enabled })
  }, [enabled])
  const toggle = useCallback(() => setEnabled((v) => !v), [])
  return [enabled, toggle]
}

/**
 * Vibration on or off. `supported` is false where the phone can't vibrate (iPhone, desktop);
 * `blocked` is true where it could, but the browser won't let this page (shown inside Claude).
 */
export function useHapticsSetting(): { supported: boolean; blocked: boolean; enabled: boolean; toggle: () => void } {
  const blocked = useSyncExternalStore(haptics.subscribe, () => haptics.blocked)
  getEngine()
  const [enabled, setEnabled] = useState(() => readSettings().haptics)
  const previous = useRef(enabled)
  useEffect(() => {
    haptics.enabled = enabled
    writeSetting({ haptics: enabled })
    // A short buzz when switching it on, so you feel what you turned on.
    if (enabled && !previous.current) haptics.play('buy')
    previous.current = enabled
  }, [enabled])
  const toggle = useCallback(() => setEnabled((v) => !v), [])
  return { supported: haptics.supported, blocked, enabled, toggle }
}

/**
 * What's new (v0.7.8): the patch notes this player has not read yet, shown once after an update,
 * and how to mark them read. A brand-new forge starts with everything read.
 */
export function usePatchNotes(hasProgress: boolean): { unread: PatchNote[]; markRead: () => void } {
  const e = getEngine()
  const [unread, setUnread] = useState<PatchNote[]>(() => {
    const last = readNotesSeen(storageRef)
    if (last === null && !hasProgress) markNotesSeen(storageRef)
    return notesToShow(last, hasProgress, e.loadResult.gameVersion ?? null)
  })
  const markRead = useCallback(() => {
    markNotesSeen(storageRef)
    setUnread([])
  }, [])
  return { unread, markRead }
}
