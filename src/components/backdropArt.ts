// Static part of the forge backdrop (wall, hearth stone, floor, rack beam), as an SVG image.
// Used as a CSS background so the browser rasterises it once per size instead of on every
// frame: drawn inline, this large SVG was repainted on each strike and halved the frame rate.
// viewBox 0 0 1000 600; `background-size: cover; background-position: center bottom` matches
// the "xMidYMax slice" mapping used by sceneToPixels() for the animated layers.

import { HEARTH } from './forgeScene'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600">
<defs>
<pattern id="b" width="84" height="42" patternUnits="userSpaceOnUse">
<rect width="84" height="42" fill="#1d130e"/>
<rect x="1.5" y="1.5" width="39" height="18" rx="2" fill="#2c1d15"/>
<rect x="43.5" y="1.5" width="39" height="18" rx="2" fill="#281a13"/>
<rect x="-19.5" y="22.5" width="39" height="18" rx="2" fill="#2a1b14"/>
<rect x="22.5" y="22.5" width="39" height="18" rx="2" fill="#2e1f16"/>
<rect x="64.5" y="22.5" width="39" height="18" rx="2" fill="#2a1b14"/>
</pattern>
<radialGradient id="w" cx="${HEARTH.x / 1000}" cy="0.66" r="0.55">
<stop offset="0" stop-color="#ff9646" stop-opacity=".34"/>
<stop offset="0.45" stop-color="#e66428" stop-opacity=".1"/>
<stop offset="1" stop-color="#e66428" stop-opacity="0"/>
</radialGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#1d140f"/>
<stop offset="1" stop-color="#1d140f" stop-opacity="0"/>
</linearGradient>
<radialGradient id="s" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#ff8c3c" stop-opacity=".22"/>
<stop offset="1" stop-color="#ff8c3c" stop-opacity="0"/>
</radialGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#4a3c32"/>
<stop offset="1" stop-color="#2c231d"/>
</linearGradient>
</defs>
<rect width="1000" height="470" fill="url(#b)"/>
<rect width="1000" height="600" fill="url(#w)"/>
<rect y="470" width="1000" height="130" fill="url(#f)"/>
<path d="M0 470.5 H1000" stroke="#0e0906" stroke-width="3"/>
<ellipse cx="${HEARTH.x}" cy="482" rx="190" ry="18" fill="url(#s)"/>
<path d="M98 470 V262 A162 140 0 0 1 422 262 V470 Z" fill="url(#t)" stroke="#120b07" stroke-width="3"/>
<path d="M98 330 H140 M380 330 H422 M98 400 H146 M374 400 H422 M128 205 L156 232 M392 205 L364 232 M260 122 V160" stroke="#1c1410" stroke-width="3"/>
<path d="M146 470 V280 A114 100 0 0 1 374 280 V470 Z" fill="#0b0705"/>
<rect x="706" y="168" width="260" height="13" rx="2" fill="#2e1d12" stroke="#120b07" stroke-width="2"/>
</svg>`

export const BACKDROP_IMAGE = `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\n/g, ''))}")`
