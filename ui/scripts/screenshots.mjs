// Headless screenshots of the UI (desktop 1280×800, mobile 390×844).
// Usage:
//   npm run dev -- --port 5180 && npm run shots
//   BASE=https://jerry-master.github.io/neuro-localizer/ MODE=live npm run shots
// BASE is the app origin (trailing slash optional). MODE=live only runs the
// Wallenberg and Brown-Séquard result shots used to inspect the live deploy.
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const BASE = (process.env.BASE ?? 'http://127.0.0.1:5180/').replace(/\/?$/, '/')
const MODE = process.env.MODE ?? 'all'
const OUT = new URL('../../docs/screenshots-ui/', import.meta.url).pathname
fs.mkdirSync(OUT, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const TEXT = 'Consciente y orientado. Disartria leve. Fuerza 4/5 en flexión de codo derecho y 3/5 en extensión de muñeca derecha. ROT +++ en MSD. Babinski derecho. RCP flexor izquierdo. Romberg negativo.'

const LIVE_CASES = {
  wallenberg: { example: 'wallenberg_right', menu: 'Síndrome cruzado con Horner derecho' },
  'brown-sequard': { example: 'brown_sequard_right_t8', menu: 'Hemisección medular con nivel torácico' },
}

const sizes = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
}

function attachLogs(page, bucket) {
  page.on('pageerror', (e) => bucket.pageerror.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') bucket.consoleError.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) bucket.http.push(`${r.status()} ${r.url()}`)
  })
}

async function inspectViewer(page) {
  return page.evaluate(() => {
    const title = document.querySelector('.nl-result-title')?.textContent?.trim() ?? null
    const caption = document.querySelector('.nl-viewer-caption')?.innerText?.trim() ?? null
    const note = document.querySelector('.nl-viewer-note')?.innerText?.trim() ?? null
    const loading = !!document.querySelector('.n3d-state')
    const notice = document.querySelector('.n3d-notice')?.innerText?.trim() ?? null
    const layers = [...document.querySelectorAll('.nl-switch-row')].map((el) => ({
      name: el.innerText.trim(),
      on: el.querySelector('input')?.checked ?? null,
    }))
    const canvas = document.querySelector('.n3d canvas') || document.querySelector('canvas')
    let scene = null
    const r3f = canvas && (canvas.__r3f || canvas.__r3fRoot)
    // R3F v8+ stores the root on the canvas; fall back to walking parents.
    const fiber = canvas?._reactInternals || canvas?.__r3f
    let meshInfo = []
    try {
      const st = canvas?.__r3f?.root?.store?.getState?.() || canvas?.__r3f?.store?.getState?.()
      const obj = st?.scene
      const walk = (o, acc) => {
        if (!o) return
        if (o.isMesh) {
          const mats = [].concat(o.material || [])
          const colors = mats.map((m) => {
            const c = m?.color; const em = m?.emissive
            return {
              name: m?.name, opacity: m?.opacity, visible: o.visible,
              color: c ? '#' + c.getHexString() : null,
              emissive: em ? '#' + em.getHexString() : null,
            }
          })
          acc.push({ name: o.name, visible: o.visible, n: o.geometry?.attributes?._REGION ? 'has_REGION' : Object.keys(o.geometry?.attributes || {}), colors, extras: o.userData })
        }
        for (const ch of o.children || []) walk(ch, acc)
      }
      if (obj) { meshInfo = []; walk(obj, meshInfo) }
      scene = { meshCount: meshInfo.length, names: meshInfo.map((m) => m.name).slice(0, 30) }
    } catch (e) { scene = { error: String(e) } }
    return { title, caption, note, loading, notice, layers, hasCanvas: !!canvas, scene, meshInfo }
  })
}

async function openExampleAndLocalize(page, example, menuLabel) {
  // Prefer the deep link used by the app; fall back to the ⋯ menu.
  await page.goto(`${BASE}?example=${example}&localize=1`, { waitUntil: 'networkidle' })
  const titleAppeared = await page.waitForSelector('.nl-result-title', { timeout: 25000 }).then(() => true, () => false)
  if (!titleAppeared) {
    await page.goto(BASE, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('menuitem', { name: menuLabel }).click()
    await page.waitForTimeout(800)
    const loc = page.getByRole('button', { name: 'Localizar' }).last()
    await loc.click()
    const go = page.getByRole('button', { name: 'Localizar' }).last()
    if (await go.count()) await go.click()
    await page.waitForSelector('.nl-result-title', { timeout: 25000 })
  }
  await page.waitForFunction(() => !document.querySelector('.n3d-state'), null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(4000)
  const hint = page.locator('.nl-viewer-hint, .n3d-hint')
  if (await hint.count()) await hint.first().click().catch(() => {})
  await page.waitForTimeout(400)
}

if (MODE === 'live') {
  const report = {}
  for (const [name, vp] of Object.entries(sizes)) {
    for (const [slug, fx] of Object.entries(LIVE_CASES)) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'es-ES',
      })
      const page = await ctx.newPage()
      const bucket = { pageerror: [], consoleError: [], http: [] }
      attachLogs(page, bucket)
      await openExampleAndLocalize(page, fx.example, fx.menu)
      // Open Estructuras so we can read which systems are on.
      const structBtn = page.getByRole('button', { name: 'Estructuras' })
      if (await structBtn.count()) await structBtn.first().click().catch(() => {})
      await page.waitForTimeout(300)
      const inspect = await inspectViewer(page)
      report[`${slug}-${name}`] = { logs: bucket, inspect: { ...inspect, meshInfo: undefined, meshSummary: summarizeMeshes(inspect.meshInfo) } }
      await page.screenshot({ path: `${OUT}live-${slug}-${name}.png` })
      await ctx.close()
    }
  }
  fs.writeFileSync('/tmp/live-shots-report.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await browser.close()
  console.log('screenshots in', OUT)
  process.exit(0)
}

function summarizeMeshes(meshInfo) {
  if (!meshInfo?.length) return { count: 0 }
  const interesting = meshInfo.filter((m) => /brain|stem|bulb|medull|spinal|cord|tronco|médula|medula|vessel|cortex/i.test(JSON.stringify(m)))
  const highlighted = meshInfo.filter((m) => (m.colors || []).some((c) => c.emissive && c.emissive !== '#000000' || (c.color && !['#ffffff', '#000000', '#cccccc'].includes(c.color))))
  return { count: meshInfo.length, names: meshInfo.map((m) => m.name).filter(Boolean), highlighted: highlighted.slice(0, 20), interesting: interesting.slice(0, 20) }
}

const sizesAll = sizes
for (const [name, vp] of Object.entries(sizesAll)) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'es-ES' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error(name, 'pageerror', e.message))

  await page.goto(`${BASE}?example=left_mca`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  if (name === 'mobile') await page.locator('.nl-section', { hasText: 'Fuerza y tono' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}${name}-1-form.png` })

  await page.goto(`${BASE}?review=${encodeURIComponent(TEXT)}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Revisar lo dictado' }).click()
  await page.waitForTimeout(600)
  const orig = page.getByRole('button', { name: 'Ver texto original' }).first()
  if (await orig.count()) await orig.click()
  await page.screenshot({ path: `${OUT}${name}-2-review.png` })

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
