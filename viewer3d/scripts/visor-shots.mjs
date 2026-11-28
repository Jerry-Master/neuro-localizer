// Capturas de la vista normal y de #/visor (iPhone 390x844 @3x, táctil) + comprobaciones de la ampliación.
// Uso: (cd ../ui && npm run build && npx vite preview --port 4182 &)  node scripts/visor-shots.mjs [baseUrl]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://localhost:4182/neuro-localizer/'
const out = new URL('../screenshots-review/', import.meta.url).pathname
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const cases = [['wallenberg', 'wallenberg_right'], ['bs-t8', 'brown_sequard_right_t8']]
const report = []
for (const [slug, ex] of cases) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'es-ES' })
  const p = await ctx.newPage(); const errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  await p.goto(`${base}?example=${ex}&localize=1`, { waitUntil: 'networkidle' })
  await p.waitForSelector('.nl-viewer-canvas', { timeout: 30000 })
  await p.waitForFunction(() => !document.querySelector('.n3d-state'), null, { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(6000)
  await p.locator('.nl-viewer-hint').click().catch(() => {})
  await p.waitForTimeout(600)
  const controls = async () => p.evaluate(() => [...document.querySelectorAll('.nl-viewer-canvas button')].filter(b => b.getBoundingClientRect().width > 0 && !b.closest('.nl-vpanel')).map(b => ({ label: b.getAttribute('aria-label'), x: Math.round(b.getBoundingClientRect().x), y: Math.round(b.getBoundingClientRect().y), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) })))
  const r = { slug, normalControls: await controls() }
  await p.screenshot({ path: `${out}visor-${slug}-normal.png` })
  await p.getByRole('button', { name: 'Estructuras' }).click(); await p.waitForTimeout(600)
  await p.screenshot({ path: `${out}visor-${slug}-estructuras.png` })
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Ampliar' }).click(); await p.waitForTimeout(4500)
  r.hash = await p.evaluate(() => location.hash)
  r.lock = await p.evaluate(() => getComputedStyle(document.body).overflow)
  r.full = await p.evaluate(() => { const b = document.querySelector('.nl-viewer').getBoundingClientRect(); return { w: b.width, h: b.height, y: b.y } })
  r.visorControls = await controls()
  await p.screenshot({ path: `${out}visor-${slug}-ampliada.png` })
  // simula una muesca (47 px) para comprobar que Cerrar no queda debajo
  await p.addStyleTag({ content: ':root{--nl-safe-top:47px!important;--nl-safe-bottom:34px!important}' }); await p.waitForTimeout(400)
  r.closeWithNotch = await p.evaluate(() => { const b = document.querySelector('.nl-vclose').getBoundingClientRect(); return { y: Math.round(b.y), x: Math.round(b.x) } })
  await p.screenshot({ path: `${out}visor-${slug}-ampliada-muesca.png` })
  await p.goBack(); await p.waitForTimeout(500)
  r.afterBack = await p.evaluate(() => ({ hash: location.hash, full: !!document.querySelector('.nl-viewer.is-full'), lock: getComputedStyle(document.body).overflow }))
  await p.getByRole('button', { name: 'Ampliar' }).click(); await p.waitForTimeout(500)
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  r.afterEsc = await p.evaluate(() => ({ hash: location.hash, full: !!document.querySelector('.nl-viewer.is-full') }))
  r.errors = errs
  report.push(r); await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
