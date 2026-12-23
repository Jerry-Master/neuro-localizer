import { expect, inputBtn, openApp, openSection, section, shot, smallTapTargets, test } from './fixtures'

// UI-F-10: the steps that made a doctor go back, scroll up or hit a dead end.
test('del final de un apartado se pasa al siguiente por su nombre', async ({ page }) => {
  await openApp(page)
  await openSection(page, 'reflexes')
  await page.locator('[data-step="next"]').tap()
  await expect(section(page, 'sensory')).toHaveClass(/is-open/)
  await expect(section(page, 'sensory').locator('.nl-section-toggle')).toBeInViewport()
  await page.locator('[data-step="prev"]').tap()
  await expect(section(page, 'reflexes')).toHaveClass(/is-open/)
  expect(await smallTapTargets(page, '.nl-steps')).toEqual([])
})

test('dictado sin grupo muscular: «Completar» abre la hoja con lo ya dicho y la pregunta desaparece al contestarla', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('Fuerza 3/5 en mano derecha. Hipoestesia en hemicuerpo derecho.')
  await page.locator('.nl-sheet .nl-sheet-foot button').first().tap()
  await page.locator('[data-where="weakness"]').tap()
  const sheet = page.locator('[data-builder="weakness"]')
  await expect(sheet.locator('[data-choice="hand"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.locator('[data-choice="side-R"]')).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.locator('[data-choice="grade-3"]')).toHaveAttribute('aria-checked', 'true')
  await sheet.locator('.nl-btn-primary').tap()
  await expect(page.locator('[data-where="weakness"]')).toHaveCount(0)
  await expect(page.locator('.nl-review-foot .nl-btn-primary')).toContainText('Confirmar 3 hallazgos')
  await shot(page, 'nav-01-completar')
  await page.locator('[data-where="sensory"]').tap()
  await expect(section(page, 'sensory')).toHaveClass(/is-open/)
  await page.locator('.nl-localize').first().tap()
  await expect(page.locator('.nl-sheet')).toContainText('1 dato dictado sin completar')
})

test('evolución: siempre hay vuelta a la exploración', async ({ page }) => {
  await openApp(page)
  await page.locator('[data-evo="open"]').first().tap()
  await page.locator('[data-evo="to-form"]').tap()
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
})
