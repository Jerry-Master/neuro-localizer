import { expect, inputBtn, localizeButton, openApp, test } from './fixtures'

/** UI-B-01: a single dictated proposal (lexicon term) is applied only by «Confirmar»; the term itself is not a button. */
test('dictado «Trömner positivo izquierdo»: el término no confirma; «Confirmar» aplica Hoffmann I', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill('Trömner positivo izquierdo')
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  const row = page.locator('.nl-review .nl-row-review').filter({ hasText: 'Trömner' })
  await expect(row).toBeVisible()
  await expect(row.locator('.nl-chip')).toHaveCount(0)
  const proposal = row.locator('.nl-rrow-proposal')
  await expect(proposal).toContainText('Hoffmann')
  // Tapping the term text does nothing: the row stays pending.
  await proposal.tap()
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'Confirmar', exact: true }).tap()
  await expect(row).toHaveCount(0)
  await page.locator('.nl-review-foot').getByRole('button', { name: 'Seguir en la exploración' }).tap()
  await expect(page.locator('.nl-review-foot')).toHaveCount(0, { timeout: 10_000 })
  await localizeButton(page).tap()
  await expect(page.locator('.nl-sheet').filter({ hasText: 'Comprobar antes de localizar' })).toContainText('Hoffmann I')
})

/** UI-B-11: in a card with several options, tapping the selected one keeps it; only «Confirmar» applies. UI-B-09: the
 *  closing line counts only what this review added (not the default normals). */
test('dictado «midriasis derecha»: pulsar el chip ya marcado no borra el hallazgo; «Confirmar» lo aplica y cuenta 1', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill('midriasis derecha')
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  const card = page.locator('.nl-review .nl-row-unconfirmed').filter({ hasText: /pupilar/i })
  await expect(card).toBeVisible()
  const on = card.locator('.nl-seg-btn.is-on')
  await expect(on).toHaveText('Midriasis')
  await on.tap()
  await expect(card).toBeVisible()
  await expect(card.locator('.nl-seg-btn.is-on')).toHaveText('Midriasis')
  // ✗ again does not clear it either; changing the value keeps the card until «Confirmar».
  await card.getByRole('button', { name: 'Alterado' }).tap()
  await expect(card).toBeVisible()
  await card.locator('.nl-seg-btn', { hasText: 'Miosis' }).tap()
  await expect(card).toBeVisible()
  await expect(card.locator('.nl-seg-btn.is-on')).toHaveText('Miosis')
  await card.getByRole('button', { name: 'Confirmar', exact: true }).tap()
  await expect(card).toHaveCount(0)
  await expect(page.locator('.nl-review')).toContainText('1 hallazgo añadido')
})

// UI-B-28
test('hemiparesia y Babinski se confirman por separado y el grado se puede corregir', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill('hemiparesia derecha, Babinski izquierdo')
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  const grade = page.locator('.nl-review .nl-row-review')
  const plantar = page.locator('.nl-review .nl-row-unconfirmed')
  const confirm = { name: 'Confirmar', exact: true }
  await expect(plantar.getByRole('button', confirm)).toBeEnabled()
  const apply = grade.getByRole('button', confirm)
  await expect(apply).toBeDisabled()
  for (const value of ['2/5', '2/5', '4/5']) {
    await grade.getByRole('button', { name: value, exact: true }).tap()
    await expect(grade.locator('[aria-pressed=true]')).toHaveText(value)
    await expect(page.getByText('Hallazgo confirmado', { exact: true })).toHaveCount(0)
  }
  await apply.tap()
  await expect(grade).toHaveCount(0)
  await plantar.getByRole('button', confirm).tap()
  await expect(page.locator('.nl-review')).toContainText('13 hallazgos añadidos')
})

test('las selecciones de lado y tipo son independientes y se pueden descartar', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill('Babinski, diplopía')
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  const rows = page.locator('.nl-review .nl-row-review')
  await expect(rows).toHaveCount(2)
  await expect(rows.getByRole('button', { name: 'Confirmar', exact: true })).toHaveCount(2)
  await rows.first().locator('.nl-chip').first().tap()
  await expect(rows.last().getByRole('button', { name: 'Confirmar', exact: true })).toBeDisabled()
  await rows.last().locator('.nl-chip').last().tap()
  await rows.first().getByRole('button', { name: 'Descartar' }).tap()
  await expect(rows.locator('.nl-chip').last()).toHaveAttribute('aria-pressed', 'true')
  await rows.getByRole('button', { name: 'Descartar' }).tap()
  await expect(page.locator('.nl-review')).toContainText('No se ha añadido ningún hallazgo')
})

test('una opción sin datos avisa antes de cerrar y no anuncia un hallazgo confirmado', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill('anisocoria')
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  const row = page.locator('.nl-review .nl-row-review')
  await row.getByRole('button', { name: 'La derecha' }).tap()
  await expect(row.getByRole('status')).toContainText('sin añadir datos')
  await row.getByRole('button', { name: 'Confirmar', exact: true }).tap()
  await expect(page.locator('.nl-review')).toContainText('No se ha añadido ningún hallazgo')
  await expect(page.getByText('Hallazgo confirmado', { exact: true })).toHaveCount(0)
})
