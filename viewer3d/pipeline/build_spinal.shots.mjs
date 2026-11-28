// Capturas de revisión de tronco y médula (Chromium headless, SwiftShader). Requiere `npm run preview` (:4173).
// Uso: node pipeline/build_spinal.shots.mjs [baseUrl]. Coloca la cámara con el gancho de depuración window.__n3d
// (estado de react-three-fiber) para encuadrar el tronco o el nivel C5; además guarda la vista automática del visor.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://127.0.0.1:4173/'
const out = new URL('../screenshots-review/', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const D = { width: 1280, height: 800 }, M = { width: 390, height: 844 }
// cam: [posición, objetivo] en coordenadas three (mm, MNI305; x der., y sup., z = -posterior)
const BS = [[-110, -45, -45], [0, -30, 26]], BS_R = [[105, -55, -40], [0, -32, 26]]
const C5 = [[45, -105, 85], [0, -128, 41]], C5W = [[150, -40, 170], [0, -110, 30]]
const ALN = [[-230, -60, 20], [0, -40, 20]]
const shots = [
  { name: 'desktop-alineacion-tronco-medula-lateral', vp: D, q: '?case=demo/alineacion-tronco-medula.json', cam: ALN },
  { name: 'desktop-tronco-benedikt-izq', vp: D, q: '?case=demo/tronco-benedikt-izq.json', cam: BS },
  { name: 'desktop-tronco-benedikt-izq-auto', vp: D, q: '?case=demo/tronco-benedikt-izq.json' },
  { name: 'desktop-tronco-abducens-izq-fallback', vp: D, q: '?case=demo/tronco-abducens-izq.json', cam: BS_R },
  { name: 'mobile-tronco-benedikt-izq', vp: M, q: '?case=demo/tronco-benedikt-izq.json', cam: BS, mobile: true },
  { name: 'mobile-tronco-benedikt-izq-lod-low', vp: M, q: '?case=demo/tronco-benedikt-izq.json&lod=low', cam: BS, mobile: true },
  { name: 'desktop-medula-c5-der', vp: D, q: '?case=demo/medula-c5-der.json', cam: C5 },
  { name: 'desktop-medula-c5-der-contexto', vp: D, q: '?case=demo/medula-c5-der.json', cam: C5W },
  { name: 'desktop-medula-c5-der-auto', vp: D, q: '?case=demo/medula-c5-der.json' },
  { name: 'mobile-medula-c5-der', vp: M, q: '?case=demo/medula-c5-der.json', cam: C5, mobile: true },
  { name: 'mobile-medula-c5-der-lod-low', vp: M, q: '?case=demo/medula-c5-der.json&lod=low', cam: C5, mobile: true },
]
const report = []
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.vp, deviceScaleFactor: s.mobile ? 2 : 1, isMobile: !!s.mobile, hasTouch: !!s.mobile })
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + s.q + '&debug=1', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => !/Cargando atlas|Preparando el atlas/.test(document.body.innerText), null, { timeout: 90000 })
  await page.waitForFunction(() => (window.__n3dLoaded?.layers ?? []).some(l => l === 'brainstem' || l === 'spinal') && (!location.search.includes('alineacion') || window.__n3dLoaded.layers.length >= 3), null, { timeout: 90000 })
  await page.waitForTimeout(1500)
  if (s.cam) {
    await page.evaluate(([p, t]) => {
      const st = window.__n3d; st.camera.position.set(...p); st.camera.near = 1; st.camera.far = 3000; st.camera.updateProjectionMatrix()
      const c = (st.get ? st.get().controls : st.controls); if (c?.setLookAt) c.setLookAt(...p, ...t, false); else if (c?.target) { c.target.set(...t); c.update() } else st.camera.lookAt(...t)
      st.invalidate()
    }, s.cam)
    await page.waitForTimeout(800)
  }
  const file = `${out}${s.name}.png`
  await page.screenshot({ path: file })
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'); const t = document.createElement('canvas')
    t.width = 200; t.height = Math.round(200 * c.height / c.width); const g = t.getContext('2d'); g.drawImage(c, 0, 0, t.width, t.height)
    const d = g.getImageData(0, 0, t.width, t.height).data; let bright = 0, warm = 0
    for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i+1], d[i+2]); if (m > 90) bright++; if (d[i] > 150 && d[i] > d[i+2] + 60) warm++ }
    return { brightPct: +(100 * bright / (d.length / 4)).toFixed(1), warmPct: +(100 * warm / (d.length / 4)).toFixed(1),
             layers: window.__n3dLoaded?.layers, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 600) }
  })
  report.push({ shot: s.name, ...stats, errors })
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
