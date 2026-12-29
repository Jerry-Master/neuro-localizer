import type { Page } from '@playwright/test'
import { expect, horizontalOverflow, inputBtn, isDesktopLayout, markElbowFlexion, openApp, progress, sectionToggle, shot, smallTapTargets, test } from './fixtures'

// Guided tutorial: the invitation in the header, the demos on the real app and the doctor's examination untouched.
const invite = (page: Page) => page.locator('[data-tut="invite"]')
const tour = (page: Page) => page.locator('[data-tutorial]')
const next = (page: Page) => page.locator('.nl-tut-next')
/** The step is on screen and its bubble has stopped moving (a tap just after a move is dropped on purpose). */
const at = async (page: Page, id: string) => expect(page.locator(`[data-tutorial="${id}"][data-ready]:not([data-moving])`)).toBeVisible({ timeout: 30_000 })
/** Also played its demo once, so nothing moves after this. */
const played = async (page: Page, id: string) => expect(page.locator(`[data-tutorial="${id}"][data-done]:not([data-moving])`)).toBeVisible({ timeout: 60_000 })
const STEPS = ['sections', 'mark', 'scales', 'short', 'dictate', 'confirm', 'localize', 'result', 'matrix', 'graph', 'rotate', 'layers', 'explode', 'find', 'pathway', 'isolate', 'date', 'changes']
const startAt = (page: Page, id: string) => page.addInitScript((step) => localStorage.setItem('nl-tutorial', JSON.stringify({ hidden: false, step })), STEPS.indexOf(id))

test('tutorial: un toque lo quita, se puede deshacer y queda en el menú', async ({ page }) => {
  await openApp(page)
  await expect(invite(page)).toBeVisible()
  expect((await horizontalOverflow(page)).over).toBe(false)
  expect(await smallTapTargets(page, '.nl-header')).toEqual([])
  await shot(page, 'tut-01-boton')
  await page.getByRole('button', { name: 'No mostrar el tutorial' }).tap()
  await expect(invite(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(invite(page)).toBeVisible()
  await page.getByRole('button', { name: 'No mostrar el tutorial' }).tap()
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
  await expect(invite(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Más opciones' }).tap()
  await page.locator('[data-tut="menu"]').tap()
  await at(page, 'sections')
})

test('tutorial: empieza en el primer paso y el dedo marca el signo', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await expect(sectionToggle(page, 'motor')).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 })   // opened by the demo
  await next(page).tap(); await at(page, 'mark')
  const row = page.locator('[data-ptr="/motor/groups/elbow_flexion/{S}"]')
  await expect(row.locator('.nl-side').first().locator('.nl-seg-btn.is-on')).toHaveText('2', { timeout: 15_000 })
  await expect(page.locator('.nl-tut-bubble.is-in')).toBeVisible()
  expect(await smallTapTargets(page, '.nl-tut-bar')).toEqual([])
  await shot(page, 'tut-02-marcar')
})

test('tutorial: la invitación a probar aparece solo en el primer paso interactivo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startAt(page, 'rotate')
  await openApp(page)
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await played(page, 'rotate')
  await expect(page.getByText('Ahora puedes probarlo tú.')).toBeVisible()
  await next(page).tap()
  await played(page, 'layers')
  await expect(page.getByText('Ahora puedes probarlo tú.')).toHaveCount(0)
  await expect(page.locator('.nl-tut-block')).toHaveClass(/is-open/)
})

test('tutorial: el deslizador separa las estructuras', async ({ page }) => {
  await startAt(page, 'explode')
  await openApp(page)
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await at(page, 'explode')
  const slider = page.locator('.nl-vpanel input[aria-valuetext]')
  await expect.poll(async () => Number(await slider.inputValue().catch(() => '0')), { timeout: 60_000 }).toBeGreaterThan(0.3)
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('.nl-viewer.is-full')).toHaveCount(0)
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
})

test('tutorial: todos los pasos, y al salir la exploración sigue como estaba', async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })   // same steps without waits: straight to their end state
  await openApp(page)
  await markElbowFlexion(page, 4)
    await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  for (const id of STEPS) {
    await played(page, id)
    await expect(page.locator('.nl-tut-bubble.is-in')).toBeInViewport({ ratio: 0.99 })
    // A tap that lands just as the bubble moves is dropped on purpose; the doctor would tap again.
    await expect(async () => { await next(page).tap(); await expect(page.locator(`[data-tutorial="${id}"]`)).toHaveCount(0, { timeout: 1500 }) }).toPass({ timeout: 15_000 })
  }
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('[data-tut="note"]')).toContainText('Tu exploración sigue tal como la dejaste')
  await expect(sectionToggle(page, 'motor')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('[data-ptr="/motor/groups/elbow_flexion/{S}"] .nl-side').first().locator('.nl-seg-btn.is-on')).toHaveText('4')
  await expect(progress(page).first()).toContainText('1 hallazgo alterado')
  await expect(invite(page)).toHaveCount(0)
  expect(await isDesktopLayout(page) || (await page.evaluate(() => location.hash)) === '').toBe(true)
})

test('tutorial: el capítulo se elige en el propio globo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await page.locator('.nl-tut-chapters').getByRole('button', { name: 'Evolución' }).tap()
  await played(page, 'date')
  await page.getByRole('button', { name: 'Salir del tutorial' }).tap()
  await expect(page.getByRole('button', { name: 'Seguir', exact: true })).toBeVisible()
})

test('tutorial: Atrás del navegador cierra el tutorial y devuelve la exploración, sin salir de la app', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openApp(page)
  await markElbowFlexion(page, 4)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await page.goBack()
  await expect(tour(page)).toHaveCount(0)
  await expect(page).toHaveURL(/127\.0\.0\.1|localhost/)
  await expect(page.locator('[data-ptr="/motor/groups/elbow_flexion/{S}"] .nl-side').first().locator('.nl-seg-btn.is-on')).toHaveText('4')
})

test('tutorial: en 3D, «Cerrar» del visor o Atrás terminan el tutorial; al reanudar, el visor vuelve a pantalla completa', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startAt(page, 'layers')
  await openApp(page)
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await at(page, 'layers')
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  expect(await page.evaluate(() => location.hash)).toBe('')   // the tutorial keeps #/visor out of the history
  await page.keyboard.press('Escape')   // the bubble keeps the focus, so Escape is the tutorial's, not the viewer's
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('.nl-viewer.is-full')).toHaveCount(0)
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await at(page, 'layers')
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  await page.locator('.nl-vclose').click()
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('.nl-viewer.is-full')).toHaveCount(0)
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap()
  await at(page, 'layers')
  await page.goBack()
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
})

test('tutorial: tocar enseguida donde estaba «Siguiente» avanza un solo paso, sin saltar de capítulo ni cerrar (N1)', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  const b = (await next(page).boundingBox())!
  await next(page).tap()
  // Blind taps on the same spot while step 2 is still appearing: they may only reach its «Siguiente» once it is in view,
  // never a hidden or moving bubble (the chapter bar or the ×).
  for (let k = 0; k < 3; k++) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60) }
  await expect(tour(page)).toHaveCount(1)
  await expect(page.locator('[data-tutorial]')).toHaveAttribute('data-tutorial', /^(mark|scales|short)$/)
})

test('tutorial: Evolución vuelve a «Solo cambios» al salir, si era lo elegido', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Casos de ejemplo').tap()
  await page.locator('[data-series="left_frontal_progressive"]').tap()
  await expect(page.locator('[data-evolution]')).toBeVisible()
  await page.locator('[data-evo="only"]').tap()
  await expect(page.locator('[data-evo="only"]')).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Más opciones' }).tap()
  await page.locator('[data-tut="menu"]').tap()
  await at(page, 'sections')
  await page.locator('.nl-tut-chapters').getByRole('button', { name: 'Evolución' }).tap()
  await played(page, 'date')
  await expect(page.locator('[data-evo="all"]')).toHaveAttribute('aria-checked', 'true')   // «Todo» while touring
  await page.getByRole('button', { name: 'Salir del tutorial' }).tap()
  await expect(tour(page)).toHaveCount(0)
  await expect(page.locator('[data-evo="only"]')).toHaveAttribute('aria-checked', 'true')
  expect(await page.evaluate(() => localStorage.getItem('nl-evo-mode'))).toBe('only')
})

test('tutorial: con el teclado, el globo no responde hasta verse y Tab no sale del globo ni del visor (N-UI-2, N5)', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await expect(page.locator('.nl-tut-bubble.is-in')).toBeVisible()   // keys act only on a bubble in view
  await page.keyboard.press('ArrowRight')
  // Until step 2 is placed the bubble is inert and holds no focus, so Enter cannot press a «Siguiente» nobody has seen.
  expect(await page.evaluate(() => { const b = document.querySelector('.nl-tut-bubble')!; return !b.hasAttribute('inert') || !b.contains(document.activeElement) })).toBe(true)
  await at(page, 'mark')
  await expect(page.locator('.nl-tut-bubble')).not.toHaveAttribute('inert', '')
  await expect(next(page)).toBeFocused()
  // 3D, «Ahora pruébalo tú»: Tab goes round the bubble and the viewer, never to the page behind.
  await page.locator('.nl-tut-where').click()
  await page.getByRole('menuitem', { name: /3D/ }).click()
  await played(page, 'rotate')
  await expect(page.locator('.nl-tut-try')).toBeVisible()
  for (let k = 0; k < 14; k++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('.nl-tut-bubble, .nl-viewer'))).toBe(true)
  }
})

test('tutorial: el selector «capítulo · n/18» lleva a otro capítulo', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await page.locator('.nl-tut-where').tap()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitem', { name: /Evolución/ }).tap()
  await at(page, 'date')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('tutorial: tras salir con Escape, se reabre al primer toque', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Tutorial', exact: true }).tap()
  await at(page, 'sections')
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Más opciones' }).tap()
  await page.locator('[data-tut="menu"]').tap()
  await at(page, 'sections')
})
