import { expect, inputBtn, localizeButton, openApp, resultCard, test } from './fixtures'

/** Literal phrases from neuroloc-qa/persona-f3/retest/INFORME.md and nq-phrases.ts. Do not pick a grade. */
const C22 = 'parálisis facial central izquierda con frente respetada y debilidad del brazo y la pierna izquierda'
const C42 = 'pierna derecha sin fuerza, Babinski derecho, no siente la vibración en la pierna derecha y pierde dolor y temperatura en la pierna izquierda'

const GRADE_CHIP = /^(?:\d+[+-]?\/5|Débil, sin graduar)$/

async function leaveReviewWithoutGrading(page: import('@playwright/test').Page) {
  const foot = page.locator('.nl-review-foot')
  await expect(foot).toBeVisible()
  // Accept a unique non-grade option (e.g. facial already specified in the phrase). Never tap MRC / «Débil, sin graduar».
  // Re-query: resolving a question removes its row.
  for (let i = 0; i < 5; i++) {
    // Single proposals (UI-B-01) have their own «Confirmar» button instead of a term chip.
    const single = page.locator('.nl-review .nl-row-review').filter({ has: page.locator('.nl-rrow-proposal') })
    if (await single.count()) { await single.first().getByRole('button', { name: 'Confirmar', exact: true }).tap(); continue }
    const groups = page.locator('.nl-review .nl-row-review')
    let tapped = false
    const n = await groups.count()
    for (let g = 0; g < n; g++) {
      const chips = groups.nth(g).locator('.nl-chip')
      if (await chips.count() !== 1) continue
      const label = (await chips.first().innerText()).replace(/\s+/g, ' ').trim()
      if (GRADE_CHIP.test(label)) continue
      await chips.first().tap()
      await groups.nth(g).getByRole('button', { name: 'Confirmar', exact: true }).tap()
      tapped = true
      break
    }
    if (!tapped) break
  }
  // Confirm already-proposed findings if any; leave the grade question unanswered.
  const add = foot.locator('.nl-btn-primary')
  if (await add.count() && await add.isEnabled()) await add.tap()
  else await foot.getByRole('button', { name: 'Seguir en la exploración' }).tap()
  await expect(page.locator('.nl-review-foot')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.locator('.nl-toast')).toHaveCount(0, { timeout: 5_000 }).catch(() => {})
}

async function openPreview(page: import('@playwright/test').Page) {
  await expect(localizeButton(page)).toBeEnabled()
  await localizeButton(page).tap()
  const sheet = page.locator('.nl-sheet').filter({ hasText: 'Comprobar antes de localizar' })
  await expect(sheet).toBeVisible()
  return sheet
}

async function assertPreviewReady(sheet: import('@playwright/test').Locator) {
  const abnormal = sheet.locator('.nl-final-abnormal')
  await expect(abnormal.first(), 'al menos 1 hallazgo alterado en la hoja previa').toBeVisible()
  await expect(sheet.getByText(/hallazgo(?:s)? sin graduar: se localizará/)).toBeVisible()
  await expect(sheet.getByText(/Elige un valor en \d+ hallazgos?/)).toHaveCount(0)
  const go = sheet.page().locator('.nl-sheet-foot .nl-btn-primary')
  await expect(go).toBeEnabled()
  return go
}

function logResult(label: string, project: string, text: string) {
  const compact = text.replace(/\s+/g, ' ').trim()
  console.log(`LOCALIZE[${project}][${label}]: ${compact.slice(0, 800)}`)
}

test(`dictado c2-2 sin grado: Localizar habilitado y vía corticoespinal o hemisferio derecho`, async ({ page }, info) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill(C22)
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  await leaveReviewWithoutGrading(page)
  const sheet = await openPreview(page)
  const go = await assertPreviewReady(sheet)
  await go.tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0, { timeout: 30_000 })
  const card = resultCard(page)
  await expect(card).toBeVisible({ timeout: 30_000 })
  await expect(card).not.toHaveAttribute('data-result', 'zero')
  await expect(card).not.toContainText('No has marcado hallazgos alterados')
  const text = await card.innerText()
  logResult('c2-2', info.project.name, text)
  // Right-sided central pathway: engine may say corticospinal, right hemisphere, or right facial motor cortex / internal capsule when strength is left ungraded.
  await expect(card).toContainText(/corticoespinal|hemisferio derecho|sistema nervioso central,\s*lado derecho|opérculo frontal derecha|cápsula interna/i)
})

test(`dictado c4-2 (Brown-Séquard frase 2) sin grado: Localizar habilitado y hay hipótesis`, async ({ page }, info) => {
  await openApp(page)
  await inputBtn(page, 'Dictar').tap()
  await page.locator('.nl-textarea').fill(C42)
  await page.getByRole('button', { name: /Revisar lo dictado/i }).tap()
  await leaveReviewWithoutGrading(page)
  const sheet = await openPreview(page)
  const go = await assertPreviewReady(sheet)
  await go.tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0, { timeout: 30_000 })
  const card = resultCard(page)
  await expect(card).toBeVisible({ timeout: 30_000 })
  await expect(card).not.toHaveAttribute('data-result', 'zero')
  await expect(card).not.toContainText('No has marcado hallazgos alterados')
  await expect(card.locator('.nl-result-title')).toBeVisible()
  logResult('c4-2', info.project.name, await card.innerText())
})

test(`atajo Brown-Séquard D confirmado sin grado: Localizar habilitado y hay hipótesis`, async ({ page }, info) => {
  await openApp(page)
  const box = page.locator('.nl-search-input')
  await expect(box).toBeVisible()
  await box.fill('Brown-Séquard')
  const hit = page.locator('.nl-search-hit').filter({ hasText: /Brown-Séquard/i }).first()
  await expect(hit).toBeVisible()
  await hit.tap()
  // Default side is D; do not change it. Do not pick a grade.
  await page.getByRole('button', { name: 'Proponer' }).tap()
  await leaveReviewWithoutGrading(page)
  const sheet = await openPreview(page)
  const go = await assertPreviewReady(sheet)
  await go.tap()
  await expect(page.locator('.nl-sheet')).toHaveCount(0, { timeout: 30_000 })
  const card = resultCard(page)
  await expect(card).toBeVisible({ timeout: 30_000 })
  await expect(card).not.toHaveAttribute('data-result', 'zero')
  await expect(card).not.toContainText('No has marcado hallazgos alterados')
  await expect(card.locator('.nl-result-title')).toBeVisible()
  logResult('atajo-BS-D', info.project.name, await card.innerText())
})
