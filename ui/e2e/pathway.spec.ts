import { expect, resultCard, shot, technicalLeaks, test, waitForCanvas, type Page } from './fixtures'

// 0.4.0 «Vía completa»: from one structure to the whole pathway — the layers it crosses are shown, it is isolated (the rest
// goes faint), a line is drawn through it and the inspector offers a station-by-station tour. Corticospinal: cortex →
// corona radiata → posterior limb → brainstem → pyramidal decussation → opposite lateral column (6 stations).

async function openCase(page: Page, id: string) {
  await page.goto(`./?example=${id}&localize=1`, { waitUntil: 'networkidle' })
  await expect(resultCard(page)).toBeVisible({ timeout: 30_000 })
  await waitForCanvas(page)
}

test('vía completa: aislada, trazada y con recorrido estación a estación', async ({ page }) => {
  test.slow()   // whole-neuraxis WebGL (cortex + deep + brainstem + cord) is slow on CI software rendering
  await openCase(page, 'lacunar_pure_motor_right')
  await page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]').tap()
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  await page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Buscar estructura"]').tap()
  const panel = page.locator('.nl-vpanel')
  // Software WebGL can starve the main thread on CI for well over the default 15 s: wait for the panel explicitly.
  const find = panel.locator('.nl-vfind input')
  await expect(find).toBeVisible({ timeout: 60_000 })
  await find.fill('motora primaria', { timeout: 30_000 })
  await panel.locator('.nl-vfind-list button').first().tap()
  const insp = page.locator('.nl-vinsp')
  await expect(insp).toBeVisible()
  await insp.locator('button[data-pathway="corticospinal"]').tap()
  const tour = insp.locator('.nl-vtour')
  await expect(tour).toBeVisible()
  await expect(tour).toContainText('Estación 1 de 6')
  await expect(insp.locator('button[aria-pressed="true"]', { hasText: 'Aislar' })).toBeVisible()
  await page.waitForTimeout(1500)   // camera animation + spinal layer load
  await shot(page, 'path-01-via-completa')
  for (let i = 2; i <= 6; i++) {
    await tour.locator('button[aria-label="Estación siguiente"]').tap()
    await expect(tour).toContainText(`Estación ${i} de 6`)
  }
  await expect(tour).toContainText('Corticoespinal lateral C1–S2')
  await page.waitForTimeout(1200)
  await shot(page, 'path-02-medula')
  expect(await technicalLeaks(page)).toEqual([])
})
