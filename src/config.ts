// Which build this is (v0.7.1): the artifact shown inside Claude, or one of the two installable
// phone apps published on GitHub Pages: "stable" (shared with others) and "test" (every change).
// Set at build time by VITE_CHANNEL; tests and scripts see the artifact build.

export type Channel = 'artifact' | 'stable' | 'test'

const env = (import.meta as { env?: Record<string, string | undefined> }).env

export const CHANNEL: Channel = env?.VITE_CHANNEL === 'stable' || env?.VITE_CHANNEL === 'test' ? env.VITE_CHANNEL : 'artifact'

/** An installable app (with a service worker), not the artifact. */
export const IS_APP = CHANNEL !== 'artifact'

/** The test app keeps its own save and settings, so testing never touches the stable game's progress. */
export const STORAGE_PREFIX = CHANNEL === 'test' ? 'forgemaster-test' : 'forgemaster'
