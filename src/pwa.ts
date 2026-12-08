import { IS_APP } from './config'

// The installable app (v0.7.1): registers the service worker and tracks whether a new version is
// waiting. The worker downloads it in the background; the game shows a banner and switches only
// when the player taps it (the game saves as the page reloads, so nothing is lost).

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()

function setWaiting(worker: ServiceWorker | null): void {
  waiting = worker
  for (const listener of listeners) listener()
}

export function subscribeUpdate(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** A new version has been downloaded and is ready. */
export function isUpdateReady(): boolean {
  return waiting !== null
}

/** Switch to the waiting version: the page reloads once it has taken over. */
export function applyUpdate(): void {
  waiting?.postMessage('skip-waiting')
}

export function registerApp(): void {
  if (!IS_APP || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('sw.js')
      .then((registration) => {
        const watch = (worker: ServiceWorker) =>
          worker.addEventListener('statechange', () => {
            // Installed while an older version runs the page: an update, not the first install.
            if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker)
          })
        if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting)
        if (registration.installing) watch(registration.installing)
        registration.addEventListener('updatefound', () => {
          if (registration.installing) watch(registration.installing)
        })
        // Long sessions: look for a new version every half hour, and when the game comes back to front.
        window.setInterval(() => void registration.update().catch(() => undefined), 30 * 60 * 1000)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void registration.update().catch(() => undefined)
        })
      })
      .catch(() => undefined)
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return
      reloading = true
      window.location.reload()
    })
  })
}
