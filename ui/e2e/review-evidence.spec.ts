import { expect, horizontalOverflow, lightViewer, shot, smallTapTargets, test } from './fixtures'
import type { Page } from '@playwright/test'

async function openRule(page: Page, id: string) {
  const search = page.locator('.rv-search input')
  if (!(await search.isVisible())) await page.locator('.rv-mtools').getByRole('button', { name: 'Buscar regla' }).tap()   // phones: the search is in the header
  await search.fill(id)
  await page.locator('.rv-row', { hasText: id }).first().tap()
  const ev = page.locator('.rv-detail .rv-ev')
  await expect(ev).toBeVisible()
  return ev
}

test('revisión: bloque «Evidencia» con veredicto, fuente y página, o «Sin evidencia todavía»', async ({ page }) => {
  test.slow()
  // The review page draws the whole neuraxis in 3D; on software WebGL the full meshes keep the worker's browser busy
  // after the test and starve the next spec (CI pixel7: review-proposal timed out on «Dictar»). Same light mode as v3.spec.
  await lightViewer(page)
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  let ev = await openRule(page, 'LOC-BS-031')
  await expect(ev.locator('.rv-evv')).toHaveText('Confirmada')
  await expect(ev.locator('.rv-evref').first()).toContainText('Blumenfeld')
  await expect(ev.locator('.rv-evref').first()).toContainText('p. 658-659')
  await expect(ev.locator('blockquote').first()).toBeVisible()
  const box = await ev.boundingBox(), vp = page.viewportSize()!
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1) // no horizontal overflow on phones
  await ev.scrollIntoViewIfNeeded()
  await shot(page, 'review-evidence-supported')
  if (await page.locator('.rv-mback').isVisible()) await page.locator('.rv-mback').tap()
  ev = await openRule(page, 'LOC-BS-041')
  await expect(ev.locator('.rv-evv')).toHaveText('Parcial')
  if (await page.locator('.rv-mback').isVisible()) await page.locator('.rv-mback').tap()
  ev = await openRule(page, 'LOC-BS-023')
  await expect(ev.locator('.rv-evv')).toHaveText('Corregida')
  if (await page.locator('.rv-mback').isVisible()) await page.locator('.rv-mback').tap()
  ev = await openRule(page, 'LOC-CRS-099')
  await expect(ev.locator('.rv-evv')).toHaveText('Sin evidencia todavía')
})

test('revisión en móvil: mapa y lista juntos, detalle con el veredicto fijo y vuelta a la misma regla (UI-F-12)', async ({ page }) => {
  test.skip(await page.evaluate(() => window.innerWidth >= 1100), 'phone layout')
  await lightViewer(page)
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  await expect(page.locator('.rv-lv').first()).toBeVisible()
  await expect(page.locator('.rv-row').first()).toBeVisible()
  expect((await page.locator('.rv-top').boundingBox())!.height).toBeLessThan(120)
  expect((await page.locator('.rv-3d canvas, .rv-3d .nl-viewer-canvas').first().boundingBox())!.height).toBeGreaterThan(120)
  await expect(page.locator('.rv-row').first()).toBeInViewport({ ratio: 1 })   // a whole rule on the first screen, not only the map
  // the shortest phones too, with the «approximate drawing» notice on (Safari leaves 659 px on an iPhone 15)
  const size = page.viewportSize()!
  for (const s of [{ width: 390, height: 659 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(s)
    await expect(page.locator('.rv-row').first(), `${s.width}×${s.height}`).toBeInViewport({ ratio: 1 })
  }
  await page.setViewportSize(size)
  expect(await smallTapTargets(page)).toEqual([])
  await shot(page, 'review-movil-mapa')
  await page.locator('.rv-lv').filter({ hasText: 'Médula' }).tap()
  await expect(page.locator('.rv-col-list .rv-h1')).toContainText(/Médula/i)
  // the level's name and its first rule are in view, below the sticky header (it covers neither)
  const headBottom = (await page.locator('.rv-top').boundingBox())!
  await expect.poll(async () => (await page.locator('.rv-col-list .rv-h1').boundingBox())!.y - headBottom.height).toBeGreaterThanOrEqual(0)
  await expect(page.locator('.rv-row').first()).toBeInViewport({ ratio: 1 })
  const row = page.locator('.rv-row').nth(4), id = await row.locator('.rv-mono').first().textContent()
  await row.tap()
  await expect(page.locator('.rv-mback')).toContainText(id!)
  const v = (await page.locator('.rv-verdict').boundingBox())!, vp = page.viewportSize()!
  expect(Math.abs(v.y + v.height - vp.height)).toBeLessThan(2)
  expect((await horizontalOverflow(page)).over).toBe(false)
  await page.locator('.rv-vbtn.n').tap()
  expect(await smallTapTargets(page)).toEqual([])
  await shot(page, 'review-movil-detalle')
  await page.locator('.rv-mback').tap()
  await expect(page.locator('.rv-row').filter({ hasText: id! }).locator('.rv-sq')).toHaveAttribute('aria-label', 'Conforme')
  await expect(page.locator('.rv-row').filter({ hasText: id! })).toBeInViewport()
})

test('revisión en móvil: el menú «…» se cierra solo, «Siguiente pendiente» abre la regla y cambiar de familia empieza arriba', async ({ page }) => {
  test.skip(await page.evaluate(() => window.innerWidth >= 1100), 'phone layout')
  await lightViewer(page)
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  const menu = page.getByRole('button', { name: 'Caso de prueba, progreso y exportar' }), sel = page.locator('.rv-case select')
  await menu.tap(); await expect(sel).toBeVisible()
  expect(await smallTapTargets(page, '.rv-top')).toEqual([])
  await page.keyboard.press('Escape'); await expect(sel).toBeHidden()
  await menu.tap(); await page.locator('.rv-lv').first().tap(); await expect(sel).toBeHidden()
  await menu.tap(); await sel.selectOption('wallenberg_right'); await expect(sel).toBeHidden()
  await page.locator('.rv-next').scrollIntoViewIfNeeded()
  await page.locator('.rv-next').tap()
  await expect(page.locator('.rv-verdict')).toBeVisible()
  await page.locator('.rv-mback').tap()
  await page.locator('.rv-next').scrollIntoViewIfNeeded()
  await page.locator('.rv-tabs .rv-tg').nth(1).tap()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
})

test('revisión en un portátil (1280×800): el 3D muestra todos sus botones y los tres veredictos caben', async ({ page }) => {
  test.skip(await page.evaluate(() => window.innerWidth < 1100), 'desktop layout')
  await page.setViewportSize({ width: 1280, height: 800 })
  await lightViewer(page)
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  await expect(page.locator('.rv-vbtn')).toHaveCount(3)
  const canvas = (await page.locator('.rv-3d .nl-viewer-canvas').boundingBox())!, last = (await page.locator('.rv-3d .nl-vctl .nl-vbtn').last().boundingBox())!
  expect(last.y + last.height).toBeLessThanOrEqual(canvas.y + canvas.height)
  const col = (await page.locator('.rv-col-detail').boundingBox())!
  for (const b of await page.locator('.rv-vbtn').all()) {
    const x = (await b.boundingBox())!
    expect(x.x + x.width).toBeLessThanOrEqual(col.x + col.width)
    expect(await b.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  }
})
