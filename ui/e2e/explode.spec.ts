import type { Page } from '@playwright/test'
import { canvasPng, expect, lightViewer, loadExample, localize, openApp, shot, test, waitForCanvas } from './fixtures'

// «Separar estructuras» moves the vertices of the cached model, which outlives the viewer: the control and the model must agree
// after every way of leaving the viewer and coming back.
const tab = (page: Page, name: string) => page.locator(`.nl-vctl button[aria-label="${name}"]`)
const slider = (page: Page) => page.locator('.nl-vpanel .nl-vrange').filter({ hasText: 'Separar estructuras' }).locator('input')
const closePanel = async (page: Page) => { await page.locator('.nl-vpanel-x').tap(); await expect(page.locator('.nl-vpanel')).toHaveCount(0) }
const editExam = (page: Page) => page.locator('.nl-header .nl-btn-tertiary').tap()

async function separate(page: Page, value: string) {
  await tab(page, 'Corte').tap()
  await slider(page).fill(value)
  await closePanel(page)
}
async function expectSliderAtZero(page: Page) {
  await tab(page, 'Corte').tap()
  await expect(slider(page)).toHaveValue('0')
  await closePanel(page)
}
const picture = async (page: Page) => (await canvasPng(page, await waitForCanvas(page))).toString('base64')

/** Share of the canvas (0–1) that looks different in the two pictures. */
const changed = (page: Page, a: string, b: string) => page.evaluate(async ([a, b]) => {
  const read = async (s: string) => {
    const img = new Image(); img.src = `data:image/png;base64,${s}`; await img.decode()
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0, 128, 128); return g.getImageData(0, 0, 128, 128).data
  }
  const [p, q] = [await read(a), await read(b)]; let n = 0
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 48) n++
  return n / (128 * 128)
}, [a, b])

/** The picture once two in a row are the same (camera and layers at rest). */
async function settled(page: Page) {
  let last = await picture(page)
  await expect.poll(async () => { const now = await picture(page); const d = await changed(page, last, now); last = now; return d }, { message: 'the 3D view does not come to rest', timeout: 45_000, intervals: [700] }).toBeLessThan(0.002)
  return last
}
// under 5 %: the «Arrastra para rotar» hint comes and goes (1.5 %); a separated model changes 25 % or more
const expectAssembled = (page: Page, whole: string, message: string) =>
  expect.poll(async () => changed(page, whole, await picture(page)), { message, timeout: 30_000, intervals: [700] }).toBeLessThan(0.05)

test('separar estructuras: al volver a montar el visor, el modelo está unido y el control a cero', async ({ page }) => {
  test.setTimeout(180_000)
  await lightViewer(page)
  await openApp(page)
  await loadExample(page, 'left_mca')
  await localize(page)
  const whole = await settled(page)

  await separate(page, '1')
  await expect.poll(async () => changed(page, whole, await picture(page)), { message: 'the slider does not separate the model', timeout: 30_000 }).toBeGreaterThan(0.1)
  await shot(page, 'explode-01-separado')

  await editExam(page)
  await expect(page.locator('.nl-form')).toBeVisible()
  await localize(page)
  await expectSliderAtZero(page)
  await expectAssembled(page, whole, 'the model is still separated with the slider at zero')
  await shot(page, 'explode-02-unido')

  // the second viewer separates and joins again without losing any triangle
  await separate(page, '0.5')
  await expect.poll(async () => changed(page, whole, await picture(page)), { timeout: 30_000 }).toBeGreaterThan(0.1)
  await separate(page, '0')
  await expectAssembled(page, whole, 'the model is not whole after separating and joining it again')
})

test('aislar lesión: al volver a montar el visor, la lesión no queda aislada con el interruptor apagado (3D-B-05)', async ({ page }) => {
  test.setTimeout(180_000)
  await lightViewer(page)
  await openApp(page)
  await loadExample(page, 'wallenberg_right')
  await localize(page)
  const whole = await settled(page)

  await tab(page, 'Estructuras').tap()
  const sw = page.locator('.nl-vpanel label.nl-vswitch').filter({ hasText: 'Aislar lesión' })
  await sw.tap()
  await expect(sw.locator('input')).toBeChecked()
  await closePanel(page)
  await expect.poll(async () => changed(page, whole, await picture(page)), { message: 'isolating does not change the view', timeout: 30_000 }).toBeGreaterThan(0.1)

  await editExam(page)
  await expect(page.locator('.nl-form')).toBeVisible()
  await localize(page)
  await tab(page, 'Estructuras').tap()
  await expect(page.locator('.nl-vpanel label.nl-vswitch').filter({ hasText: 'Aislar lesión' }).locator('input')).not.toBeChecked()
  await closePanel(page)
  await expectAssembled(page, whole, 'the lesion is still isolated with the switch off')
})
