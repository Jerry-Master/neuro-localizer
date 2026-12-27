import { expect, inputBtn, loadExample, localize, markElbowFlexion, vbtn, openApp, openSection, section, shot, smallTapTargets, test } from './fixtures'

// UI-F-10: the steps that made a doctor go back, scroll up or hit a dead end.
test('del final de un apartado se pasa al siguiente por su nombre', async ({ page }) => {
  await openApp(page)
  await openSection(page, 'reflexes')
  await page.locator('[data-step="next"]').tap()
  await expect(section(page, 'sensory')).toHaveClass(/is-open/)
  await expect(section(page, 'sensory').locator('.nl-section-toggle')).toBeInViewport()
  await page.locator('[data-step="prev"]').tap()
  await expect(section(page, 'reflexes')).toHaveClass(/is-open/)
  expect(await smallTapTargets(page, '.nl-steps')).toEqual([])
})

test('dictado sin grupo muscular: «Completar» abre la hoja con lo ya dicho y la pregunta desaparece al contestarla', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('Fuerza 3/5 en mano derecha. Hipoestesia en hemicuerpo derecho.')
  await page.locator('.nl-sheet .nl-sheet-foot button').first().tap()
  await page.locator('[data-where="weakness"]').tap()
  const sheet = page.locator('[data-builder="weakness"]')
  await expect(sheet.locator('[data-choice="hand"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.locator('[data-choice="side-R"]')).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.locator('[data-choice="grade-3"]')).toHaveAttribute('aria-checked', 'true')
  await sheet.locator('.nl-btn-primary').tap()
  await expect(page.locator('[data-where="weakness"]')).toHaveCount(0)
  await expect(page.locator('.nl-review-foot .nl-btn-primary')).toContainText('Confirmar 3 hallazgos')
  await shot(page, 'nav-01-completar')
  await page.locator('[data-where="sensory"]').tap()
  await expect(section(page, 'sensory')).toHaveClass(/is-open/)
  await page.locator('.nl-localize').first().tap()
  await expect(page.locator('.nl-sheet [data-lost]')).toContainText('1 dato dictado sin completar')
})

test('«Editar la exploración» en un resultado al que se llegó desde Evolución abre el formulario, no Evolución (UI-B-20)', async ({ page }) => {
  await openApp(page)
  await loadExample(page, 'left_mca')
  await page.locator('[data-evo="open"]').first().tap()
  await expect(page.locator('[data-evo="to-form"]')).toBeVisible()
  await localize(page)
  await page.locator('.nl-header .nl-btn-tertiary').tap()
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
  await expect(page.locator('[data-evo="to-form"]')).toHaveCount(0)
})

test('evolución: siempre hay vuelta a la exploración', async ({ page }) => {
  await openApp(page)
  await page.locator('[data-evo="open"]').first().tap()
  await page.locator('[data-evo="to-form"]').tap()
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()
})

test('«Completo» solo cuando no queda ningún normal sin confirmar', async ({ page }) => {
  await openApp(page)
  const motor = page.locator('[data-section-tile="motor"]'), coord = page.locator('[data-section-tile="coordination"]')
  await expect(motor.locator('.nl-tile-default')).toHaveText('Sin confirmar')
  await markElbowFlexion(page, 3)          // one muscle of sixteen
  await section(page, 'motor').locator('.nl-section-toggle').tap()
  await expect(motor.locator('.nl-tile-default')).toHaveText('Sin confirmar')
  await expect(motor).not.toContainText('Completo')
  // every normal confirmed by the doctor
  await openSection(page, 'coordination')
  const ok = section(page, 'coordination').locator('[data-ptr]').getByRole('button', { name: 'Normal', exact: true })
  for (let i = 0; i < await ok.count(); i++) await ok.nth(i).tap()
  await section(page, 'coordination').locator('.nl-section-toggle').tap()
  await expect(coord).toContainText('Completo')
})

test('la ayuda del visor no tapa los botones, la leyenda ni el cubo, en pequeño ni a pantalla completa', async ({ page }) => {
  // The help goes away by itself after HINT_MS (5 s, Viewer.tsx): here it must stay, or the check races with it.
  await page.addInitScript(() => {
    const real = window.setTimeout
    window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => (ms === 5000 ? 0 : real(f, ms, ...a))) as typeof window.setTimeout
  })
  await openApp(page)
  await loadExample(page, 'left_mca')
  await localize(page)
  const clear = () => page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect()
    const v = box('.nl-viewer-canvas')!, h = box('.nl-viewer-hint'); if (!h) return ['la ayuda no está']
    const cube = { left: v.right - 80, right: v.right, top: v.top, bottom: v.top + 80 }
    return Object.entries({ botones: box('.nl-vctl'), leyenda: box('.nl-legend'), aviso: box('.nl-vapprox'), cubo: cube })
      .filter(([, r]) => r && h.left < r.right && h.right > r.left && h.top < r.bottom && h.bottom > r.top).map(([k]) => k)
  })
  expect(await clear()).toEqual([])
  await vbtn(page, 'Ampliar').tap({ noWaitAfter: true })
  await expect(page.locator('.nl-viewer.is-full')).toBeVisible()
  expect(await clear()).toEqual([])
})

test('visor en móvil: los botones no tapan la leyenda y el cubo sale entero', async ({ page }) => {
  await openApp(page)
  const check = () => page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect()
    const v = box('.nl-viewer-canvas')!, r = box('.nl-vctl')!, g = box('.nl-legend'), cube = { left: v.right - 90, bottom: v.top + 90 }
    return { rail: !g || r.right <= g.left || r.bottom <= g.top, cube: v.top >= 0 && (!g || g.right <= cube.left || g.top >= cube.bottom) && r.right <= cube.left }
  })
  await loadExample(page, 'wallenberg_right')
  await localize(page)
  await expect(page.locator('.nl-legend')).toBeVisible()
  expect(await check()).toEqual({ rail: true, cube: true })
})

test('dictar «debilidad brazo derecho 3/5» no deja sin salida: se completa con el brazo, el lado y el grado ya puestos', async ({ page }) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-sheet textarea').fill('debilidad brazo derecho 3/5')
  await page.getByRole('button', { name: 'Revisar lo dictado' }).tap()
  await page.getByRole('button', { name: 'Completar' }).tap()
  const on = page.locator('.nl-sheet [aria-pressed="true"], .nl-sheet [aria-checked="true"]')
  await expect(on.filter({ hasText: 'Todo el brazo' })).toHaveCount(1)
  await expect(on.filter({ hasText: /^D$/ })).toHaveCount(1)
  await expect(on.filter({ hasText: '3/5' })).toHaveCount(1)
})
