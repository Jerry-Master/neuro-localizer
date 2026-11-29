import { expect, markElbowFlexion, localize, openApp, resultCard, shot, technicalLeaks, test, waitForCanvas, type Page } from './fixtures'

// v3 journeys (multi-lesion result, decision graph, certainty ladder, next exam, 3D inspector / separate / slice, rule review).
// Same guards as critical.spec.ts: any console error, page error or HTTP >= 400 fails the test (fixtures.ts), and no screen
// may show identifiers, pointers or rule codes (technicalLeaks) — except the rule review page, which is for rule auditing.

async function openCase(page: Page, id: string) {
  await page.goto(`./?example=${id}&localize=1`, { waitUntil: 'networkidle' })
  await expect(resultCard(page)).toBeVisible({ timeout: 30_000 })
  await waitForCanvas(page)
}
const ampliar = (page: Page) => page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]')

test('varias lesiones: dos localizaciones en sitios distintos, una ficha por lesión y saltos en el 3D', async ({ page }) => {
  await openCase(page, 'wallenberg_right__peroneal_left')
  const mf = page.locator('[data-result="multifocal"]')
  await expect(mf).toBeVisible()
  await expect(mf.locator('.nl-mf-item')).toHaveCount(2)
  await expect(resultCard(page).locator('.nl-result-title')).toContainText('2 lesiones')
  const chips = page.locator('.nl-viewer:not(.is-full) .nl-vlesion-chip')
  await expect(chips).toHaveCount(2)
  await chips.nth(1).tap()
  await page.waitForTimeout(800)
  await waitForCanvas(page)
  expect(await technicalLeaks(page)).toEqual([])
  await shot(page, 'v3-01-multifocal')
})

test('cómo se ha llegado: grafo hallazgos → signos → localizaciones → resultado, con detalle y «¿por qué no?»', async ({ page }) => {
  await openCase(page, 'wallenberg_right')
  await page.getByRole('button', { name: 'Grafo de síntomas' }).tap()      // Cota: opens as a sheet from the result
  const g = page.locator('.nl-graph')
  await expect(g).toBeVisible()
  await expect(g.locator('.nl-graph-col')).toHaveCount(4)
  await expect(g.locator('.nl-gnode-abn').first()).toBeVisible()
  await expect(g.locator('.nl-gnode-hyp-main')).toHaveCount(1)
  await expect(g.locator('.nl-graph-detail')).toBeVisible()        // the main localization is preselected
  await g.locator('.nl-gnode-hyp').first().tap()
  await expect(g.locator('.nl-graph-detail h4')).not.toBeEmpty()
  await expect(g.locator('.nl-whynot')).toBeVisible()
  expect(await technicalLeaks(page)).toEqual([])
  await shot(page, 'v3-02-grafo')
  await page.keyboard.press('Escape')
  await expect(g).toHaveCount(0)
  await expect(resultCard(page)).toBeVisible()
})

test('qué es seguro y siguiente exploración: escalera de certeza y sugerencias sin jerga', async ({ page }) => {
  await openApp(page)
  await markElbowFlexion(page, 3)
  await localize(page)
  await expect(resultCard(page).locator('.nl-ladder')).toBeVisible()
  await expect(resultCard(page).locator('.nl-ladder-step').first()).toBeVisible()
  // next exam is computed after the result paints: either suggestions or nothing, never a stuck spinner
  await expect(resultCard(page).locator('.nl-next [role="status"]')).toHaveCount(0, { timeout: 20_000 })
  expect(await technicalLeaks(page)).toEqual([])
  await waitForCanvas(page)
  await expect(page.locator('.nl-viewer-note')).toHaveCount(0)       // roots/nerves now have a 3D model
  await shot(page, 'v3-03-escalera')
})

test('visor 3D: buscar una estructura, ficha clínica, separar estructuras y corte, y volver', async ({ page }) => {
  await openCase(page, 'common_peroneal_left')
  await ampliar(page).tap()
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  // Cerrar must be reachable: nothing (e.g. the icon rail) may cover it, and it keeps a ≥ 44 px target
  const closeHit = await page.locator('.nl-viewer.is-full .nl-vclose').evaluate((el) => {
    const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return { top: !!t && el.contains(t), min: Math.min(r.width, r.height) }
  })
  expect(closeHit.top, 'Cerrar covered by another control').toBe(true)
  expect(closeHit.min).toBeGreaterThanOrEqual(44)
  await page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Buscar estructura"]').tap()   // Cota: icon rail, one tab per tool
  const panel = page.locator('.nl-vpanel')
  await expect(panel).toBeVisible()
  await panel.locator('.nl-vfind input').fill('peroneo común')
  await panel.locator('.nl-vfind-list button').first().tap()
  const insp = page.locator('.nl-vinsp')
  await expect(insp).toBeVisible()
  await expect(insp.locator('.nl-vinsp-role')).toContainText('Localización más compatible')
  await expect(insp).toContainText('Esquema')
  expect(await technicalLeaks(page)).toEqual([])
  await shot(page, 'v3-04-ficha')
  await page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Corte"]').tap()
  await expect(panel).toBeVisible()
  await panel.locator('.nl-vrange input').first().fill('0.6')
  await panel.locator('.nl-vseg button', { hasText: 'Axial' }).tap()
  await expect(panel.locator('.nl-vseg button', { hasText: 'Axial' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')                                  // first Esc closes the panel
  await expect(panel).toHaveCount(0)
  await page.locator('.nl-viewer.is-full .nl-vclose').tap()
  await expect(page.locator('.nl-viewer.is-full')).toHaveCount(0)
  await expect(resultCard(page)).toBeVisible()
})

test('revisión clínica de las reglas: árbol de cada regla, prueba con un caso y veredicto guardado', async ({ page }) => {
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  await expect(page.locator('.rv-card').first()).toBeVisible()
  expect(await page.locator('.rv-card').count()).toBeGreaterThan(20)
  await page.locator('.rv-check input').check()
  expect(await page.locator('.rv-card').count()).toBeGreaterThan(50)
  await page.locator('.rv-case select').selectOption('wallenberg_right')
  await expect(page.locator('.rv-card.is-fired').first()).toBeVisible()
  const card = page.locator('.rv-card.is-fired').first()
  await card.locator('.rv-node.is-true').first().scrollIntoViewIfNeeded()
  await card.locator('.rv-verdict', { hasText: 'Conforme' }).tap()
  await card.locator('textarea').fill('ok e2e')
  const id = await card.getAttribute('id')
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator(`[id="${id}"] .rv-verdict.is-on`)).toHaveText('Conforme')
  await expect(page.locator('.rv-progress b')).toHaveText('1')
  await shot(page, 'v3-05-revision')
})
