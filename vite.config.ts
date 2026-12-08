import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { forgemasterApp, type AppChannel } from './build/pwa-plugin.ts'

// `npm run build`         -> regular multi-file build in dist/
// `npm run build:single`  -> one self-contained index.html in dist-single/ (the Claude artifact)
// `npm run build:pages`   -> the installable phone app for GitHub Pages (v0.7.1). Set:
//                            VITE_CHANNEL=stable|test and PAGES_BASE=/forgemaster/ (or /forgemaster/test/)
export default defineConfig(({ mode }) => {
  if (mode === 'single') {
    return { plugins: [react(), viteSingleFile()], build: { outDir: 'dist-single' } }
  }
  if (mode === 'pages') {
    const channel: AppChannel = process.env.VITE_CHANNEL === 'test' ? 'test' : 'stable'
    return {
      base: process.env.PAGES_BASE ?? '/forgemaster/',
      plugins: [react(), forgemasterApp(channel)],
      build: { outDir: 'dist-pages' },
    }
  }
  return { plugins: [react()] }
})
