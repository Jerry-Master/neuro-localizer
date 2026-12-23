import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { localizeSeries } from '../../algo/src/index.ts'
import { SERIES_EXAMPLES } from '../src/app/examples'
import { countAltered, countWorse, evolutionRows } from '../src/model/evolution-rows'
import { addStep, longDate, shortDate, sinceLabel, STEPS } from '../src/model/moment'
import { mixesPrecision, activeExam, activeIndex, dateProblem, evolutionOf, initialSeries, seriesReducer, toSeries, type SeriesState } from '../src/model/series'
import { validateExam } from '../src/model/validate'
import { leavesOf, FIELDS } from '../src/catalog/catalog'

const load = (id: string): SeriesState => seriesReducer(initialSeries(), { type: 'loadSeries', series: JSON.parse(readFileSync(new URL(`../../algo/fixtures/series/${id}.series.json`, import.meta.url), 'utf8')) })
const rowsOf = (s: SeriesState) => evolutionRows(s.exams, evolutionOf(s, 'es'), 'es')
const row = (s: SeriesState, label: RegExp) => { const r = rowsOf(s).find((x) => label.test(x.label)); expect(r, String(label)).toBeTruthy(); return r! }

describe('dates', () => {
  it('shortcuts keep the precision, clamp the month and add an hour only when needed', () => {
    expect(STEPS.map((s) => addStep('2026-04-15', s))).toEqual(['2026-04-15T06:00', '2026-04-16', '2026-04-22', '2026-05-15', '2026-07-15', '2026-10-15'])
    expect(addStep('2026-01-31', { n: 1, unit: 'month' })).toBe('2026-02-28')
    expect(addStep('2025-12', { n: 1, unit: 'month' })).toBe('2026-01')
    expect(addStep('2026-03-14T22:00', { n: 6, unit: 'hour' })).toBe('2026-03-15T04:00')
    expect(addStep('2026-03-28T12:00', { n: 1, unit: 'day' })).toBe('2026-03-29T12:00') // clock change in Spain
  })
  it('labels as in the design', () => {
    expect([longDate('2025-12', 'es'), longDate('2026-03-14T02:00', 'es'), shortDate('2026-01', 'es'), shortDate('2026-04-15', 'es')]).toEqual(['diciembre 2025', '14 mar 2026 · 02:00', 'ene 2026', '15 abr'])
    expect(['2026-01', '2026-04-15', '2026-06-12'].map((d) => sinceLabel('2025-12', d, 'es'))).toEqual(['+1 mes', '+4 meses', '+6 meses'])
    expect(sinceLabel('2026-03-14T02:00', '2026-03-14T08:00', 'es')).toBe('+6 h')
  })
})

describe('series state', () => {
  it('starts with one date and passes the form actions to the active one only', () => {
    let s = initialSeries()
    s = seriesReducer(s, { type: 'moveDate', id: s.active, at: '2026-04-15' })
    s = seriesReducer(s, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '4' })
    s = seriesReducer(s, { type: 'addDate', at: '2026-06-12' })
    expect(activeIndex(s)).toBe(1)
    expect(activeExam(s).state.entries['/motor/groups/elbow_flexion/R'].v).toBe('4') // copies the previous column
    s = seriesReducer(s, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '3' })
    expect(s.exams.map((d) => d.state.entries['/motor/groups/elbow_flexion/R'].v)).toEqual(['4', '3'])
  })
  it('a date in between copies the one before it and takes its place in order', () => {
    const s = seriesReducer(load('left_frontal_progressive'), { type: 'addDate', at: '2026-05-01' })
    expect(s.exams.map((d) => d.at)).toEqual(['2026-01', '2026-04-15', '2026-05-01', '2026-06-12'])
    expect(activeExam(s).state.entries['/motor/groups/elbow_flexion/R'].v).toBe('4')
  })
  it('rejects a repeated date and one before onset; never removes the last date', () => {
    const s = load('left_frontal_progressive')
    expect(dateProblem(s, '2026-04-15')).toBe('same'); expect(dateProblem(s, '2025-11-30')).toBe('before'); expect(dateProblem(s, '2025-12-10')).toBeNull()
    expect(seriesReducer(s, { type: 'addDate', at: '2026-04-15' })).toBe(s)
    const one = initialSeries(); expect(seriesReducer(one, { type: 'removeDate', id: one.active })).toBe(one)
    const gone = seriesReducer(s, { type: 'removeDate', id: s.active }); expect(gone.exams).toHaveLength(2); expect(activeExam(gone).at).toBe('2026-04-15')
  })
  it('the same date at two precisions: both allowed, the coarser first whatever the input order', () => {
    for (const order of [['2026-01', '2026-01-01'], ['2026-01-01', '2026-01']]) {
      let s = initialSeries(); s = seriesReducer(s, { type: 'moveDate', id: s.active, at: order[0] }); s = seriesReducer(s, { type: 'addDate', at: order[1] })
      expect(s.exams.map((d) => d.at)).toEqual(['2026-01', '2026-01-01'])
    }
    expect([mixesPrecision('2026-01', '2026-01-01'), mixesPrecision('2026-01', '2026-01'), mixesPrecision('2026-01-05', '2026-02')]).toEqual([true, false, false])
  })
  it('new exam and a single example leave no other dates behind', () => {
    expect(seriesReducer(load('left_frontal_progressive'), { type: 'reset' }).exams).toHaveLength(1)
    const e = toSeries(load('left_frontal_progressive'), { locale: 'es' }).exams[0].exam
    const s = seriesReducer(load('left_frontal_progressive'), { type: 'load', exam: e }); expect(s.exams).toHaveLength(1); expect(s.onset).toBeUndefined()
  })
  it('the engine receives the exams up to the active date, all valid', () => {
    let s = load('left_frontal_progressive'); s = seriesReducer(s, { type: 'selectDate', id: s.exams[1].id })
    const x = toSeries(s, { locale: 'es' }); expect(x.exams.map((e) => e.at)).toEqual(['2026-01', '2026-04-15']); expect(x.onset).toBe('2025-12')
    for (const e of x.exams) expect(validateExam(e.exam).ok).toBe(true)
  })
})

describe('evolution table', () => {
  it('progressive case: the rows, values and alerts of the design', () => {
    const s = load('left_frontal_progressive'), rows = rowsOf(s)
    expect(rows.map((r) => r.label)).toEqual(['Fuerza del brazo derecho (MRC)', expect.stringMatching(/Barré/), 'Reflejos del lado derecho', 'Respuesta plantar derecha', 'Lenguaje'])
    expect([countAltered(rows, 2), countWorse(rows, 2), countWorse(rows, 1)]).toEqual([5, 3, 3])
    const arm = row(s, /Fuerza del brazo/)
    expect(arm.cells.map((c) => [c.text, c.dir, c.from])).toEqual([['5/5', undefined, undefined], ['4/5', 'worse', '5/5'], ['3/5', 'worse', '4/5']])
    expect(rows.flatMap((r) => r.chips.map((c) => c.code)).sort()).toEqual(['NEW_APHASIA', 'NEW_BABINSKI', 'STRENGTH_LE_3'])
  })
  it('spinal shock: tone, reflexes and plantar are expected; strength is better; both legs are one row', () => {
    const s = load('cord_shock_to_spastic')
    expect(row(s, /^Tono en miembros inferiores/).cells[1]).toMatchObject({ text: 'Espástico', dir: 'expected', from: 'Flácido' })
    expect(row(s, /^Reflejo rotuliano/).cells[1]).toMatchObject({ text: '3+', dir: 'expected' })
    expect(row(s, /^Fuerza en miembros inferiores/).cells[1]).toMatchObject({ text: '1/5', dir: 'better', from: '0/5' })
    expect(rowsOf(s).some((r) => r.ptrs[0].startsWith('/sensory/overall/'))).toBe(false)
    expect(countWorse(rowsOf(s), 1)).toBe(0)
  })
  it('one weak muscle keeps its own name', () => {
    let s = seriesReducer(initialSeries(), { type: 'set', ptr: '/motor/groups/ankle_dorsiflexion/L', v: '2' })
    expect(rowsOf(s).map((r) => r.label)).toEqual(['Dorsiflexión de tobillo · izquierdo'])
    s = seriesReducer(s, { type: 'set', ptr: '/motor/groups/ankle_dorsiflexion/R', v: '2' })
    expect(rowsOf(s).map((r) => r.label)).toEqual(['Dorsiflexión de tobillo D/I'])
  })
  it('a pre-filled normal is not «normal before»: the sign is new data, not a worsening', () => {
    let s = initialSeries(); s = seriesReducer(s, { type: 'moveDate', id: s.active, at: '2026-04-15' })
    s = seriesReducer(s, { type: 'addDate', at: '2026-06-12' })
    s = seriesReducer(s, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '3' })
    const r = rowsOf(s)[0]; expect(r.cells[0]).toMatchObject({ text: '5/5', isDefault: true }); expect(r.cells[1].dir).toBe('first'); expect(countWorse(rowsOf(s), 1)).toBe(0)
    // «Confirmo como normales…» makes it a real previous value
    expect(evolutionRows(s.exams, evolutionOf(s, 'es', true), 'es')[0].cells[1].dir).toBe('worse')
  })
})

it('every series example has a name, a file and the engine localizes it; re-examine fields exist in the form', async () => {
  const leaves = new Set(FIELDS.flatMap((f) => leavesOf(f.field)))
  for (const e of SERIES_EXAMPLES) {
    expect(e.name.es && e.name.en).toBeTruthy()
    const { out } = localizeSeries(await e.load())
    expect(out.evolution.text).not.toBe('')
    for (const w of out.warnings) for (const p of w.time?.reexamine ?? []) expect(leaves.has(p) || leaves.has(`${p}/response`), p).toBe(true)
  }
})
