// Prueba en WebKit (iPhone 15, táctil) de la salida de #/visor: tap en Cerrar, Reducir, Recentrar y botón atrás.
// Uso: (cd ../ui && npm run build && npx vite preview --port 4182 &)  node scripts/visor-webkit.mjs [baseUrl]
import { webkit, devices } from '../../ui/node_modules/playwright-core/index.mjs'
const base = process.argv[2] ?? 'http://localhost:4182/neuro-localizer/'
const out = new URL('../screenshots-review/', import.meta.url).pathname
const browser = await webkit.launch()
let fails = 0
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fails++ }

async function open(ex) {
  const ctx = await browser.newContext({ ...devices['iPhone 15'], locale: 'es-ES' })
  const p = await ctx.newPage(); const errs = []
  p.on('pageerror', e => errs.push(e.message))
  await p.goto(`${base}?example=${ex}&localize=1`, { waitUntil: 'networkidle' })
  await p.waitForSelector('.nl-viewer-canvas', { timeout: 30000 })
  await p.waitForFunction(() => !document.querySelector('.n3d-state'), null, { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(3500)
  await p.locator('.nl-viewer-hint').tap().catch(() => {})
  return { ctx, p, errs }
}
const state = p => p.evaluate(() => ({ hash: location.hash, full: !!document.querySelector('.nl-viewer.is-full'), bodyOverflow: getComputedStyle(document.body).overflow, htmlOverflow: getComputedStyle(document.documentElement).overflow, locked: document.body.classList.contains('nl-viewer-lock') }))
const unlocked = s => !s.locked && s.bodyOverflow !== 'hidden' && s.htmlOverflow !== 'hidden'
// ¿el centro del botón es el propio botón (o su icono)? y ¿cabe en la zona segura / viewport visual?
const hit = (p, label) => p.evaluate((label) => {
  const b = document.querySelector(`.nl-viewer.is-full button[aria-label="${label}"]`); if (!b) return { found: false }
  const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  const vv = window.visualViewport
  return { found: true, w: r.width, h: r.height, x: Math.round(r.x), y: Math.round(r.y), self: el === b || b.contains(el), top: el ? el.tagName + '.' + el.className : null,
    inView: r.top >= 0 && r.left >= 0 && r.bottom <= vv.height && r.right <= vv.width, cs: getComputedStyle(b).pointerEvents }
}, label)

for (const [slug, ex] of [['wallenberg', 'wallenberg_right'], ['bs-t8', 'brown_sequard_right_t8']]) {
  console.log(`\n== ${slug} (WebKit, iPhone 15) ==`)
  const exits = {
    'tap Cerrar': p => p.getByRole('button', { name: 'Cerrar' }).first().tap(),
    'tap Reducir': p => p.locator('.nl-viewer.is-full').getByRole('button', { name: 'Reducir' }).tap(),
    'goBack': p => p.goBack(),
    'tap Recentrar y luego Cerrar': async p => { await p.locator('.nl-viewer.is-full').getByRole('button', { name: 'Recentrar' }).tap(); await p.waitForTimeout(600)
      const s = await state(p); check(`${slug}: Recentrar no sale de #/visor`, s.full && s.hash === '#/visor'); await p.getByRole('button', { name: 'Cerrar' }).first().tap() },
  }
  for (const [name, fn] of Object.entries(exits)) {
    const { ctx, p, errs } = await open(ex)
    await p.getByRole('button', { name: 'Ampliar' }).tap(); await p.waitForTimeout(1500)
    let s = await state(p)
    check(`${slug}/${name}: abre #/visor`, s.full && s.hash === '#/visor' && s.locked)
    for (const label of ['Cerrar', 'Reducir', 'Recentrar']) {
      const h = await hit(p, label)
      check(`${slug}/${name}: ${label} recibe el toque (elementFromPoint)`, h.found && h.self && h.cs === 'auto', JSON.stringify({ x: h.x, y: h.y, w: h.w, h: h.h, top: h.top }))
      check(`${slug}/${name}: ${label} ≥44px y dentro del viewport visible`, h.found && h.w >= 44 && h.h >= 44 && h.inView)
    }
    if (name === 'goBack') await p.screenshot({ path: `${out}visor-iphone15-${slug}-ampliada.png` })
    await fn(p); await p.waitForTimeout(1200)
    s = await state(p)
    check(`${slug}/${name}: sale de #/visor`, !s.full && s.hash === '', JSON.stringify({ hash: s.hash, full: s.full }))
    check(`${slug}/${name}: restaura el scroll`, unlocked(s), JSON.stringify({ body: s.bodyOverflow, html: s.htmlOverflow, locked: s.locked }))
    const sc = await p.evaluate(() => { window.scrollTo(0, 200); return window.scrollY }); check(`${slug}/${name}: la página vuelve a hacer scroll`, sc > 0, `scrollY=${sc}`)
    check(`${slug}/${name}: sin errores de página`, errs.length === 0, errs.join(' | '))
    await ctx.close()
  }
}

// Escenarios difíciles: (a) Cerrar mientras el atlas aún carga, (b) tras arrastrar/pellizcar el lienzo, (c) history.back ignorado, (d) toque con el panel Estructuras abierto
console.log('\n== escenarios difíciles (wallenberg) ==')
{
  const ctx = await browser.newContext({ ...devices['iPhone 15'], locale: 'es-ES' }); const p = await ctx.newPage()
  await p.goto(`${base}?example=wallenberg_right&localize=1`, { waitUntil: 'domcontentloaded' })
  await p.getByRole('button', { name: 'Ampliar' }).waitFor({ timeout: 30000 }); await p.getByRole('button', { name: 'Ampliar' }).tap(); await p.waitForTimeout(300)
  const loading = await p.evaluate(() => !!document.querySelector('.n3d-state'))
  const h = await hit(p, 'Cerrar'); check(`(a) Cerrar libre durante la carga (cargando=${loading})`, h.found && h.self)
  await p.getByRole('button', { name: 'Cerrar' }).first().tap(); await p.waitForTimeout(800)
  const s = await state(p); check('(a) sale de #/visor durante la carga', !s.full && s.hash === '' && unlocked(s))
  await ctx.close()
}
{
  const { ctx, p } = await open('wallenberg_right')
  await p.getByRole('button', { name: 'Ampliar' }).tap(); await p.waitForTimeout(1200)
  const b = await p.locator('.nl-viewer.is-full canvas').boundingBox(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2
  await p.touchscreen.tap(cx, cy); await p.waitForTimeout(100); await p.touchscreen.tap(cx, cy)   // doble toque en el lienzo
  await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Cerrar' }).first().tap(); await p.waitForTimeout(800)
  let s = await state(p); check('(b) tras doble toque en el lienzo, Cerrar sale', !s.full && s.hash === '' && unlocked(s))
  await p.getByRole('button', { name: 'Ampliar' }).tap(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Estructuras' }).tap(); await p.waitForTimeout(500)
  const panel = await p.evaluate(() => !!document.querySelector('.nl-vpanel'))
  const hc = await hit(p, 'Cerrar'); check('(d) con Estructuras abierto, Cerrar sigue libre', panel && hc.found && hc.self)
  await p.getByRole('button', { name: 'Cerrar' }).first().tap(); await p.waitForTimeout(800)
  s = await state(p); check('(d) con Estructuras abierto, Cerrar sale', !s.full && s.hash === '' && unlocked(s))
  await p.getByRole('button', { name: 'Ampliar' }).tap(); await p.waitForTimeout(800)
  await p.evaluate(() => { history.back = () => {} })   // (c) simula un history.back() ignorado por el navegador
  await p.getByRole('button', { name: 'Cerrar' }).first().tap(); await p.waitForTimeout(1200)
  s = await state(p); check('(c) con history.back ignorado, Cerrar sale igualmente', !s.full && s.hash === '' && unlocked(s), JSON.stringify({ hash: s.hash, full: s.full }))
  await p.screenshot({ path: `${out}visor-iphone15-wallenberg-normal.png` })
  await ctx.close()
}
await browser.close()
console.log(`\n${fails ? 'FALLAN ' + fails : 'TODO OK'}`)
process.exit(fails ? 1 : 0)
