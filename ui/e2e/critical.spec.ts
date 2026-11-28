import { expect, isTouch, localize, localizeButton, markElbowFlexion, openApp, openSection, progress, resultCard, section, shot, technicalLeaks, test, waitForCanvas, type Page } from './fixtures'

// Critical doctor flows only: fill the form and Localizar, the zero-findings result, every way out of the fullscreen
// 3D viewer, and the ghost click after Cerrar/Reducir on touch screens (repeated inside the test, no retries).
const GHOST_REPEAT = Number(process.env.E2E_REPEAT ?? 5)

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

// ───────────── fullscreen viewer ─────────────
const full = (page: Page) => page.evaluate(() => location.hash === '#/visor' && !!document.querySelector('.nl-viewer.is-full'))
const ampliar = (page: Page) => page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]')
const cerrar = (page: Page) => page.locator('.nl-viewer.is-full .nl-vclose')
const reducir = (page: Page) => page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Reducir"]')

async function openCase(page: Page) {
  await page.goto('./?example=wallenberg_right&localize=1', { waitUntil: 'networkidle' })
  await expect(resultCard(page)).toBeVisible({ timeout: 30_000 })
  await waitForCanvas(page)
  await page.waitForTimeout(1000)
}
async function openFullscreen(page: Page) {
  await ampliar(page).tap()
  await expect.poll(() => full(page), { message: 'Ampliar opens #/visor fullscreen' }).toBe(true)
  for (const b of [cerrar(page), reducir(page)]) {
    const r = await b.evaluate((el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { w: r.width, h: r.height, top: !!t && el.contains(t) } })
    expect(r, `${await b.getAttribute('aria-label')}: ≥ 44 px and not covered`).toMatchObject({ top: true })
    expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(44)
  }
}
/** Back from fullscreen: compact viewer and result shown, no scroll lock, no #/visor, no extra history entries. */
async function expectBack(page: Page, via: string, hist0: number) {
  await expect.poll(() => full(page), { message: `${via}: still fullscreen`, timeout: 4000 }).toBe(false)
  await page.waitForTimeout(500)
  const st = await page.evaluate(() => ({
    hash: location.hash, lock: document.documentElement.classList.contains('nl-viewer-lock') || document.body.classList.contains('nl-viewer-lock'),
    overflowHidden: [document.documentElement, document.body].some((e) => getComputedStyle(e).overflowY === 'hidden'), hist: history.length,
  }))
  expect(st, `${via}: state after leaving`).toMatchObject({ hash: '', lock: false, overflowHidden: false })
  expect(st.hist, `${via}: history entries`).toBeLessThanOrEqual(hist0 + 1)
  await expect(resultCard(page), `${via}: still on the result`).toBeVisible()
  await expect(ampliar(page), `${via}: compact viewer back`).toBeVisible()
}

test.describe('Pantalla completa', () => {
  for (const via of ['Cerrar', 'Reducir', 'Esc', 'Atrás'] as const) {
    test(`abrir y salir con ${via} (2 veces)`, async ({ page }) => {
      await openCase(page)
      const hist0 = await page.evaluate(() => history.length)
      for (let i = 0; i < 2; i++) {
        await openFullscreen(page)
        if (i === 0) await shot(page, `03-ampliado-${via}`)
        if (via === 'Cerrar') await cerrar(page).tap()
        else if (via === 'Reducir') await reducir(page).tap()
        else if (via === 'Esc') await page.keyboard.press('Escape')
        else await page.goBack()
        await expectBack(page, `${via} #${i + 1}`, hist0)
      }
    })
  }

  for (const via of ['Cerrar', 'Reducir'] as const) {
    test(`clic fantasma: tras tocar ${via} el médico sigue en el resultado (×${GHOST_REPEAT})`, async ({ page }) => {
      test.skip(!isTouch(), 'touch screens only')
      test.setTimeout(60_000 + GHOST_REPEAT * 10_000)
      await openCase(page)
      const bad: string[] = []
      for (let i = 0; i < GHOST_REPEAT; i++) {
        await openFullscreen(page)                       // tap right after it opens: the worst case for a trailing click
        await (via === 'Cerrar' ? cerrar(page) : reducir(page)).tap()
        await page.waitForTimeout(900)                   // let the trailing click / popstate land
        const st = await page.evaluate(() => ({ full: !!document.querySelector('.nl-viewer.is-full'), result: !!document.querySelector('.nl-result'), form: !!document.querySelector('.nl-form') }))
        if (st.full || !st.result || st.form) {
          bad.push(`#${i + 1}: ${JSON.stringify(st)}`); await shot(page, `04-fantasma-${via}-${i + 1}`)
          if (st.full) await page.keyboard.press('Escape')
          if (!st.result) await openCase(page)
        }
      }
      expect(bad, `after ${via} the doctor must stay on the result (not the form, not a reopened overlay)`).toEqual([])
    })
  }
})
