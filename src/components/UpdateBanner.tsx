import { useSyncExternalStore } from 'react'
import { applyUpdate, isUpdateReady, subscribeUpdate } from '../pwa'

/** Installable app (v0.7.1): a new version is ready. One tap switches to it. */
export function UpdateBanner() {
  const ready = useSyncExternalStore(subscribeUpdate, isUpdateReady, () => false)
  if (!ready) return null
  return (
    <div className="update-banner" role="status" data-testid="update-banner">
      <span>A new version of the forge is ready.</span>
      <button type="button" className="button button--buy" onClick={applyUpdate} data-testid="apply-update">
        Update
      </button>
    </div>
  )
}
