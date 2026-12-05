import { canvasLooksRendered, expect, isTouch, loadExample, localize, openApp, resultCard, shot, test, waitForCanvas, type Page } from './fixtures'

// Light fullscreen-viewer check (one page, one app load per project): Localizar an example, then ONE open→leave cycle per
// exit (Cerrar, Reducir, Esc on desktop, browser back), and on touch screens the ghost click (tap Cerrar / Reducir ×3
// must not end on «Editar la exploración»). No retries: the ghost click repeats inside the test.
const RENDER_BUDGET_MS = Number(process.env.E2E_CANVAS_MS ?? 10000)
const GHOST_REPEAT = Number(process.env.E2E_GHOST_REPEAT ?? 3)

const full = (page: Page) => page.evaluate(() => location.hash === '#/visor' && !!document.querySelector('.nl-viewer.is-full'))
const ampliar = (page: Page) => page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]')
// Cerrar is a «← Cerrar» pill: match by role + a name containing «Cerrar» (not the arrow); .nl-vclose excludes the hint/panel close buttons
const cerrar = (page: Page) => page.locator('.nl-viewer.is-full').getByRole('button', { name: /Cerrar/ }).and(page.locator('.nl-vclose'))
const reducir = (page: Page) => page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Reducir"]')
// real tap (phones) / click (desktop) without `force`; noWaitAfter: Playwright would otherwise wait for the hash navigation
const press = (page: Page, which: 'Cerrar' | 'Reducir') => (which === 'Cerrar' ? cerrar(page) : reducir(page)).tap({ noWaitAfter: true })

async function openFullscreen(page: Page, renderBudgetMs = 0) {
  const t0 = Date.now()
  await ampliar(page).tap({ noWaitAfter: true })
  await expect.poll(() => full(page), { message: 'Ampliar opens #/visor fullscreen' }).toBe(true)
  if (renderBudgetMs) {   // the canvas is drawn (not a flat colour) after Ampliar. A 1.5 s «no white flash» budget is NOT measurable here: one canvas sample (page screenshot of a software-WebGL canvas) already takes 3–6 s under load
    await expect.poll(() => canvasLooksRendered(page, page.locator('.nl-viewer.is-full .nl-viewer-canvas canvas').first()), { message: `canvas still blank ${renderBudgetMs} ms after Ampliar`, timeout: renderBudgetMs }).toBe(true)
    test.info().annotations.push({ type: 'canvas-ms-after-ampliar', description: String(Date.now() - t0) })
  }
  for (const b of [cerrar(page), reducir(page)]) {
    await expect(b).toBeVisible()
    const r = await b.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return { w: r.width, h: r.height, onTop: !!t && el.contains(t) }
    })
    expect(r.onTop, `${await b.getAttribute('aria-label')} must not be covered (header/overlay)`).toBe(true)
    expect(Math.min(r.w, r.h), `${await b.getAttribute('aria-label')} touch target`).toBeGreaterThanOrEqual(44)
  }
}

/** Compact viewer controls must never be painted over the sticky header while the result scrolls (phones). */
async function expectHeaderNotCovered(page: Page) {
  for (const y of [250, 360]) {
    const st = await page.evaluate(async (y) => {
      scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 150))
      const covered: string[] = []
      for (const b of Array.from(document.querySelectorAll<HTMLElement>('.nl-header button'))) {
        const r = b.getBoundingClientRect()
        if (!r.width || !r.height) continue
        const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        if (!t || !b.contains(t)) covered.push(`${b.getAttribute('aria-label') ?? b.textContent?.trim()} ← ${t?.className || t?.tagName}`)
      }
      return { scrollY: Math.round(scrollY), covered }
    }, y)
    expect(st.scrollY, `the result must be scrollable to ~${y}px for this check to mean anything`).toBeGreaterThan(y - 60)
    expect(st.covered, `header buttons covered at scroll ${y}px`).toEqual([])
  }
  await page.evaluate(() => scrollTo(0, 0))
}

/** Left fullscreen: no #/visor, no overlay, page not scroll-locked, the result and the compact viewer are back. */
async function expectLeft(page: Page, via: string) {
  await expect.poll(() => full(page), { message: `${via}: still fullscreen`, timeout: 5000 }).toBe(false)
  await expect(page.locator('.nl-viewer.is-full'), `${via}: overlay gone`).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => ({
    hash: location.hash,
    lock: document.documentElement.classList.contains('nl-viewer-lock') || document.body.classList.contains('nl-viewer-lock'),
    hidden: [document.documentElement, document.body].some((e) => getComputedStyle(e).overflowY === 'hidden'),
  })), { message: `${via}: #/visor removed and body not locked`, timeout: 5000 }).toEqual({ hash: '', lock: false, hidden: false })
  await expect(resultCard(page), `${via}: back on the result`).toBeVisible()
  await expect(ampliar(page), `${via}: compact viewer back`).toBeVisible()
}

// Software WebGL: pixels cost time and nothing here checks sharpness, so render at DPR 1 in every project.
test.use({ deviceScaleFactor: 1 })

test('pantalla completa: salir por Cerrar, Reducir, Esc (escritorio) y atrás; sin clic fantasma', async ({ page }) => {
  test.setTimeout(150_000)
  await openApp(page)
  await loadExample(page, 'wallenberg_right')
  await localize(page)
  await waitForCanvas(page)

  // Touch: Cerrar and Reducir cycle GHOST_REPEAT times (each cycle checks the full state after leaving, and that the
  // trailing click did not land on «Editar la exploración» or reopen the overlay). Desktop: one cycle each, plus Esc.
  if (isTouch()) await test.step('cabecera no tapada al hacer scroll (visor compacto)', () => expectHeaderNotCovered(page))

  const cycles: Array<'Cerrar' | 'Reducir' | 'Esc' | 'Atrás'> = isTouch()
    ? [...Array<'Cerrar'>(GHOST_REPEAT).fill('Cerrar'), ...Array<'Reducir'>(GHOST_REPEAT).fill('Reducir'), 'Atrás']
    : ['Cerrar', 'Reducir', 'Esc', 'Atrás']
  const n: Record<string, number> = {}
  for (const via of cycles) {
    n[via] = (n[via] ?? 0) + 1
    await test.step(`${via} #${n[via]}`, async () => {
      await openFullscreen(page, via === 'Cerrar' && n[via] === 1 ? RENDER_BUDGET_MS : 0)   // tap right after it opens: the worst case for a trailing click
      if (n[via] === 1 && via === 'Cerrar') await shot(page, '03-ampliado')
      if (via === 'Cerrar' || via === 'Reducir') await press(page, via)
      else if (via === 'Esc') await page.keyboard.press('Escape')
      else await page.goBack()
      await expectLeft(page, via)
      if (isTouch() && via !== 'Atrás') {
        await page.waitForTimeout(700)                  // > the 500 ms window in which a ghost click can still land
        const st = await page.evaluate(() => ({ full: !!document.querySelector('.nl-viewer.is-full'), result: !!document.querySelector('.nl-result'), form: !!document.querySelector('.nl-form') }))
        if (st.full || !st.result || st.form) await shot(page, `04-fantasma-${via}-${n[via]}`)
        expect(st, `after ${via} #${n[via]} the doctor must stay on the result (not the form, not a reopened overlay)`).toMatchObject({ full: false, result: true, form: false })
      }
    })
  }
})
