import { expect, inputBtn, loadExample, localize, localizeButton, markElbowFlexion, openApp, reachability, test } from './fixtures'
import type { Locator, Page } from '@playwright/test'

type Box = { x: number; y: number; width: number; height: number }

const overlap = (a: Box | null, b: Box | null) =>
  !!a && !!b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y

const zIndex = (loc: Locator) => loc.evaluate((el) => parseInt(getComputedStyle(el).zIndex, 10))

async function openDictation(page: Page) {
  await inputBtn(page, 'Dictar').tap()
  await expect(page.locator('.nl-capture')).toBeVisible()
}

/** Keep a toast on screen so layout can be measured (the real one lasts 2 s). */
async function showToast(page: Page) {
  await page.evaluate(() => {
    if (document.querySelector('.nl-toast')) return
    const el = document.createElement('div')
    el.className = 'nl-toast'
    el.setAttribute('role', 'status')
    el.textContent = 'Hallazgos confirmados'
    document.querySelector('.nl-app')?.appendChild(el)
  })
  await expect(page.locator('.nl-toast')).toBeVisible()
}

test('dictado vacío: el botón de procesar queda dentro del viewport', async ({ page }) => {
  await openApp(page)
  await openDictation(page)
  const btn = page.locator('.nl-sheet-foot .nl-btn-primary')
  await expect(btn).toBeVisible()
  await expect(btn).toBeInViewport({ ratio: 1 })
  const box = await btn.boundingBox()
  const vp = page.viewportSize()!
  expect(box, 'el botón tiene caja').toBeTruthy()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height)
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width)
})

test('el toast no tapa «Casos de ejemplo» ni la cabecera de la hoja', async ({ page }) => {
  await openApp(page)
  await showToast(page)
  const toast = page.locator('.nl-toast')
  const examples = inputBtn(page, 'Casos de ejemplo')
  await expect(examples).toBeVisible()
  expect(overlap(await toast.boundingBox(), await examples.boundingBox()), 'toast vs Casos de ejemplo').toBe(false)

  await markElbowFlexion(page, 4)
  await localizeButton(page).tap()
  const head = page.locator('.nl-sheet-head')
  const wrap = page.locator('.nl-sheet-wrap').last()
  await expect(head).toBeVisible()
  await showToast(page)

  const zToast = await zIndex(toast)
  const zSheet = await zIndex(wrap)
  expect(zSheet, 'la hoja tiene z-index 30').toBe(30)
  expect(zToast, 'el toast queda por debajo de la hoja').toBe(20)
  expect(zToast).toBeLessThan(zSheet)

  const close = page.locator('.nl-sheet-head [aria-label="Cerrar"]')
  await expect(close).toBeVisible()
  // Geometric overlap with the sheet is allowed only because the sheet paints on top (z 30 > 20).
  // The header and its close button must remain the topmost target in their box.
  const closeBox = await close.boundingBox()
  expect(closeBox).toBeTruthy()
  const top = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return el?.closest('.nl-sheet-head, .nl-sheet-wrap')?.className ?? el?.className ?? ''
  }, { x: closeBox!.x + closeBox!.width / 2, y: closeBox!.y + closeBox!.height / 2 })
  expect(top, 'la X de la hoja queda encima del toast').toMatch(/nl-sheet/)
})

test('resultado: nada tapa los botones de «En duda» ni lo que abren', async ({ page }) => {
  await openApp(page)
  await loadExample(page, 'foot_drop_l5_dermatome')
  await localize(page)
  const btns = page.locator('button.nl-doubt')
  await expect(btns.first()).toBeVisible()
  for (let i = 0; i < await btns.count(); i++) {
    await btns.nth(i).scrollIntoViewIfNeeded()
    expect((await reachability(btns.nth(i))).topmost).toBe(true)
  }
  await btns.first().tap()
  const body = page.locator('.nl-doubt-body')
  await expect(body).toBeVisible()
  // The next exams are worked out in the background: the block is replaced by its list, or goes away with its heading.
  await expect(body.locator('[role="status"]')).toHaveCount(0, { timeout: 20_000 })
  const lead = body.locator('.nl-next-lead')
  if (await lead.count()) await expect(lead.locator('.nl-next-item').first()).toBeVisible()
  await expect(body.getByRole('heading', { name: 'Explorar para decidir' })).toHaveCount(await lead.count())
  const last = body.locator(':scope > *').last()
  await last.scrollIntoViewIfNeeded()
  expect((await reachability(last)).coveredBy).toBeNull()
})
