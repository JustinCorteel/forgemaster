// One active tab at a time. The tab holding the Web Lock runs and saves the game;
// any other tab of the same browser waits read-only and can take over with "Play here".
// BroadcastChannel carries the take-over request. Without Web Locks (old browsers),
// every tab simply runs, as in 0.1.

export interface TabLockCallbacks {
  onActive(): void
  /** `taken-over`: another tab asked to play; `other-tab`: one was already playing. */
  onInactive(reason: 'other-tab' | 'taken-over'): void
}

export interface TabLock {
  supported: boolean
  takeOver(): void
  dispose(): void
}

const TAKE_OVER = 'take-over'

export function createTabLock(name: string, callbacks: TabLockCallbacks): TabLock {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(name) : null
  let release: (() => void) | null = null
  let disposed = false
  let waiting = false
  let retried = false

  const acquire = (wait: boolean) => {
    if (!locks) {
      callbacks.onActive()
      return
    }
    if (wait) waiting = true
    void locks
      .request(name, wait ? {} : { ifAvailable: true }, (lock) => {
        waiting = false
        if (disposed) return undefined
        if (!lock) {
          // A just-reloaded page (or React's dev double mount) may still be letting go: retry once.
          if (!retried) {
            retried = true
            setTimeout(() => !disposed && acquire(false), 250)
          } else {
            callbacks.onInactive('other-tab')
          }
          return undefined
        }
        callbacks.onActive()
        // Hold the lock until released (take-over, tab closed, dispose).
        return new Promise<void>((resolve) => {
          release = resolve
        })
      })
      .catch(() => {
        // Locks refused (unusual sandboxing): behave like 0.1 and run.
        if (!disposed) callbacks.onActive()
      })
  }

  if (channel) {
    channel.onmessage = (e: MessageEvent) => {
      if (e.data !== TAKE_OVER || !release || disposed) return
      // Save and stop first (done by the callback), then hand the lock over.
      callbacks.onInactive('taken-over')
      const r = release
      release = null
      r()
    }
  }

  acquire(false)

  return {
    supported: Boolean(locks),
    takeOver() {
      if (disposed || release || waiting) return
      channel?.postMessage(TAKE_OVER)
      acquire(true)
    },
    dispose() {
      disposed = true
      release?.()
      release = null
      channel?.close()
    },
  }
}
