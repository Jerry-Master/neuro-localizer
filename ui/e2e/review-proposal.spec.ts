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
