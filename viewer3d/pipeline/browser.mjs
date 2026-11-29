// Lanza Chrome/Chromium para perf.mjs y screenshots.mjs (WebGL por software con SwiftShader). Sin rutas fijas del box:
// CHROME=/ruta/al/ejecutable lo fuerza; si no, busca instalaciones habituales y, si no hay, usa channel 'chrome' de Playwright.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const CANDIDATES = [
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
]
export async function launch() {
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  const exe = process.env.CHROME ?? CANDIDATES.find(p => fs.existsSync(p))
  return chromium.launch(exe ? { executablePath: exe, args } : { channel: 'chrome', args })
}
// window.__n3d / __n3dLoaded solo existen con ?debug=1 (o en DEV): añade debug=1 a la URL
export const withDebug = (base, q) => base + (q ? q + '&debug=1' : '?debug=1')
export const DEFAULT_BASE = 'http://127.0.0.1:4173/'   // `npm run build && npm run preview` (base /, como en https://neurospot.es/)
