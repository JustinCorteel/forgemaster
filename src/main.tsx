import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/grenze/latin-600.css'
import '@fontsource/grenze/latin-800.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './styles/theme.css'
import './styles/global.css'
import './styles/components.css'
// Layout last: its responsive rules must win over component defaults.
import './styles/layout.css'
// Phone held upright: forge pinned, sections under it, bottom bar.
import './styles/phone.css'
import App from './App'
import { registerApp } from './pwa'
import { preventZoom } from './noZoom'

// Phones: no pinch or double-tap zoom (v0.9.2).
preventZoom()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The installable phone app only (not the artifact): offline play and updates.
registerApp()
