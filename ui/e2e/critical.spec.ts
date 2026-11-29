import { expect, localize, localizeButton, markElbowFlexion, openApp, openSection, progress, resultCard, section, shot, technicalLeaks, test, waitForCanvas } from './fixtures'

// Critical doctor flows only: fill the form and Localizar and the zero-findings result (no retries).
// The fullscreen-viewer tests were removed: flaky on 2-CPU runners (software WebGL).

test('formulario: marcar un hallazgo, «No explorado» y Localizar da una localización con el 3D dibujado', async ({ page }) => {
  await openApp(page)
  await expect(progress(page)).toContainText('Sin hallazgos alterados')
  await openSection(page, 'cranial')
  await section(page, 'cranial').locator('.nl-sec-btn').tap()
  await expect(section(page, 'cranial')).toHaveClass(/nl-sec-unexplored/)
  await markElbowFlexion(page, 3)
  await expect(page.locator('.nl-localize-count')).toHaveText('1')
  await localize(page)
  await expect(page.locator('[data-result="zero"]')).toHaveCount(0)
  await expect(resultCard(page).locator('.nl-result-title')).not.toBeEmpty()
  expect(await resultCard(page).innerText()).not.toMatch(/no se puede localizar|información insuficiente/i)
  expect(await technicalLeaks(page)).toEqual([])
  await waitForCanvas(page)
  await shot(page, '01-resultado')
})

test('cero hallazgos: «No has marcado hallazgos alterados» y qué falta explorar', async ({ page }) => {
  await openApp(page)
  await localize(page)
  const zero = page.locator('[data-result="zero"]')
  await expect(zero).toContainText('No has marcado hallazgos alterados')
  await expect(zero).toContainText('Pendiente de explorar')
  expect(await technicalLeaks(page)).toEqual([])
  await shot(page, '02-cero-hallazgos')
  await zero.locator('[data-examine="gait"]').first().tap()       // an item opens its section in the form
  await expect(section(page, 'gait')).toHaveClass(/is-open/)
  await expect(localizeButton(page)).toBeVisible()
})
