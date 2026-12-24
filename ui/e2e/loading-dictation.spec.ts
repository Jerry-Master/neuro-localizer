import { expect, inputBtn, isDesktopLayout, loadExample, localize, openApp, progress, shot, test, vbtn, type Page } from './fixtures'

/** Hold the download of a 3D layer until the returned function is called. */
async function hold(page: Page, file: RegExp) {
  let go = () => {}
  const gate = new Promise<void>((r) => { go = r })
  await page.route(file, async (route) => { await gate; await route.continue().catch(() => {}) })
  return go
}
/** Names of what the box of `sel` overlaps inside the viewer. */
const over = (page: Page, sel: string) => page.evaluate((s) => {
  const h = document.querySelector(s)!.getBoundingClientRect(), v = document.querySelector('.nl-viewer-canvas')!.getBoundingClientRect()
  const cube = { left: v.right - 90, right: v.right, top: v.top, bottom: v.top + 90 }
  const box = (x: string) => document.querySelector(x)?.getBoundingClientRect()
  return Object.entries({ botones: box('.nl-vctl'), leyenda: box('.nl-legend'), ayuda: box('.nl-viewer-hint'), cubo: cube }).filter(([, r]) => r && h.left < r.right && h.right > r.left && h.top < r.bottom && h.bottom > r.top).map(([k]) => k)
}, sel)

test('dictar: el cuadro de texto se ve entero en la primera pantalla y las frases de ejemplo van debajo, plegadas en móvil', async ({ page }) => {
  const desktop = await page.evaluate(() => innerWidth >= 1100)
  if (!desktop) await page.setViewportSize({ width: 393, height: 659 })   // what Safari leaves on an iPhone 15
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  const box = page.locator('.nl-sheet textarea'), sample = page.locator('.nl-dict-example').first(), fold = page.locator('.nl-dict-try summary')
  await expect(box).toBeInViewport({ ratio: 1 })
  if (desktop) await expect(sample).toBeVisible()
  else {
    await expect(sample).toBeHidden()
    await shot(page, 'dictar-movil')
    await fold.tap()
  }
  const text = (await sample.textContent())!
  await sample.tap()
  await expect(box).toHaveValue(text)
  await expect(sample).toBeHidden()
  await page.getByRole('button', { name: 'Revisar lo dictado' }).tap()
  // the button says what it will do; the past form is only for the toast, once done
  const go = page.locator('.nl-review-foot .nl-btn-primary')
  await expect(go).toHaveText(/^Confirmar \d+ hallazgos?$/)
  const n = /\d+/.exec((await go.textContent())!)![0]
  await go.tap()
  await expect(page.locator('.nl-toast')).toHaveText(new RegExp(`^${n} hallazgos? añadidos?$`))
})

test('alterados: el formulario y la evolución dicen el mismo número (UI-F-23)', async ({ page }) => {
  await openApp(page)
  await loadExample(page, 'left_mca')
  const n = /\d+/.exec((await progress(page).textContent())!)![0]
  await inputBtn(page, 'Evolución').tap()
  await expect(page.locator('[data-evolution]')).toBeVisible()
  await expect(page.locator('.nl-evo-counts span')).toHaveText(`${n} alterados`)
  await expect(page.locator('.nl-evo-bar .nl-localize-count')).toHaveText(n)
})

test('visor 3D: dice en el centro que carga la médula del caso y no tapa botones, leyenda ni cubo', async ({ page }) => {
  const go = await hold(page, /spinal\.(low|high)\.glb/)
  // not openApp: on desktop the viewer is there from the start, and with the cord held the network never goes idle
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
  await loadExample(page, 'cervical_myelopathy')
  await localize(page)
  const main = page.locator('.n3d-load.is-main')
  await expect(main).toHaveText('Cargando médula espinal…', { timeout: 30_000 })
  await expect(main).toHaveAttribute('role', 'status')
  expect(await over(page, '.n3d-load.is-main')).toEqual([])
  await expect(page.locator('.nl-viewer-note')).toHaveCount(0)   // while it loads, never «no aparece en el atlas 3D»
  await shot(page, 'carga-medula')
  go()
  await expect(main).toBeEmpty({ timeout: 30_000 })
})

test('visor 3D: otra capa que se activa con el modelo ya a la vista solo pone una etiqueta arriba', async ({ page }) => {
  const go = await hold(page, /pns\.glb/)
  await openApp(page)
  await loadExample(page, 'left_mca')
  await localize(page)
  await expect(page.locator('.n3d[data-loading]')).toHaveCount(0, { timeout: 60_000 })
  if (!(await isDesktopLayout(page))) await page.locator('.nl-viewer').scrollIntoViewIfNeeded()
  await vbtn(page, 'Estructuras').tap()
  await page.locator('.nl-vswitch', { hasText: 'Nervios' }).tap()
  await vbtn(page, 'Estructuras').tap()
  const tag = page.locator('.n3d-load.is-extra')
  await expect(tag).toHaveText('Cargando nervios periféricos…', { timeout: 30_000 })
  await expect(page.locator('.n3d-load.is-main')).toBeEmpty()
  expect(await over(page, '.n3d-load.is-extra')).toEqual([])
  await shot(page, 'carga-nervios')
  go()
  await expect(tag).toBeEmpty({ timeout: 30_000 })
})

test('visor 3D: con el móvil ocupado, un toque en «Estructuras» abre el panel y no lo vuelve a cerrar', async ({ page }) => {
  await openApp(page)
  await loadExample(page, 'left_mca')
  await localize(page)
  await expect(page.locator('.n3d[data-loading]')).toHaveCount(0, { timeout: 60_000 })
  // the page is busy for 1.2 s right after the finger is lifted: the click of that same tap arrives late
  await page.evaluate(() => document.addEventListener('touchend', () => { const t = performance.now(); while (performance.now() - t < 1200) { /* busy */ } }, { once: true, capture: true }))
  await vbtn(page, 'Estructuras').tap()
  await page.waitForTimeout(600)
  await expect(page.locator('.nl-vpanel')).toBeVisible()
})
