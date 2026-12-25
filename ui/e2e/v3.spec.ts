import { expect, lightViewer, markElbowFlexion, localize, openApp, resultCard, shot, technicalLeaks, test, waitForCanvas, type Page } from './fixtures'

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

test('grafo de un caso cortical: cada hallazgo va a su giro y el giro a la localización', async ({ page }) => {
  await openCase(page, 'left_mca')
  await page.getByRole('button', { name: 'Grafo de síntomas' }).tap()
  const g = page.locator('.nl-graph')
  await expect(g.locator('.nl-graph-col')).toHaveCount(5)
  await expect(g.locator('[data-col="gyri"] .nl-gnode').first()).toBeVisible()
  await g.locator('.nl-gnode-gyrus', { hasText: /precentral \(cara\)/ }).tap()
  await expect(g.locator('.nl-gnode-abn:not(.is-dim)')).toHaveCount(1)      // only the face lights up
  await expect(g.locator('.nl-gnode-hyp-main:not(.is-dim)')).toHaveCount(1)
  await g.locator('.nl-gnode-hyp-main').tap()
  await expect(g.locator('.nl-graph-detail [data-gyrus]').first()).toBeVisible()
  expect(await technicalLeaks(page)).toEqual([])
  await shot(page, 'v3-02b-grafo-giros')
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
  await expect(insp.locator('[data-fidelity="schematic"]')).toContainText('Esquema')   // registry fidelity, not ID regex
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

test('revisión clínica de las reglas: tres familias, prueba con un caso, árbol con ✓/✗ y veredicto guardado', async ({ page }) => {
  await lightViewer(page)
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  // three families (localization · derived signs · discriminators), each with its own count
  await expect(page.locator('.rv-tabs .rv-tg')).toHaveCount(3)
  const tryCase = async () => {   // phones: the test case lives under «…»
    const sel = page.locator('.rv-case select')
    if (!(await sel.isVisible())) await page.getByRole('button', { name: 'Caso de prueba, progreso y exportar' }).tap()
    await sel.selectOption('wallenberg_right')
  }
  await tryCase()
  await expect(page.locator('.rv-tabfire').first()).toBeVisible()
  // the level map marks how many rules fire with the case; open that level (phones: map → list → detail)
  await page.locator('.rv-lv').filter({ has: page.locator('.rv-badge') }).first().tap()
  const fired = page.locator('.rv-row').filter({ has: page.locator('.rv-fired') }).first()
  await expect(fired).toBeVisible()
  const title = (await fired.locator('.rv-rowmain b').textContent())!
  await fired.tap()
  const detail = page.locator('.rv-detail').filter({ has: page.locator('.rv-verdict') })
  await expect(detail.locator('.rv-fired-chip')).toBeVisible()
  await expect(detail.locator('.rv-tree')).toBeVisible()
  await detail.locator('.rv-vbtn', { hasText: 'Conforme' }).tap()
  await detail.locator('textarea').fill('ok e2e')
  await expect(page.locator('.rv-progress b')).toHaveText('1')
  await shot(page, 'v3-05-revision')
  // the verdict is kept in this browser
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('.rv-progress b')).toHaveText('1')
  if (!(await page.locator('.rv-row', { hasText: title }).first().isVisible())) {
    await tryCase()
    await page.locator('.rv-lv').filter({ has: page.locator('.rv-badge') }).first().tap()
  }
  await page.locator('.rv-row', { hasText: title }).first().tap()
  await expect(page.locator('.rv-vbtn.is-on')).toContainText('Conforme')
})

test('dibujo aproximado: el visor dice qué se pinta en lugar de la estructura, también a pantalla completa (3D-B-02)', async ({ page }) => {
  await openCase(page, 'central_cord')
  await expect(page.locator('.nl-viewer-caption [data-approx]')).toContainText(/Comisura blanca anterior.*: dibujo aproximado, se pinta «/)
  await ampliar(page).tap()
  await expect(page.locator('.nl-viewer.is-full .nl-vapprox')).toBeVisible()
})

test('síndrome de Wallenberg: los núcleos vestibulares del bulbo tienen dibujo propio y no hay aviso', async ({ page }) => {
  await openCase(page, 'wallenberg_right')
  await expect(page.locator('.nl-viewer-caption strong')).not.toBeEmpty()
  await expect(page.locator('[data-approx]')).toHaveCount(0)
})

test('cabecera del resultado: «Localización propuesta», afectado y respetado, y las letras coinciden con la matriz (UI-F-22, UI-F-17)', async ({ page }) => {
  await openCase(page, 'lacunar_pure_motor_right')
  await expect(resultCard(page).locator('.nl-result-lead')).toHaveText(/Localización propuesta · \d+ %/i)
  await expect(page.locator('[data-affected="lesion"] li').first()).toBeVisible()
  await expect(page.locator('[data-affected="spared"] li')).toHaveCount(1)
  const said = await page.locator('.nl-evsent > span').evaluateAll((xs) => xs.map((x) => [x.querySelector('.nl-let')!.textContent, x.querySelector('b')!.textContent]))
  await page.getByRole('button', { name: /Matriz de evidencia/i }).tap()
  const rows = page.locator('.nl-mx-label')
  await expect(rows.first()).toBeVisible()
  const lettered = await rows.evaluateAll((xs) => xs.map((x) => x.querySelector('.nl-let')?.textContent ?? '').filter(Boolean))
  expect(lettered.length).toBeGreaterThan(0)
  for (const x of lettered) expect(said.map((y) => y[0])).toContain(x)
  expect(await technicalLeaks(page)).toEqual([])
})
