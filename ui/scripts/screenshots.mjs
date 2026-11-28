// Headless screenshots of the UI (desktop 1280×800, mobile 390×844): form, review/confirm, result + 3D.
// Usage: start `npm run dev -- --port 5180` and then `npm run shots` (BASE=http://127.0.0.1:5180).
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://127.0.0.1:5180/'
const OUT = new URL('../../docs/screenshots-ui/', import.meta.url).pathname
fs.mkdirSync(OUT, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const TEXT = 'Consciente y orientado. Disartria leve. Fuerza 4/5 en flexión de codo derecho y 3/5 en extensión de muñeca derecha. ROT +++ en MSD. Babinski derecho. RCP flexor izquierdo. Romberg negativo.'

const sizes = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } }
for (const [name, vp] of Object.entries(sizes)) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'es-ES' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error(name, 'pageerror', e.message))

  // 1) Form (example case loaded; mobile shows the motor section open)
  await page.goto(`${BASE}?example=left_mca`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  if (name === 'mobile') await page.locator('.nl-section', { hasText: 'Fuerza y tono' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}${name}-1-form.png` })

  // 2) Review and confirm after dictation (example text)
  await page.goto(`${BASE}?review=${encodeURIComponent(TEXT)}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Revisar lo dictado' }).click()
  await page.waitForTimeout(600)
  const orig = page.getByRole('button', { name: 'Ver texto original' }).first()
  if (await orig.count()) await orig.click()
  await page.screenshot({ path: `${OUT}${name}-2-review.png` })

  // 3) Result with the 3D viewer
  await page.goto(`${BASE}?example=left_mca&localize=1`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.nl-result-title', { timeout: 20000 })
  await page.waitForFunction(() => !document.querySelector('.n3d-state'), null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(4000)
  const hint = page.locator('.n3d-hint'); if (await hint.count()) await hint.click().catch(() => {})
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}${name}-3-result.png` })
  if (name === 'mobile') { await page.locator('.nl-reasoning').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}${name}-4-result-reasoning.png` }) }
  await ctx.close()
}
await browser.close()
console.log('screenshots in', OUT)
