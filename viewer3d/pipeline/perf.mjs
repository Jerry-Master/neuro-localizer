// Medición de rendimiento (docs/viewer3d-perf.md). Requiere `npm run preview` en :4173.
// Chromium headless + SwiftShader (render por software): los tiempos de "GPU" NO son representativos de un móvil real.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const base = process.argv[2] ?? 'http://127.0.0.1:4173/'
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const runs = [
  { name: 'ACM (corteza+territorios), LOD alto', q: '?lod=high', layers: 2 },
  { name: 'ACM (corteza+territorios), LOD bajo', q: '?lod=low', layers: 2 },
  { name: 'Solo corteza, LOD alto', q: '?lod=high&case=', layers: 1 },
  { name: 'Solo corteza, LOD bajo', q: '?lod=low&case=', layers: 1 },
  { name: 'Oclusión M1 (corteza+territorios+vasos), LOD alto', q: '?lod=high&case=demo/oclusion-m1-izq.json', layers: 3 },
  { name: 'Oclusión M1 (corteza+territorios+vasos), LOD bajo', q: '?lod=low&case=demo/oclusion-m1-izq.json', layers: 3 },
  { name: 'Combinada: corteza+territorios+vasos+tronco+médula, LOD alto', q: '?lod=high&case=demo/perf-combinada.json', layers: 5 },
  { name: 'Combinada: corteza+territorios+vasos+tronco+médula, LOD bajo', q: '?lod=low&case=demo/perf-combinada.json', layers: 5 },
  { name: 'ACM, LOD alto, DPR 1 (control de coste de relleno)', q: '?lod=high', layers: 2, dpr: 1 },
]
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] }
const results = []
for (const r of runs) {
  console.error('▶', r.name)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: r.dpr ?? 3, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const t0 = Date.now()
  await page.goto(base + r.q, { waitUntil: 'load' })
  await page.waitForFunction(n => (window.__n3dLoaded?.layers?.length ?? 0) >= n, r.layers, { timeout: 120000, polling: 100 })
  const loadMs = await page.evaluate(() => window.__n3dLoaded.t)   // ms desde navigationStart
  const wallMs = Date.now() - t0
  await page.waitForTimeout(1000)
  const m = await page.evaluate(async () => {
    const st = window.__n3d; const { gl, scene, camera } = st
    const ctx = gl.getContext(); const target = st.controls?.target ?? { x: 0, y: 10, z: 0 }
    const r0 = Math.hypot(camera.position.x - target.x, camera.position.z - target.z); const y0 = camera.position.y
    const intervals = [], submit = [], finish = []; const px1 = new Uint8Array(4)
    let last = performance.now(), a = 0; const tEnd = last + 10000
    gl.info.autoReset = true
    await new Promise(res => {
      const step = now => {
        intervals.push(now - last); last = now
        a += 0.02; camera.position.set(target.x + r0 * Math.sin(a), y0, target.z + r0 * Math.cos(a)); camera.lookAt(target.x, target.y, target.z)
        const s0 = performance.now(); gl.render(scene, camera); const s1 = performance.now(); ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px1); const s2 = performance.now()
        submit.push(s1 - s0); finish.push(s2 - s1)
        if (now < tEnd) requestAnimationFrame(step); else res()
      }
      requestAnimationFrame(step)
    })
    const res = performance.getEntriesByType('resource').reduce((acc, e) => acc + (e.decodedBodySize || 0), 0)
    return { intervals: intervals.slice(1), submit, finish, calls: gl.info.render.calls, triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries, px: [gl.domElement.width, gl.domElement.height], bytes: res }
  })
  const fps = m.intervals.map(x => 1000 / x)
  results.push({ run: r.name, load_ms: Math.round(loadMs), wall_ms: wallMs, frames: m.intervals.length,
    fps_avg: +(1000 / (m.intervals.reduce((a, b) => a + b, 0) / m.intervals.length)).toFixed(1), fps_p5: +pct(fps, 0.05).toFixed(1),
    cpu_submit_ms_avg: +(m.submit.reduce((a, b) => a + b, 0) / m.submit.length).toFixed(2), cpu_submit_ms_p95: +pct(m.submit, 0.95).toFixed(2),
    gpu_sync_ms_avg_swiftshader: +(m.finish.reduce((a, b) => a + b, 0) / m.finish.length).toFixed(1),
    draw_calls: m.calls, triangles: m.triangles, canvas_px: m.px.join('x'), downloaded_decoded_kb: Math.round(m.bytes / 1024) })
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(results, null, 1))
fs.writeFileSync(new URL('./out/perf-results.json', import.meta.url), JSON.stringify(results, null, 1))
