// Capturas de la UI del visor (Neuro3D) + comprobación de texto técnico y objetivos táctiles.
// Uso: npm run build && npx vite preview --port 4181 &  node scripts/ui-shots.mjs [baseUrl]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://127.0.0.1:4181/neuro-localizer/'
const out = new URL('../screenshots-review/', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const D = { width: 1280, height: 800 }, M = { width: 390, height: 844 }
const FORBIDDEN = /\b(?:ctx|bs|sc|terr|vasc|cn|pns|sub|wm|cb)\.[a-z0-9_]|fallback|no disponible|\b(?:lesion|candidate|pathway|spared|ischemic|compressive)\b|MedBot|JSON|\bAPI\b|highlight|prueba|ejemplo ilustrativo|undefined|\bnull\b|NaN|registry|Cargando atlas|CREDITS|Capas|Tipo probable|No especificada|Respetada|\bVasos\b|venas|candidata/i
const shots = [
  { name: 'ui-desktop-acm', vp: D, q: '?case=demo/ictus-acm-izq.json' },
  { name: 'ui-desktop-acm-hint', vp: D, q: '?case=demo/ictus-acm-izq.json', hint: true },
  { name: 'ui-desktop-acm-estructuras', vp: D, q: '?case=demo/ictus-acm-izq.json', act: 'layers' },
  { name: 'ui-desktop-acm-seleccion', vp: D, q: '?case=demo/ictus-acm-izq.json', act: 'click' },
  { name: 'ui-desktop-medula-c5', vp: D, q: '?case=demo/medula-c5-der.json' },
  { name: 'ui-desktop-benedikt', vp: D, q: '?case=demo/tronco-benedikt-izq.json' },
  { name: 'ui-desktop-oclusion-m1', vp: D, q: '?case=demo/oclusion-m1-izq.json' },
  { name: 'ui-desktop-lacunar', vp: D, q: '?case=demo/lacunar-lls-izq.json' },
  { name: 'ui-desktop-acm-neuroeje', vp: D, q: '?case=demo/ictus-acm-izq.json', act: 'neuraxis' },
  { name: 'ui-desktop-acm-sagital', vp: D, q: '?case=demo/ictus-acm-izq.json', act: 'sagittal' },
  { name: 'ui-desktop-benedikt-aislar', vp: D, q: '?case=demo/tronco-benedikt-izq.json', act: 'isolate' },
  { name: 'ui-desktop-sin-tipo', vp: D, q: '?case=demo/cortical-frontoparietal-izq.json' },
  { name: 'ui-mobile-sin-tipo', vp: M, q: '?case=demo/cortical-frontoparietal-izq.json', mobile: true },
  { name: 'ui-desktop-benedikt-estructuras', vp: D, q: '?case=demo/tronco-benedikt-izq.json', act: 'layers' },
  { name: 'ui-desktop-acm-oscuro', vp: D, q: '?case=demo/ictus-acm-izq.json&theme=dark' },
  { name: 'ui-desktop-acm-debug', vp: D, q: '?case=demo/ictus-acm-izq.json&debug=1', debug: true },
  { name: 'ui-mobile-acm', vp: M, q: '?case=demo/ictus-acm-izq.json', mobile: true },
  { name: 'ui-mobile-acm-tap', vp: M, q: '?case=demo/ictus-acm-izq.json', mobile: true, act: 'tap' },
  { name: 'ui-mobile-acm-estructuras', vp: M, q: '?case=demo/ictus-acm-izq.json', mobile: true, act: 'layers' },
  { name: 'ui-mobile-acm-vistas', vp: M, q: '?case=demo/ictus-acm-izq.json', mobile: true, act: 'views' },
  { name: 'ui-mobile-medula-c5', vp: M, q: '?case=demo/medula-c5-der.json', mobile: true },
  { name: 'ui-mobile-benedikt', vp: M, q: '?case=demo/tronco-benedikt-izq.json', mobile: true },
  { name: 'ui-mobile-oclusion-m1-oscuro', vp: M, q: '?case=demo/oclusion-m1-izq.json&theme=dark', mobile: true },
  { name: 'ui-mobile-acm-debug', vp: M, q: '?case=demo/ictus-acm-izq.json&debug=1', mobile: true, debug: true },
]
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null
const report = []
for (const s of shots) {
  if (only && !only.test(s.name)) continue
  const ctx = await browser.newContext({ viewport: s.vp, deviceScaleFactor: s.mobile ? 2 : 1, isMobile: !!s.mobile, hasTouch: !!s.mobile })
  if (!s.hint) await ctx.addInitScript(() => localStorage.setItem('nl.viewer.hint.v1', '1'))
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + s.q, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => !document.body.innerText.includes('Preparando el atlas'), null, { timeout: 90000 })
  await page.waitForLoadState('networkidle'); await page.waitForTimeout(2500)
  const box = await page.locator('.n3d canvas').boundingBox()
  const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.42
  if (s.act === 'layers') await page.getByRole('button', { name: 'Estructuras' }).first().click()
  if (s.act === 'views') await page.getByRole('button', { name: 'Vistas' }).click()
  if (s.act === 'isolate') await page.getByRole('button', { name: 'Aislar' }).click()
  if (s.act === 'neuraxis') await page.getByRole('button', { name: 'Neuroeje' }).click()
  if (s.act === 'sagittal') await page.getByRole('button', { name: 'Sagital medio' }).click()
  if (s.act === 'click') { await page.mouse.click(cx, cy); await page.mouse.move(cx + 120, cy + 60) }
  if (s.act === 'tap') await page.touchscreen.tap(cx, cy)
  if (s.act) await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}${s.name}.png` })
  const info = await page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' }
    const small = [...document.querySelectorAll('button, select, input, summary')].filter(vis).map(el => { const r = el.getBoundingClientRect(); return { t: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) } }).filter(x => x.h < 44 || x.w < 44)
    return { text: document.body.innerText.replace(/\s+/g, ' '), small }
  })
  const bad = info.text.match(new RegExp(FORBIDDEN, 'gi'))
  report.push({ shot: s.name, forbidden: s.debug ? '(debug: se permite)' : (bad ?? []), smallTargets: s.mobile ? info.small : undefined, errors, text: info.text.slice(0, 400) })
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
