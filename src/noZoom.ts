/**
 * v0.9.2: no zooming on phones. The viewport and `touch-action` (global.css) cover most browsers;
 * Safari on iPhone ignores both for a pinch, so a pinch is stopped here: its gesture events, and a
 * move with two fingers. Taps and one-finger scrolling are left alone.
 */
export function preventZoom(target: Document = document): () => void {
  // Only when the browser still lets us: cancelling a scroll already under way just logs a warning.
  const stop = (e: Event) => {
    if (e.cancelable) e.preventDefault()
  }
  const twoFingers = (e: TouchEvent) => {
    if (e.touches.length > 1 && e.cancelable) e.preventDefault()
  }
  const options = { passive: false } as const
  target.addEventListener('gesturestart', stop, options)
  target.addEventListener('gesturechange', stop, options)
  target.addEventListener('touchmove', twoFingers, options)
  return () => {
    target.removeEventListener('gesturestart', stop)
    target.removeEventListener('gesturechange', stop)
    target.removeEventListener('touchmove', twoFingers)
  }
}
