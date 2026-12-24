import { expect, test as base, type Locator, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const QA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../build/shots')
/** Step screenshots (one folder per project). Override with E2E_SHOTS_DIR; also mirrored to e2e/build/shots/steps/. */
const SHOTS_DIRS = [process.env.E2E_SHOTS_DIR ?? path.join(QA_DIR, 'steps'), ...(process.env.E2E_SHOTS_DIR ? [path.join(QA_DIR, 'steps')] : [])]

/** true while the running test's project emulates a touch screen (phones). Desktop projects use the mouse. */
let TOUCH = true
export const isTouch = () => TOUCH

/** Known harmless console noise (library deprecation warnings are not errors, but keep the list explicit). */
const IGNORED_ERRORS: RegExp[] = []

export type Collected = { errors: string[] }

/**
 * `test` with two auto fixtures:
 *  - `collected`: every console error, uncaught exception, failed request and HTTP >= 400 of the page. Each test fails at
 *    the end if any occurred, so no journey can silently break something else.
 *  - on failure, a full-page + viewport screenshot goes to e2e/build/shots/FAIL__<project>__<test>.png
 *  A confirm() dialog (e.g. «Sustituir lo marcado?») is accepted like a user would.
 */
export const test = base.extend<{ collected: Collected }>({
  collected: [async ({ page }, use, testInfo) => {
    // Desktop projects have no touch screen: every locator.tap() in the suite becomes a real mouse click there,
    // so the same journey runs with touch on phones and with the mouse on desktop.
    TOUCH = !!testInfo.project.use.hasTouch
    const proto = Object.getPrototypeOf(page.locator('body')) as { tap: (o?: object) => Promise<void>; click: (o?: object) => Promise<void>; __nlTap?: boolean }
    if (!proto.__nlTap) {
      const orig = proto.tap
      proto.tap = function (this: typeof proto, o?: object) { return TOUCH ? orig.call(this, o) : this.click(o) }
      proto.__nlTap = true
    }
    await cheapWebGL(page)   // every spec: software WebGL without MSAA (see cheapWebGL)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`) })
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`) })
    page.on('requestfailed', (r) => { const f = r.failure()?.errorText ?? ''; if (!/abort|cancel/i.test(f)) errors.push(`requestfailed: ${r.url()} ${f}`) })
    page.on('dialog', (d) => { void d.accept() })
    await use({ errors })
    if (testInfo.status !== testInfo.expectedStatus) {
      const slug = `${testInfo.project.name}__${testInfo.title}`.replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ]+/g, '-').slice(0, 120)
      try { await page.screenshot({ path: path.join(QA_DIR, `FAIL__${slug}.png`), timeout: 5000 }) } catch { /* page already closed */ }
    }
    const real = errors.filter((e) => !IGNORED_ERRORS.some((r) => r.test(e)))
    expect(real, 'console/network errors during the journey').toEqual([])
  }, { auto: true }],
})
export { expect }

/**
 * Cheaper software WebGL for tests that do not check how the 3D looks (applied to every test by the `collected` fixture, before the first goto): the context is created
 * without MSAA. On CI (SwiftShader, 2 CPUs) every fullscreen toggle/resize otherwise blocks the main thread for ~3 s per
 * frame, which makes every later page call (evaluate, expect, tap) wait that long (see CI run 47545618727 trace).
 */
export async function cheapWebGL(page: Page) {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, id: string, o?: unknown) => unknown
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, o?: unknown) {
      return /webgl/.test(id) ? orig.call(this, id, { ...(o as object), antialias: false }) : orig.call(this, id, o)
    } as typeof HTMLCanvasElement.prototype.getContext
  })
}

/** Tap (phones) or click (desktop) at viewport coordinates. */
export async function tapAt(page: Page, x: number, y: number) {
  if (TOUCH) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

/** Screenshot of a key step: <shots>/<project>/<NN-name>.png (viewport, what the doctor sees). */
export async function shot(page: Page, name: string) {
  const info = base.info()
  const files = SHOTS_DIRS.map((dir) => path.join(dir, info.project.name, `${name}.png`))
  for (const f of files) fs.mkdirSync(path.dirname(f), { recursive: true })
  await page.screenshot({ path: files[0], timeout: 15_000 })
  for (const f of files.slice(1)) fs.copyFileSync(files[0], f)
}

// ---------- navigation helpers (everything the doctor does is a tap) ----------

export async function openApp(page: Page, hash = '') {
  await page.goto(`./${hash}`, { waitUntil: 'networkidle' })
  await expect(page.locator('.nl-app')).toBeVisible()
  await expect(page.locator('[data-section-tile]').first()).toBeVisible()   // Cota: the form opens on the 3×3 grid of section tiles
}

export const section = (page: Page, id: string) => page.locator(`section[data-section="${id}"]`)
export const sectionToggle = (page: Page, id: string) => section(page, id).locator('.nl-section-toggle')

export async function openSection(page: Page, id: string) {
  // One section at a time (Cota): from another open section go back to the grid first, then tap the tile.
  if (!(await sectionToggle(page, id).isVisible())) {
    const tile = page.locator(`[data-section-tile="${id}"]`)
    if (!(await tile.isVisible())) await page.locator('section[data-section] .nl-section-toggle').first().tap()
    await tile.tap()
  }
  const t = sectionToggle(page, id)
  await expect(t).toHaveAttribute('aria-expanded', 'true')
}

/** Elbow flexion, right side, MRC `grade` (the side picker starts on D). */
export async function markElbowFlexion(page: Page, grade: number) {
  await openSection(page, 'motor')
  const row = page.locator('[data-ptr="/motor/groups/elbow_flexion/{S}"]')
  await row.scrollIntoViewIfNeeded()
  // once D and I differ the row shows both sides (D first): always act on the right side's control
  // Cota: binary ✓/✗ first; «Alterado» reveals the MRC grades
  const alterado = row.locator('.nl-side').first().getByRole('button', { name: 'Alterado' })
  if (await alterado.count()) await alterado.tap()
  await row.locator('.nl-side').first().locator('.nl-seg-btn', { hasText: new RegExp(`^${grade}$`) }).tap()
  await expect(row.locator('.nl-side').first().locator('.nl-seg-btn.is-on')).toHaveText(String(grade))
}

/** Open every folded block of the result screen (re-query each time: the list shrinks as folds open). */
export async function unfoldAll(page: Page) {
  const folded = resultCard(page).locator('.nl-fold-btn[aria-expanded="false"]')
  for (let i = 0; i < 20 && (await folded.count()) > 0; i++) await folded.first().tap()
}

// Layout-aware locators: phones (< 1100 px) have a fixed action bar and a separate result screen; desktop shows the
// form and a side column (viewer + result + «Localizar») side by side, with the input buttons in the header.
export const isDesktopLayout = async (page: Page) => (await page.locator('.nl-app.is-desktop').count()) > 0
export const localizeButton = (page: Page) => page.locator('button.nl-localize')
/** «Sin hallazgos alterados» / «N hallazgos alterados» text next to Localizar. */
export const progress = (page: Page) => page.locator('.nl-actionbar-info, .nl-side-foot')
/** Where the result card lives: the mobile result screen or the desktop side column. */
export const resultRoot = (page: Page) => page.locator('.nl-result-screen, .nl-col-side .nl-side-scroll')
export const resultCard = (page: Page) => resultRoot(page).locator('.nl-result')
/** «Dictar», «Casos de ejemplo»: input bar on phones, header buttons on desktop. */
export const inputBtn = (page: Page, name: string) => page.locator('.nl-input-btn, .nl-header-actions .nl-btn').filter({ hasText: name })
export const sheetClose = (page: Page) => page.locator('.nl-sheet-head [aria-label="Cerrar"]')

/** From the result back to the form: «Editar la exploración» on phones; on desktop the form never went away. */
export async function backToForm(page: Page) {
  if (!(await isDesktopLayout(page))) await page.locator('.nl-header .nl-btn-tertiary').tap()
  await expect(page.locator('.nl-form')).toBeVisible()
}

/** Localizar → «Comprobar antes de localizar» sheet → Localizar. Resolves when the result screen is shown. */
export async function localize(page: Page) {
  await localizeButton(page).tap()
  const go = page.locator('.nl-sheet-foot .nl-btn-primary')
  await expect(go).toBeVisible()
  await go.tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0, { timeout: 30_000 })
  await expect(resultCard(page)).toBeVisible({ timeout: 30_000 })
}

export async function loadExample(page: Page, id: string) {
  await inputBtn(page, 'Casos de ejemplo').tap()
  const ex = page.locator(`[data-example="${id}"]`)
  await expect(ex).toBeVisible()
  await ex.tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0)
}

export async function exampleIds(page: Page): Promise<string[]> {
  await inputBtn(page, 'Casos de ejemplo').tap()
  await expect(page.locator('[data-example]').first()).toBeVisible()
  const ids = await page.locator('[data-example]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.example!))
  await sheetClose(page).tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0)
  return ids
}

// ---------- 3D viewer helpers ----------

export const viewer = (page: Page) => page.locator('.nl-viewer')
export const vbtn = (page: Page, name: 'Ampliar' | 'Reducir' | 'Estructuras' | 'Recentrar') => page.locator(`.nl-vctl button[aria-label="${name}"]`)
export const closeBtn = (page: Page) => page.locator('.nl-vclose')
export const isFull = (page: Page) => page.evaluate(() => location.hash === '#/visor' && !!document.querySelector('.nl-viewer.is-full'))

/** Wait for the atlas to finish loading and the canvas to have non-trivial content. */
export async function waitForCanvas(page: Page) {
  const canvas = page.locator('.nl-viewer-canvas canvas').first()
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.n3d[data-loading]')).toHaveCount(0, { timeout: 60_000 })
  await expect.poll(() => canvasLooksRendered(page, canvas), { message: '3D canvas is blank', timeout: 60_000 }).toBe(true)
  return canvas
}

/** Screenshot the canvas and decide in-page whether more than a flat colour is drawn (WebGL canvases cannot be read back directly). */
export async function canvasLooksRendered(page: Page, canvas: Locator): Promise<boolean> {
  const png = await canvasPng(page, canvas)
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
    const c = document.createElement('canvas'); c.width = 64; c.height = 64
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0, 64, 64)
    const d = g.getImageData(0, 0, 64, 64).data
    const seen = new Set<number>()
    for (let i = 0; i < d.length; i += 4) seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4))
    return seen.size > 12
  }, png.toString('base64'))
}

/** PNG of the canvas area via a page clip: element screenshots wait for «stable», which an animating WebGL canvas may never be. */
export async function canvasPng(page: Page, canvas: Locator) {
  // a clip outside the viewport is garbage: bring the canvas on screen, but only when it is not (scrolling changes layout state)
  await canvas.evaluate((el) => {
    const r = el.getBoundingClientRect()
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) el.scrollIntoView({ block: 'center', inline: 'nearest' })
  })
  const b = await canvas.boundingBox()
  if (!b) throw new Error('canvas has no box')
  const vp = page.viewportSize()!
  const x = Math.max(0, b.x), y = Math.max(0, b.y)
  return page.screenshot({ clip: { x, y, width: Math.min(b.width, vp.width - x), height: Math.min(b.height, vp.height - y) }, timeout: 20_000, animations: 'allow', caret: 'initial' })
}

/** Result screen of the elbow case, ready with the 3D canvas drawn. */
export async function reachResultWithViewer(page: Page) {
  await openApp(page)
  await markElbowFlexion(page, 3)
  await localize(page)
  await waitForCanvas(page)
}

// ---------- layout probes ----------

export type Box = { x: number; y: number; width: number; height: number }
/** Is `loc`'s whole box inside the visual viewport and is it the topmost element at its centre (not covered)? */
export async function reachability(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const vw = window.visualViewport?.width ?? window.innerWidth
    const vh = window.visualViewport?.height ?? window.innerHeight
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const top = document.elementFromPoint(cx, cy)
    return {
      box: { x: r.x, y: r.y, width: r.width, height: r.height },
      viewport: { width: vw, height: vh },
      inside: r.left >= 0 && r.top >= 0 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5,
      topmost: !!top && (top === el || el.contains(top)),
      coveredBy: top && !(top === el || el.contains(top)) ? `${top.tagName.toLowerCase()}.${(top as HTMLElement).className}` : null,
    }
  })
}
export { type Locator, type Page }

// ---------- quality probes ----------

export const MIN_TARGET = 44
export type Small = { el: string; width: number; height: number }

/** Interactive, visible elements smaller than 44×44 CSS px. Inputs wrapped by a <label> count as the label's box; an absolutely placed ::after
 *  that sticks out of the element (the invisible touch area of a chip) counts too: a tap on it reaches the element. */
export async function smallTapTargets(page: Page, scope = 'body'): Promise<Small[]> {
  return page.evaluate(({ scope, min }) => {
    const root = document.querySelector(scope) ?? document.body
    const sel = 'button, a[href], input, select, textarea, summary, [role="button"], [role="radio"], [role="switch"], [role="checkbox"], [role="menuitem"], [role="tab"], [tabindex]:not([tabindex="-1"]):not(.n3d)'
    const out: Small[] = []
    const seen = new Set<Element>()
    const visible = (el: Element) => {
      const cs = getComputedStyle(el as HTMLElement)
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }
    for (const el0 of Array.from(root.querySelectorAll(sel))) {
      if (el0.closest('.nl-sr, [hidden], [inert]')) continue
      let el: Element = el0
      if (el0 instanceof HTMLInputElement && (el0.type === 'checkbox' || el0.type === 'radio')) el = el0.closest('label') ?? el0
      if (seen.has(el)) continue; seen.add(el)
      // a native input hidden under a styled label / appearance:none switch is judged by its label
      if (!visible(el)) continue
      const b = el.getBoundingClientRect(), af = getComputedStyle(el, '::after')
      const grow = (...sides: string[]) => (af.content === 'none' || af.position !== 'absolute' || af.pointerEvents === 'none' ? 0 : sides.reduce((a, x) => a + Math.max(0, -parseFloat(x) || 0), 0))
      const r = { width: b.width + grow(af.left, af.right), height: b.height + grow(af.top, af.bottom) }
      if (r.width < min - 0.5 || r.height < min - 0.5) {
        const e = el as HTMLElement
        const name = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
        out.push({ el: `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''} «${name}»`, width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 })
      }
    }
    return out
  }, { scope, min: MIN_TARGET })
}

/** Page wider than the viewport? Returns the offending elements (for the message) when the document scrolls sideways. */
export async function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const de = document.documentElement
    const vw = de.clientWidth
    const over = de.scrollWidth > vw + 1 || document.body.scrollWidth > vw + 1
    const culprits: string[] = []
    if (over) {
      for (const el of Array.from(document.querySelectorAll('body *'))) {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && (r.right > vw + 1 || r.left < -1) && getComputedStyle(el).position !== 'fixed') {
          culprits.push(`${el.tagName.toLowerCase()}.${(el as HTMLElement).className} right=${Math.round(r.right)}`)
          if (culprits.length >= 6) break
        }
      }
    }
    return { over, vw, scrollWidth: de.scrollWidth, culprits }
  })
}

/** Things a doctor must never read: ids, JSON, debug, rule codes, JSON pointers, raw identifiers. */
const LEAKS: [string, RegExp][] = [
  ['rule code (LOC-…)', /\bLOC-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/],
  ['«debug»', /\bdebug\b/i],
  ['JSON', /[{[]\s*"[A-Za-z_]+"\s*:|"[A-Za-z_]+"\s*:\s*[\["{\d-]|^\s*[{[]\s*$/m],
  ['JSON pointer', /\/(?:motor|sensory|cranial|reflexes|coordination|gait|mental|fatigability|meningeal|sphincters)\/[A-Za-z_{}\/]+/],
  ['snake_case identifier', /\b[a-z]{2,}_[a-z0-9]+(?:_[a-z0-9]+)*\b/],
  ['camelCase identifier', /\b[a-z]{2,}[A-Z][a-z]+(?:[A-Z][a-z]+)*\b/],
  ['atlas/registry id', /\b(?:terr|nuc|cort|tract|syn|nerve|root|plex|vess|atlas|hyp|ex)[._-][a-z0-9_.-]{2,}\b/i],
  ['undefined/null/NaN/[object]', /\b(?:undefined|NaN|null)\b|\[object \w+\]/],
  ['technical words', /\b(?:provenance|schema|atlas_id|exam_id|ajv|json|payload|stack ?trace|TypeError|ReferenceError)\b/i],
  ['EXAMINE_/UPPER_SNAKE code', /\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/],
]

/** Visible text + aria-labels/titles of the current screen that look technical. Empty when clean. */
export async function technicalLeaks(page: Page): Promise<string[]> {
  const text = await page.evaluate(() => {
    const parts: string[] = [document.body.innerText]
    for (const el of Array.from(document.querySelectorAll('[aria-label], [title], [placeholder], img[alt]'))) {
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v) parts.push(v) }
    }
    return parts.join('\n')
  })
  const found: string[] = []
  for (const [name, re] of LEAKS) {
    const m = text.match(re)
    if (m) {
      const i = m.index ?? 0
      found.push(`${name}: «${text.slice(Math.max(0, i - 25), i + m[0].length + 25).replace(/\s+/g, ' ')}»`)
    }
  }
  return found
}

/** Open every section, one after another (accordion), calling `fn` with each one open. */
export async function eachSection(page: Page, fn: (id: string) => Promise<void>) {
  const ids = await page.locator('[data-section-tile]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.sectionTile!))
  for (const id of ids) { await openSection(page, id); await fn(id) }
  return ids
}

/** Opt into the viewer's test-only light mode (low meshes, DPR 1, no antialias) for whole-neuraxis scenes on software
 *  WebGL. Call before page.goto. The app never sets this key, so production keeps full detail. */
export async function lightViewer(page: Page) {
  await page.addInitScript(() => { try { localStorage.setItem('nl.viewer.e2eLight', '1') } catch { /* no storage */ } })
}
