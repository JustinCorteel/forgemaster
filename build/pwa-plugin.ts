import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

// Turns the regular build into an installable phone app (v0.7.1), for GitHub Pages only:
// - a web app manifest (name, icon, full screen, portrait),
// - the app icons (pwa/icons, or pwa/icons-test for the test channel),
// - a service worker that keeps every file of this version, so the game opens instantly and
//   offline. A new version is downloaded in the background; the game then offers to switch.
// The artifact build (`--mode single`) does not use any of this.

export type AppChannel = 'stable' | 'test'

const THEME = '#1a110b'

export function forgemasterApp(channel: AppChannel): Plugin {
  const test = channel === 'test'
  const name = test ? 'Forgemaster (test)' : 'Forgemaster'
  const iconDir = join(import.meta.dirname, '..', 'pwa', test ? 'icons-test' : 'icons')

  return {
    name: 'forgemaster-app',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace('<title>FORGEMASTER</title>', `<title>${test ? 'FORGEMASTER (test)' : 'FORGEMASTER'}</title>`)
        .replace(
          '</head>',
          [
            '    <link rel="manifest" href="manifest.webmanifest" />',
            '    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png" />',
            '    <meta name="mobile-web-app-capable" content="yes" />',
            '    <meta name="apple-mobile-web-app-capable" content="yes" />',
            `    <meta name="apple-mobile-web-app-title" content="${name}" />`,
            '  </head>',
          ].join('\n'),
        )
        .replace(/<meta name="theme-color" content="[^"]*" \/>/, `<meta name="theme-color" content="${THEME}" />`)
    },
    generateBundle(_options, bundle) {
      // Icons
      const icons = readdirSync(iconDir).filter((f) => f.endsWith('.png'))
      for (const file of icons) {
        this.emitFile({ type: 'asset', fileName: `icons/${file}`, source: readFileSync(join(iconDir, file)) })
      }

      // Manifest: paths are relative, so the same build works at /forgemaster/ and /forgemaster/test/.
      const manifest = {
        id: './',
        name,
        short_name: name,
        description: 'A medieval forge idle game: strike the anvil, hire smiths, fill the armory.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: THEME,
        theme_color: THEME,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      }
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest, null, 2) })

      // Service worker: every file of this build, under a version computed from their contents.
      const files = [...Object.keys(bundle), ...icons.map((f) => `icons/${f}`), 'manifest.webmanifest']
      const hash = createHash('sha256')
      for (const [fileName, item] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
        hash.update(fileName)
        hash.update(item.type === 'chunk' ? item.code : typeof item.source === 'string' ? item.source : Buffer.from(item.source))
      }
      const version = hash.digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(channel, version, files) })
    },
  }
}

function serviceWorker(channel: AppChannel, version: string, files: string[]): string {
  return `// Forgemaster service worker (${channel}), generated at build time. Version ${version}.
const CHANNEL = ${JSON.stringify(channel)}
const CACHE = 'forgemaster-' + CHANNEL + '-${version}'
const FILES = ${JSON.stringify(files)}

const scopeUrl = (path) => new URL(path, self.registration.scope).href

// Keep every file of this version. The page decides when to switch to a new one.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map(scopeUrl))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys.filter((k) => k.startsWith('forgemaster-' + CHANNEL + '-') && k !== CACHE).map((k) => caches.delete(k)),
      )
      await self.clients.claim()
    })(),
  )
})

// The game asks to switch once the player taps "Update".
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const scope = new URL(self.registration.scope)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  // The stable app never answers for the test app living under it.
  if (CHANNEL === 'stable' && url.pathname.startsWith(scope.pathname + 'test/')) return
  if (request.mode === 'navigate') {
    // Opening the game: this version's page, instantly and offline.
    event.respondWith(caches.match(scopeUrl('index.html'), { cacheName: CACHE }).then((hit) => hit || fetch(request)))
    return
  }
  event.respondWith(caches.match(request, { cacheName: CACHE }).then((hit) => hit || fetch(request)))
})
`
}
