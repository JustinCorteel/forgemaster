// Shared geometry of the forge backdrop (components/ForgeBackdrop.tsx), so the ember
// canvas can emit from the hearth drawn in the SVG.

/** The backdrop SVG uses viewBox 0 0 1000 600 with preserveAspectRatio "xMidYMax slice". */
export const SCENE = { width: 1000, height: 600 }

/** Hearth fire: centre of the coal bed and half the width embers can rise from. */
export const HEARTH = { x: 260, y: 340, halfWidth: 85, smokeY: 175 }

/** v0.10.1: the fire burns on a raised hearth (a stone table at hip height), not on the floor. */
export const HEARTH_TABLE = { y: 362 }

/** Converts backdrop coordinates to pixels in a box of the given size. */
export function sceneToPixels(w: number, h: number) {
  const scale = Math.max(w / SCENE.width, h / SCENE.height)
  const offsetX = (w - SCENE.width * scale) / 2
  const offsetY = h - SCENE.height * scale
  return (x: number, y: number) => ({ x: offsetX + x * scale, y: offsetY + y * scale, scale })
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
