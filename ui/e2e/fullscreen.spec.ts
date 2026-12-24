import { canvasLooksRendered, expect, isTouch, loadExample, localize, openApp, shot, test, waitForCanvas, type Page } from './fixtures'

// Light fullscreen-viewer check (one page, one app load per project): Localizar an example, then ONE open→leave cycle per
// exit (Cerrar, Reducir, Esc on desktop, browser back), and on touch screens the ghost click (tap Cerrar / Reducir ×3
// must not end on «Editar la exploración»). No retries: the ghost click repeats inside the test.
// Only «never drawn» must fail: with both CPUs busy the first frame plus its sample takes 6–8 s, so 10 s measured the runner.
const RENDER_BUDGET_MS = Number(process.env.E2E_CANVAS_MS ?? 30000)
const GHOST_REPEAT = Number(process.env.E2E_GHOST_REPEAT ?? 3)

const QUIET_MS = Number(process.env.E2E_QUIET_MS ?? 5000)

// WHY the state waits run INSIDE the page. Software WebGL (no GPU in CI) blocks the page's main thread for ~2–3 s per frame,
// and each Ampliar/Reducir/Esc resize queues several frames; the exit itself (history.back → popstate → React) runs after them.
// Every runner→page round trip (expect.poll, toBeVisible, evaluate + the tracer's before/after DOM snapshots) waits behind
// those frames, so a runner-side poll with a 5 s budget measured the machine, not the app: the trace of a failed run shows
// the page had already left fullscreen 30 ms after Esc while the poll's only sample came back after 3.5 s. So: wait with
// ONE in-page waitForFunction (no runner deadline, the test timeout still bounds it) and give up only when the page is
// really stuck: QUIET_MS of main-thread quiet since the wait began and the state still not reached. Stalled frames never count.
async function installQuietClock(page: Page) {
  await page.addInitScript(() => {
    let last = performance.now(), busyEnd = 0, tok = 0, since = 0
    setInterval(() => { const n = performance.now(); if (n - last > 100) busyEnd = n; last = n }, 25)   // a gap in the heartbeat = main thread was blocked (works in WebKit, which has no longtask)
    ;(window as unknown as { __nlGaveUp: (t: number, q: number) => boolean }).__nlGaveUp = (t, q) => {
      const n = performance.now(); if (n - last > 100) busyEnd = n; last = n
      if (tok !== t) { tok = t; since = n }
      return n - Math.max(busyEnd, since) > q
    }
  })
}
type Clock = { __nlGaveUp: (t: number, q: number) => boolean }

type Ctl = { w: number; h: number; onTop: boolean } | null
type OpenState = { ok: boolean; hash: string; overlay: boolean; cerrar: Ctl; reducir: Ctl }
type LeftState = { ok: boolean; hash: string; overlay: number; lock: boolean; hidden: boolean; result: boolean; ampliar: boolean }

/** Waits (in the page) until #/visor is the hash, the overlay exists and Cerrar + Reducir are laid out and uncovered. */
async function waitOpened(page: Page): Promise<OpenState> {
  const h = await page.waitForFunction(([q, token]) => {
    const ctl = (sel: string) => {
      const el = document.querySelector<HTMLElement>(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      const t = r.width && r.height ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null
      return { w: r.width, h: r.height, onTop: !!t && el.contains(t) }
    }
    const st = {
      hash: location.hash,
      overlay: !!document.querySelector('.nl-viewer.is-full'),
      cerrar: ctl('.nl-viewer.is-full .nl-vclose'),
      reducir: ctl('.nl-viewer.is-full .nl-vctl button[aria-label="Reducir"]'),
    }
    const ok = st.hash === '#/visor' && st.overlay && !!st.cerrar?.onTop && !!st.reducir?.onTop
    return ok || (window as unknown as Clock).__nlGaveUp(token, q) ? { ...st, ok } : false
  }, [QUIET_MS, Math.random()] as const, { polling: 100, timeout: 0 })
  return h.jsonValue() as Promise<OpenState>
}

/** Waits (in the page) until the page is back on the result: no #/visor, no overlay, no scroll lock, result and compact viewer visible. */
async function waitLeft(page: Page): Promise<LeftState> {
  const h = await page.waitForFunction(([q, token]) => {
    const shown = (sel: string) => { const el = document.querySelector<HTMLElement>(sel); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
    const st = {
      hash: location.hash,
      overlay: document.querySelectorAll('.nl-viewer.is-full').length,
      lock: document.documentElement.classList.contains('nl-viewer-lock') || document.body.classList.contains('nl-viewer-lock'),
      hidden: [document.documentElement, document.body].some((e) => getComputedStyle(e).overflowY === 'hidden'),
      result: shown('.nl-result-screen .nl-result, .nl-col-side .nl-side-scroll .nl-result'),
      ampliar: shown('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]'),
    }
    const ok = st.hash === '' && !st.overlay && !st.lock && !st.hidden && st.result && st.ampliar
    return ok || (window as unknown as Clock).__nlGaveUp(token, q) ? { ...st, ok } : false
  }, [QUIET_MS, Math.random()] as const, { polling: 100, timeout: 0 })
  return h.jsonValue() as Promise<LeftState>
}
const ampliar = (page: Page) => page.locator('.nl-viewer:not(.is-full) .nl-vctl button[aria-label="Ampliar"]')
// Cerrar is a «← Cerrar» pill: match by role + a name containing «Cerrar» (not the arrow); .nl-vclose excludes the hint/panel close buttons
const cerrar = (page: Page) => page.locator('.nl-viewer.is-full').getByRole('button', { name: /Cerrar/ }).and(page.locator('.nl-vclose'))
const reducir = (page: Page) => page.locator('.nl-viewer.is-full .nl-vctl button[aria-label="Reducir"]')
// real tap (phones) / click (desktop) without `force`; noWaitAfter: Playwright would otherwise wait for the hash navigation
const press = (page: Page, which: 'Cerrar' | 'Reducir') => (which === 'Cerrar' ? cerrar(page) : reducir(page)).tap({ noWaitAfter: true })

async function openFullscreen(page: Page, renderBudgetMs = 0) {
  const t0 = Date.now()
  await ampliar(page).tap({ noWaitAfter: true })
  const opened = await waitOpened(page)   // in the page: see «WHY the state waits run INSIDE the page»
  expect(opened, 'Ampliar opens #/visor fullscreen with Cerrar and Reducir uncovered (header/overlay)').toMatchObject({ ok: true })
  if (renderBudgetMs) {   // the canvas is drawn (not a flat colour) after Ampliar. A 1.5 s «no white flash» budget is NOT measurable here: one canvas sample (page screenshot of a software-WebGL canvas) already takes 3–6 s under load
    await expect.poll(() => canvasLooksRendered(page, page.locator('.nl-viewer.is-full .nl-viewer-canvas canvas').first()), { message: `canvas still blank ${renderBudgetMs} ms after Ampliar`, timeout: renderBudgetMs }).toBe(true)
    test.info().annotations.push({ type: 'canvas-ms-after-ampliar', description: String(Date.now() - t0) })
  }
  for (const [name, c] of [['Cerrar', opened.cerrar], ['Reducir', opened.reducir]] as const) {
    expect(Math.min(c!.w, c!.h), `${name} touch target`).toBeGreaterThanOrEqual(44)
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
  const st = await waitLeft(page)   // in the page, one call: see «WHY the state waits run INSIDE the page»
  expect(st, `${via}: left fullscreen (#/visor removed, overlay gone, body not locked, result and compact viewer back)`).toMatchObject({ ok: true, hash: '', overlay: 0, lock: false, hidden: false, result: true, ampliar: true })
}

// Software WebGL: pixels cost time and nothing here checks sharpness, so render at DPR 1 in every project.
test.use({ deviceScaleFactor: 1 })

test('pantalla completa: salir por Cerrar, Reducir, Esc (escritorio) y atrás; sin clic fantasma', async ({ page }) => {
  test.setTimeout(150_000)
  await installQuietClock(page)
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
