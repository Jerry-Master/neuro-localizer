// Capturas de revisión (Chromium headless, WebGL por SwiftShader). Requiere `npm run preview` en :4173.
// Uso: node pipeline/screenshots.mjs [baseUrl]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://127.0.0.1:4173/'
const out = new URL('../screenshots-review/', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const shots = [
  { name: 'desktop-acm-izq', vp: { width: 1280, height: 800 }, q: '' },
  { name: 'desktop-no-disponibles', vp: { width: 1280, height: 800 }, q: '?case=demo/ids-no-disponibles.json' },
  { name: 'desktop-acm-territorios-base', vp: { width: 1280, height: 800 }, q: '?base=territories' },
  { name: 'desktop-lacunar-profundo', vp: { width: 1280, height: 800 }, q: '?case=demo/lacunar-lls-izq.json' },
  { name: 'desktop-oclusion-m1-izq', vp: { width: 1280, height: 800 }, q: '?case=demo/oclusion-m1-izq.json' },
  { name: 'mobile-oclusion-m1-izq-lod-low', vp: { width: 390, height: 844 }, q: '?case=demo/oclusion-m1-izq.json&lod=low', mobile: true },
  { name: 'desktop-api-highlight', vp: { width: 1280, height: 800 }, q: '', click: 'API: highlight' },
  { name: 'mobile-acm-izq', vp: { width: 390, height: 844 }, q: '', mobile: true },
  { name: 'mobile-acm-izq-lod-low', vp: { width: 390, height: 844 }, q: '?lod=low', mobile: true },
]
const report = []
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.vp, deviceScaleFactor: s.mobile ? 2 : 1, isMobile: !!s.mobile, hasTouch: !!s.mobile })
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + s.q, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => !document.body.innerText.includes('Cargando atlas'), null, { timeout: 60000 })
  if (s.click) { await page.getByText(s.click).click() }
  await page.waitForTimeout(1500)
  const file = `${out}${s.name}.png`
  await page.screenshot({ path: file })
  // comprobación anti-pantalla-negra: % de píxeles no oscuros del canvas
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'); const t = document.createElement('canvas')
    t.width = 200; t.height = Math.round(200 * c.height / c.width); const g = t.getContext('2d'); g.drawImage(c, 0, 0, t.width, t.height)
    const d = g.getImageData(0, 0, t.width, t.height).data; let bright = 0, colored = 0
    for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i+1], d[i+2]); if (m > 90) bright++; if (d[i+2] > 120 && d[i] < 90) colored++ }
    return { brightPct: +(100 * bright / (d.length / 4)).toFixed(1), bluePct: +(100 * colored / (d.length / 4)).toFixed(1) }
  })
  report.push({ shot: s.name, ...stats, errors })
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
