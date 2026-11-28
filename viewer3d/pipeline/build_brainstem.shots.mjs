// Capturas de revisión de realismo (tronco y médula enteros). Requiere servir el build (vite preview o estático).
// Uso: node pipeline/build_brainstem.shots.mjs <baseUrl> <prefijo>   p. ej. ... http://127.0.0.1:4173/neuro-localizer/ real-despues-
// Encuadra con el gancho de depuración window.__n3d (estado de react-three-fiber); no toca la UI ni los controles.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://127.0.0.1:4173/neuro-localizer/'
const prefix = process.argv[3] ?? 'real-'
const out = new URL('../screenshots-review/', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const D = { width: 1280, height: 800 }, M = { width: 390, height: 844 }
const shots = [
  { name: 'tronco-lateral-izq', vp: D, q: '?case=demo/tronco-benedikt-izq.json', cam: [[-120, -30, -10], [0, -30, 28]] },
  { name: 'tronco-anterior', vp: D, q: '?case=demo/tronco-abducens-izq.json', cam: [[0, -25, -120], [0, -30, 25]] },
  { name: 'tronco-posterolateral', vp: D, q: '?case=demo/tronco-benedikt-izq.json', cam: [[-80, -10, 130], [0, -30, 30]] },
  { name: 'medula-lateral-entera', vp: D, q: '?case=demo/alineacion-tronco-medula.json', cam: [[-1050, -280, 90], [0, -280, 90]], wait: 3 },
  { name: 'medula-c5-der', vp: D, q: '?case=demo/medula-c5-der.json', cam: 'c5' },
  { name: 'mobile-tronco-lateral-izq', vp: M, q: '?case=demo/tronco-benedikt-izq.json', cam: [[-150, -30, -10], [0, -30, 28]], mobile: true },
  { name: 'mobile-medula-lateral-entera-lod-low', vp: M, q: '?case=demo/alineacion-tronco-medula.json&lod=low', cam: [[-1250, -280, 90], [0, -280, 90]], mobile: true, wait: 3 },
]
const report = []
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.vp, deviceScaleFactor: s.mobile ? 2 : 1, isMobile: !!s.mobile, hasTouch: !!s.mobile })
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + s.q + '&debug=1', { waitUntil: 'networkidle' })
  await page.waitForFunction(n => (window.__n3dLoaded?.layers ?? []).length >= n, s.wait ?? 2, { timeout: 90000 })
  await page.waitForTimeout(1500)
  await page.evaluate(cam => {
    const st = window.__n3d, g = st.get ? st.get() : st
    let p, t
    if (cam === 'c5') { // centroide de lo resaltado no está expuesto: encuadre por la malla 'spinal' (nivel C5 ≈ 20 % de la altura)
      let mesh; g.scene.traverse(o => { if (o.isMesh && o.name === 'spinal') mesh = o })
      mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox
      const y = b.max.y - 0.13 * (b.max.y - b.min.y); t = [0, y, (b.min.z + b.max.z) / 2 - 20]; p = [-110, y + 20, t[2] + 40]
    } else [p, t] = cam
    g.camera.position.set(...p); g.camera.near = 1; g.camera.far = 5000; g.camera.updateProjectionMatrix()
    if (g.controls?.setLookAt) g.controls.setLookAt(...p, ...t, false); else if (g.controls?.target) { g.controls.target.set(...t); g.controls.update() } else g.camera.lookAt(...t)
    g.invalidate()
  }, s.cam)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}${prefix}${s.name}.png` })
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'); const t = document.createElement('canvas')
    t.width = 200; t.height = Math.round(200 * c.height / c.width); const g = t.getContext('2d'); g.drawImage(c, 0, 0, t.width, t.height)
    const d = g.getImageData(0, 0, t.width, t.height).data; let bright = 0
    for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i+1], d[i+2]) > 90) bright++
    return { brightPct: +(100 * bright / (d.length / 4)).toFixed(1), layers: window.__n3dLoaded?.layers }
  })
  report.push({ shot: prefix + s.name, ...stats, errors: errors.slice(0, 3) }); await ctx.close()
}
await browser.close(); console.log(JSON.stringify(report))
