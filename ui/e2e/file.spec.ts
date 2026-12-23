import { expect, inputBtn, openApp, test } from './fixtures'
import { readFileSync } from 'node:fs'

test('guardar en un archivo, recargar y abrirlo devuelve la evolución (UI-F-21)', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Casos de ejemplo').tap()
  await page.locator('[data-series="left_frontal_progressive"]').tap()
  await expect(page.locator('[data-evolution]')).toBeVisible()
  const menu = () => page.locator('.nl-menu > button').tap()
  await menu()
  const wait = page.waitForEvent('download')
  await page.locator('[data-file="save"]').tap()
  const dl = await wait, buffer = readFileSync(await dl.path())
  expect(dl.suggestedFilename()).toBe('neurospot 2026-06-12.json')
  await openApp(page)
  await expect(page.locator('[data-evolution]')).toHaveCount(0)
  await page.locator('[data-file="input"]').setInputFiles({ name: 'otro.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.locator('.nl-toast')).toContainText('no es una exploración guardada')
  await page.locator('[data-file="input"]').setInputFiles({ name: dl.suggestedFilename(), mimeType: 'application/json', buffer })
  await expect(page.locator('.nl-tl-flag.is-active')).toHaveAttribute('data-date', '2026-06-12')
  await expect(page.locator('.nl-evo-counts')).toContainText('3 empeoran')
})
