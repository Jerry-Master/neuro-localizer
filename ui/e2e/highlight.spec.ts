import { expect, inputBtn, loadExample, localize, openApp, openSection, shot, test, type Page } from './fixtures'

/** Boxes marked with a coloured bar on one side only: a thick left border (or inset shadow) with none on the others. */
const sideBars = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('body *')).filter((e) => {
  const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 16) return false
  const c = getComputedStyle(e), w = (k: string) => parseFloat(c.getPropertyValue(`border-${k}-width`)) || 0
  const seen = (x: string) => !/transparent|, 0\)$/.test(x)
  const border = w('left') >= 2 && w('right') === 0 && w('top') === 0 && seen(c.borderLeftColor) && c.borderLeftStyle !== 'none'
  return border || /inset/.test(c.boxShadow) && /(^|\s)[2-9]px 0px 0px 0px inset/.test(c.boxShadow)
}).map((e) => e.className || e.tagName).filter((k) => !/nl-row-child|nl-tl-onset/.test(String(k))))   // an indent guide and a mark on the time axis, not boxes

/** Wide boxes painted whole in one of the state colours (buttons that are actions keep theirs). */
const tintedBoxes = (page: Page) => page.evaluate(() => {
  const root = getComputedStyle(document.documentElement), probe = document.body.appendChild(document.createElement('i'))
  const tints = new Set(['--nl-blue-tint', '--nl-orange-tint', '--nl-state-unconfirmed-bg', '--nl-tag-abn-bg', '--nl-tag-ok-bg', '--nl-tag-unc-bg'].map((v) => { probe.style.background = root.getPropertyValue(v); return getComputedStyle(probe).backgroundColor }))
  probe.remove()
  return Array.from(document.querySelectorAll<HTMLElement>('body *')).filter((e) => {
    const r = e.getBoundingClientRect(), box = (e.parentElement ?? e).getBoundingClientRect()
    return r.height >= 40 && r.width >= 200 && r.width >= box.width * 0.8 && tints.has(getComputedStyle(e).backgroundColor) && !e.matches('.nl-evo-add')
  }).map((e) => String(e.className))
})
/** WCAG contrast of the symbol of `sel` (its ::before) against the label. */
const symbolContrast = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => {
  const lum = (c: string) => { const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((x) => { const v = Number(x) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const a = lum(getComputedStyle(e, '::before').backgroundColor), b = lum(getComputedStyle(e).backgroundColor)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
})
const plain = async (page: Page) => { expect(await sideBars(page)).toEqual([]); expect(await tintedBoxes(page)).toEqual([]) }

test('lo destacado no lleva barra lateral: formulario, revisión del dictado, evolución, resultado y grafo', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('Fuerza 3 de 5 en flexión de codo derecho. Babinski derecho. Lasègue positivo derecho.')
  await page.getByRole('button', { name: 'Revisar lo dictado' }).tap()
  await page.getByRole('button', { name: 'Ver texto original' }).first().tap()
  await plain(page)
  await shot(page, 'destacado-revisar')
  await page.locator('.nl-review-foot .nl-btn-primary').tap()
  await openSection(page, 'motor')
  await expect(page.locator('.nl-row-severe .nl-row-label').first()).toHaveText('Flexión de codo')
  await plain(page)
  await page.locator('.nl-row-severe').first().scrollIntoViewIfNeeded()
  await shot(page, 'destacado-formulario')
  await localize(page)
  await expect(page.locator('.nl-noted h3')).toBeVisible()
  await plain(page)
  await page.locator('.nl-affected').scrollIntoViewIfNeeded()
  await shot(page, 'destacado-resultado')
  await page.getByRole('button', { name: /Grafo de síntomas/i }).tap()
  await expect(page.locator('.nl-gnode').first()).toBeVisible()
  await plain(page)
  await shot(page, 'destacado-grafo')
})

test('evolución: el símbolo y la palabra van en la misma etiqueta, y la fecha que no se entiende se destaca sola', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Casos de ejemplo').tap()
  await page.locator('[data-series="left_frontal_progressive"]').tap()
  const tag = page.locator('.nl-evo-row.is-worse .is-active small strong').first()
  await expect(tag).toHaveText('peor')
  expect(await tag.evaluate((e) => getComputedStyle(e, '::before').clipPath)).toContain('polygon')
  await plain(page)
  await shot(page, 'destacado-evolucion')
  await page.locator('[data-evo="dictate"]').first().tap()
  await page.locator('.nl-sheet textarea').fill('A los cinco días Babinski derecho')
  await expect(page.locator('.nl-when .is-bad b')).toHaveText('«A los cinco días»')
  await expect(page.locator('.nl-when .is-bad p')).toContainText('la fecha de partida solo tiene el mes')
  await plain(page)
  await shot(page, 'destacado-fechas')
})

test('revisión de reglas: el nivel y la regla elegidos se marcan con un recuadro', async ({ page }) => {
  await page.goto('./revision.html', { waitUntil: 'networkidle' })
  await expect(page.locator('.rv-row.is-on').first()).toBeVisible()
  await plain(page)
  for (const s of ['.rv-lv.is-on', '.rv-row.is-on']) expect(await page.locator(s).first().evaluate((e) => getComputedStyle(e).boxShadow)).toContain('0px 0px 0px 2px inset')
  await shot(page, 'destacado-revision')
})

for (const colorScheme of ['light', 'dark'] as const) test(`evolución (${colorScheme}): los símbolos de peor, mejor y esperable contrastan 3:1 o más con su etiqueta`, async ({ page }) => {
  await page.emulateMedia({ colorScheme })
  for (const [id, dirs] of [['left_frontal_progressive', ['worse']], ['cord_shock_to_spastic', ['better', 'expected']]] as const) {
    await openApp(page)
    await inputBtn(page, 'Casos de ejemplo').tap()
    await page.locator(`[data-series="${id}"]`).tap()
    await expect(page.locator('.nl-evo-row').first()).toBeVisible()
    for (const d of dirs) expect(await symbolContrast(page, `.nl-evo-v.is-${d} small strong`), d).toBeGreaterThanOrEqual(3)
  }
})

test('avisos: el color va en el icono o en el título, no en toda la caja', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('Fuerza 3 de 5 en flexión de codo derecho. debilidad brazo derecho 3/5')
  await page.getByRole('button', { name: 'Revisar lo dictado' }).tap()
  await plain(page)                                    // «A revisar»
  await shot(page, 'aviso-a-revisar')
  await page.getByRole('button', { name: 'Seguir en la exploración' }).tap()
  await expect(page.locator('.nl-review-banner')).toBeVisible()
  await plain(page)
  await shot(page, 'aviso-pendientes')
})

test('avisos del resultado y de la comprobación final', async ({ page }) => {
  await openApp(page)
  await loadExample(page, 'central_cord')
  await page.locator('button.nl-localize').tap()
  await expect(page.locator('.nl-final')).toBeVisible()
  await plain(page)
  await shot(page, 'aviso-final')
  await page.locator('.nl-sheet-foot .nl-btn-primary').tap()
  await page.locator('button.nl-doubt').first().tap()
  await expect(page.locator('.nl-doubt-body')).toBeVisible()
  await plain(page)
  await page.locator('.nl-doubt-body').scrollIntoViewIfNeeded()
  await shot(page, 'aviso-duda')
})
