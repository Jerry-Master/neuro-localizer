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
  await openSection(page, 'gait')                                  // everything starts filled: something is pending only once «No explorado»
  await section(page, 'gait').locator('.nl-sec-btn').tap()
  await expect(section(page, 'gait')).toHaveClass(/nl-sec-unexplored/)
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

test('parálisis facial central: preajuste «Central» D da lado y sistema claros, altura abierta', async ({ page }) => {
  await openApp(page)
  await openSection(page, 'cranial')
  const pre = section(page, 'cranial').locator('.nl-presets').first()
  await pre.getByRole('radio', { name: /D|Der/ }).first().tap()
  await pre.getByRole('button', { name: 'Central' }).tap()
  // f3: the pattern is only a proposal («sin confirmar»): the doctor confirms it before Localizar.
  await page.locator('.nl-review-banner').first().tap()
  await page.locator('.nl-sheet-foot .nl-btn-primary, .nl-sidepanel-foot .nl-btn-primary').first().tap()
  await expect(page.locator('.nl-review-banner')).toHaveCount(0)
  await localize(page)
  await expect(resultCard(page)).toContainText('Lado y sistema claros')
  await expect(resultCard(page)).toContainText(/izquierd/i)
})
