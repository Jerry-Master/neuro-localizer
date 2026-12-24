import { expect, inputBtn, localize, openApp, openSection, shot, test, type Page } from './fixtures'

/** Boxes marked with a coloured bar on one side only: a thick left border (or inset shadow) with none on the others. */
const sideBars = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('body *')).filter((e) => {
  const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 16) return false
  const c = getComputedStyle(e), w = (k: string) => parseFloat(c.getPropertyValue(`border-${k}-width`)) || 0
  const seen = (x: string) => !/transparent|, 0\)$/.test(x)
  const border = w('left') >= 2 && w('right') === 0 && w('top') === 0 && seen(c.borderLeftColor) && c.borderLeftStyle !== 'none'
  return border || /inset/.test(c.boxShadow) && /(^|\s)[2-9]px 0px 0px 0px inset/.test(c.boxShadow)
}).map((e) => e.className || e.tagName).filter((k) => !/nl-row-child|nl-tl-onset/.test(String(k))))   // an indent guide and a mark on the time axis, not boxes

test('lo destacado no lleva barra lateral: formulario, revisión del dictado, evolución, resultado y grafo', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('Fuerza 3 de 5 en flexión de codo derecho. Babinski derecho. Lasègue positivo derecho.')
  await page.getByRole('button', { name: 'Revisar lo dictado' }).tap()
  await page.getByRole('button', { name: 'Ver texto original' }).first().tap()
  expect(await sideBars(page)).toEqual([])
  await shot(page, 'destacado-revisar')
  await page.locator('.nl-review-foot .nl-btn-primary').tap()
  await openSection(page, 'motor')
  await expect(page.locator('.nl-row-severe .nl-row-label').first()).toHaveText('Flexión de codo')
  expect(await sideBars(page)).toEqual([])
  await page.locator('.nl-row-severe').first().scrollIntoViewIfNeeded()
  await shot(page, 'destacado-formulario')
  await localize(page)
  await expect(page.locator('.nl-noted h3')).toBeVisible()
  expect(await sideBars(page)).toEqual([])
  await page.locator('.nl-affected').scrollIntoViewIfNeeded()
  await shot(page, 'destacado-resultado')
  await page.getByRole('button', { name: /Grafo de síntomas/i }).tap()
  await expect(page.locator('.nl-gnode').first()).toBeVisible()
  expect(await sideBars(page)).toEqual([])
  await shot(page, 'destacado-grafo')
})

test('evolución: el símbolo y la palabra van en la misma etiqueta, y la fecha que no se entiende se destaca sola', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Casos de ejemplo').tap()
  await page.locator('[data-series="left_frontal_progressive"]').tap()
  const tag = page.locator('.nl-evo-row.is-worse .is-active small strong').first()
  await expect(tag).toHaveText('peor')
  expect(await tag.evaluate((e) => getComputedStyle(e, '::before').clipPath)).toContain('polygon')
  expect(await sideBars(page)).toEqual([])
  await shot(page, 'destacado-evolucion')
  await page.locator('[data-evo="dictate"]').first().tap()
  await page.locator('.nl-sheet textarea').fill('A los cinco días Babinski derecho')
  await expect(page.locator('.nl-when .is-bad b')).toHaveText('«A los cinco días»')
  await expect(page.locator('.nl-when .is-bad p')).toContainText('la fecha de partida solo tiene el mes')
  expect(await sideBars(page)).toEqual([])
  await shot(page, 'destacado-fechas')
})

test('revisión de reglas: el nivel y la regla elegidos se marcan con un recuadro', async ({ page }) => {
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  await expect(page.locator('.rv-row.is-on').first()).toBeVisible()
  expect(await sideBars(page)).toEqual([])
  for (const s of ['.rv-lv.is-on', '.rv-row.is-on']) expect(await page.locator(s).first().evaluate((e) => getComputedStyle(e).boxShadow)).toContain('0px 0px 0px 2px inset')
  await shot(page, 'destacado-revision')
})
