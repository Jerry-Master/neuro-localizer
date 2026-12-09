import { expect, openApp, openSection, section, test } from './fixtures'

// Rows with D · I · Bilateral: what one tap writes, and opening a row on a given side.

test('fila con lado: ✓ Normal confirma los dos lados cuando el otro sigue por defecto (UI-B-03)', async ({ page }) => {
  await openApp(page)
  await openSection(page, 'cranial')
  const row = section(page, 'cranial').locator('[data-ptr="/cranial_nerves/XII/atrophy/{S}"]')
  await row.scrollIntoViewIfNeeded()
  // Untouched: both sides are a default normal; the row shows D and says the other side is not confirmed.
  await expect(row.locator('.nl-side-other')).toHaveText('I: Normal sin confirmar')
  await row.locator('.nl-side').first().getByRole('button', { name: 'Normal' }).tap()
  await expect(row.locator('.nl-prefilled')).toHaveCount(0)
  await expect(row.locator('.nl-side-other')).toHaveText('I: Normal')
})

test('fila con lado: un valor alterado va solo al lado elegido y el otro sigue «sin confirmar» (UI-B-03)', async ({ page }) => {
  await openApp(page)
  await openSection(page, 'cranial')
  const row = section(page, 'cranial').locator('[data-ptr="/cranial_nerves/XII/atrophy/{S}"]')
  await row.scrollIntoViewIfNeeded()
  await row.locator('.nl-side').first().getByRole('button', { name: 'Alterado' }).tap()
  // Sides now differ: the row shows both, D abnormal and I still the default normal.
  await expect(row.locator('.nl-side')).toHaveCount(2)
  await expect(row.locator('.nl-side').nth(1).locator('.nl-prefilled')).toHaveText('Normal sin confirmar')
})
