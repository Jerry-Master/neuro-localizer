import { expect, lightViewer, shot, test } from './fixtures'
import type { Page } from '@playwright/test'

async function openRule(page: Page, id: string) {
  const search = page.locator('.rv-search input')
  if (!(await search.isVisible())) await page.locator('.rv-lv').first().tap() // phones: map → list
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
