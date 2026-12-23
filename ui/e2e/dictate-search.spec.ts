import type { Page } from '@playwright/test'
import { expect, horizontalOverflow, inputBtn, openApp, shot, smallTapTargets, test } from './fixtures'

// Dictation over the course (UI-F-20) and the sheet that asks where, on which side and how much (UI-F-15).
const evo = (page: Page, name: string) => page.locator(`[data-evo="${name}"]`)
const process = (page: Page) => page.locator('.nl-sheet .nl-sheet-foot button').first()

test('buscador: «debilidad izquierda» pregunta dónde y cuánto, y propone los campos', async ({ page }) => {
  await openApp(page)
  await page.locator('.nl-search-input').fill('debilidad izquierda')
  await page.locator('.nl-search-hit').first().tap()
  const sheet = page.locator('[data-builder="weakness"]'), apply = sheet.locator('.nl-btn-primary')
  await expect(sheet.locator('[data-choice="side-L"]')).toHaveAttribute('aria-checked', 'true')
  await expect(apply).toBeDisabled()
  await sheet.locator('[data-choice="foot"]').tap()
  await expect(apply).toBeDisabled()
  await sheet.locator('[data-choice="grade-3"]').tap()
  await expect(sheet.locator('.nl-syndrome-items')).toBeVisible()
  expect(await smallTapTargets(page, '.nl-sheet')).toEqual([])
  await shot(page, 'bus-01-debilidad')
  await apply.tap()
  // review: a side panel on desktop, a sheet on the phone
  const review = page.locator('.nl-sidepanel, .nl-sheet')
  await expect(review).toContainText('Dorsiflexión de tobillo')
  await expect(review.getByRole('radiogroup', { name: 'Dorsiflexión de tobillo' }).getByRole('radio', { name: '3', exact: true })).toBeChecked()
})

test('evolución: dictar con «a los cinco días» crea la fecha; lo que no se puede calcular bloquea hasta descartarlo', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Casos de ejemplo').tap()
  await page.locator('[data-series="cord_shock_to_spastic"]').tap()
  await evo(page, 'dictate').tap()
  const text = page.locator('.nl-sheet textarea')
  await text.fill('a los cinco días fuerza 2/5 en cuádriceps derecho')
  await expect(page.locator('[data-when]')).toContainText('19 mar 2026')
  await expect(page.locator('[data-when]')).toContainText('fecha nueva')
  expect((await horizontalOverflow(page)).over).toBe(false)
  await shot(page, 'evo-08-dictar')
  await process(page).tap()
  await expect(page.locator('.nl-sheet')).toContainText('Extensión de rodilla')
  await page.locator('.nl-sheet-head .nl-icon-btn').last().tap()
  await expect(page.locator('.nl-tl-flag.is-active')).toHaveAttribute('data-date', '2026-03-19')
  await expect(page.locator('[data-review-date="2026-03-19"]')).toBeVisible()
  // onset with only a month: the date cannot be worked out
  await inputBtnBack(page)
  await page.locator('[data-series="left_frontal_progressive"]').tap()
  await evo(page, 'dictate').tap()
  await text.fill('a los cinco días fuerza 2/5 en cuádriceps derecho')
  await expect(page.locator('[data-when] .is-bad')).toBeVisible()
  await expect(process(page)).toBeDisabled()
  await page.locator('[data-when] .nl-evo-act').tap()
  await expect(process(page)).toBeEnabled()
})
async function inputBtnBack(page: Page) { await openApp(page); await inputBtn(page, 'Casos de ejemplo').tap() }
