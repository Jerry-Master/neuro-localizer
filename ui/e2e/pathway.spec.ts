import { canvasLooksRendered, expect, isTouch, lightViewer, resultCard, shot, tapAt, technicalLeaks, test, waitForCanvas, type Locator, type Page } from './fixtures'

// 0.4.0 «Vía completa»: from one structure to the whole pathway — the layers it crosses are shown, it is isolated (the rest
// goes faint), a line is drawn through it and the inspector offers a station-by-station tour. Corticospinal: cortex →
// corona radiata → posterior limb → brainstem → pyramidal decussation → opposite lateral column (6 stations).

// Software WebGL (no GPU on CI): cost grows with the pixel count, and Pixel 7 / iPhone render at DPR 2.6 / 3 (7-9× the pixels
// of DPR 1). Nothing here checks sharpness, so render at DPR 1 in every project: the whole-neuraxis scene stops starving the
// main thread (taps lost or timing out) and the test gets much faster.
test.use({ deviceScaleFactor: 1 })

/**
 * Real tap/click at the centre of `target`, without Playwright's «stable» wait. locator.tap() waits for two identical
 * animation frames, and on CI the software-WebGL scene can starve requestAnimationFrame for more than the 15 s action
 * timeout (CI run 47544019420: `locator.call: Timeout 15000ms … waiting for element to be visible, enabled and stable`
 * on «Buscar estructura»). Here visibility/position is read synchronously and we only tap when the button is really on
 * top at that point (elementFromPoint), so a covered or moving button still fails instead of being forced.
 */
async function tapOnTop(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  await target.scrollIntoViewIfNeeded()
  const hit = await target.evaluate((el) => {
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2
    const t = document.elementFromPoint(x, y)
    return { x, y, onTop: !!t && el.contains(t) }
  })
  if (!hit.onTop) throw new Error('button is covered or moving at its centre')
  await tapAt(page, hit.x, hit.y)
}

async function openCase(page: Page, id: string) {
  await lightViewer(page)
  await page.goto(`./?example=${id}&localize=1`, { waitUntil: 'networkidle' })
  await expect(resultCard(page)).toBeVisible({ timeout: 30_000 })
  await waitForCanvas(page)
}

test('vía completa: aislada, trazada y con recorrido estación a estación', async ({ page }) => {
  test.setTimeout(150_000)   // whole-neuraxis WebGL (cortex + deep + brainstem + cord) on software rendering; DPR 1 + lightViewer keep it ~20-30 s locally
  await openCase(page, 'lacunar_pure_motor_right')
  await tapOnTop(page, page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]'))
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  const search = page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Buscar estructura"]')
  const panel = page.locator('.nl-vpanel')
  const find = panel.locator('.nl-vfind input')
  // The tap right after Ampliar can land while the rail still animates / during the viewer's 500 ms «swallow the trailing
  // click» window and be dropped (seen 1 in 10 on Pixel 7). Idempotent retry: only tap while the panel is not open, so a
  // slow-but-successful first tap is never toggled closed again.
  await expect(async () => {
    if ((await search.getAttribute('aria-expanded')) !== 'true') await tapOnTop(page, search)
    await expect(find).toBeVisible({ timeout: 6000 })
  }, 'search panel opens after tapping «Buscar estructura»').toPass({ timeout: 60_000, intervals: [500, 1000, 2000] })
  await find.fill('motora primaria', { timeout: 30_000 })
  await tapOnTop(page, panel.locator('.nl-vfind-list button').first())
  const insp = page.locator('.nl-vinsp')
  await expect(insp).toBeVisible()
  await tapOnTop(page, insp.locator('button[data-pathway="corticospinal"]'))
  const tour = insp.locator('.nl-vtour')
  await expect(tour).toBeVisible()
  await expect(tour).toContainText('Estación 1 de 6')
  await expect(insp.locator('button[aria-pressed="true"]', { hasText: 'Aislar' })).toBeVisible()
  await expect.poll(() => canvasLooksRendered(page, page.locator('.nl-viewer-canvas canvas').first()), { message: 'canvas drawn after the camera move', timeout: 30_000 }).toBe(true)
  await shot(page, 'path-01-via-completa')
  // Phones walk the first 3 stations (the touch interaction is the same each time and every extra station costs seconds of
  // software-GL camera work); desktop walks all 6 and checks the last one (spinal layer).
  const last = isTouch() ? 3 : 6
  for (let i = 2; i <= last; i++) {
    await tapOnTop(page, tour.locator('button[aria-label="Estación siguiente"]'))
    await expect(tour).toContainText(`Estación ${i} de 6`)
  }
  if (last === 6) {
    await expect(tour).toContainText('Corticoespinal lateral C1–S2')
    // 3D-F-05: the floating 3D label names the station (whole tract along the cord), not its first segment
    await expect(page.locator('.n3d-anchor[role="status"] .n3d-label')).toHaveText('Corticoespinal lateral C1–S2')
  }
  await expect.poll(() => canvasLooksRendered(page, page.locator('.nl-viewer-canvas canvas').first()), { message: 'canvas drawn at the last station', timeout: 30_000 }).toBe(true)
  await shot(page, 'path-02-medula')
  expect(await technicalLeaks(page)).toEqual([])
})

// The structure search covers every structure with geometry, not only the loaded layers: in a brain case the nerve and cord
// layers are not loaded, yet «mediano» and «Onuf» must be found, and picking one shows its layer and selects it.
test('buscador: encuentra nervios y médula aunque su capa no esté cargada', async ({ page }) => {
  test.setTimeout(150_000)
  await openCase(page, 'lacunar_pure_motor_right')
  await tapOnTop(page, page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]'))
  const search = page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Buscar estructura"]')
  const panel = page.locator('.nl-vpanel'); const find = panel.locator('.nl-vfind input')
  for (const [q, name] of [['mediano', /mediano/], ['Onuf', /Onuf/]] as const) {
    await expect(async () => {
      if ((await search.getAttribute('aria-expanded')) !== 'true') await tapOnTop(page, search)
      await expect(find).toBeVisible({ timeout: 6000 })
    }).toPass({ timeout: 60_000, intervals: [500, 1000, 2000] })
    await find.fill(q, { timeout: 30_000 })
    const hit = panel.locator('.nl-vfind-list button', { hasText: name }).first()
    await expect(hit).toBeVisible()
    await tapOnTop(page, hit)
    await expect(page.locator('.nl-vinsp')).toContainText(name, { timeout: 60_000 })
  }
})
