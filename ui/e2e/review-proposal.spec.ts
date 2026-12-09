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
