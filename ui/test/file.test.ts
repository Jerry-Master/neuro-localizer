import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileName, fromFile, toFile } from '../src/model/file'
import { evolutionOf, initialSeries, seriesReducer, toSeries } from '../src/model/series'

const src = JSON.parse(readFileSync(new URL('../../algo/fixtures/series/left_frontal_progressive.series.json', import.meta.url), 'utf8'))
const loaded = () => { let s = seriesReducer(initialSeries(), { type: 'loadSeries', series: src, kind: 'approx' }); s = seriesReducer(s, { type: 'selectDate', id: s.exams[1].id }); return seriesReducer(s, { type: 'set', ptr: '/signs/cognition/moca', v: 21 }) }
const edit = (f: (j: any) => void) => { const j = JSON.parse(toFile(loaded())); f(j); return JSON.stringify(j) }

describe('save and open a file (UI-F-21)', () => {
  it('gives the same screen back: dates, onset, active date, values, noted fields and course', () => {
    const a = loaded(), { series: b, skipped } = fromFile(toFile(a))
    expect(skipped).toBe(0); expect(b.onset).toEqual(a.onset)
    expect(b.exams.map((d) => d.at)).toEqual(a.exams.map((d) => d.at))
    expect(b.exams.findIndex((d) => d.id === b.active)).toBe(1)
    const strip = (s: typeof a) => toSeries(s, { locale: 'es', upTo: 2 }).exams.map((e) => ({ ...e.exam, meta: { provenance: e.exam.meta.provenance } }))
    expect(strip(b)).toEqual(strip(a))
    expect(b.exams[1].state.entries['/signs/cognition/moca'].v).toBe(21)
    expect(evolutionOf(b, 'es')?.text).toBe(evolutionOf(a, 'es')?.text)
    expect(fileName(a)).toBe('neurospot-2026-06-12.json')
  })
  it('unknown fields and impossible values are left out and counted', () => {
    const o = fromFile(edit((j) => { j.exams[0].entries['/x/y'] = { v: 'a', src: 'form', ok: true }; j.exams[0].entries['/motor/groups/elbow_flexion/R'].v = '9'; j.exams[0].entries['/signs/cognition/mmse'] = { v: 99, src: 'form', ok: true } }))
    expect(o.skipped).toBe(3); expect(o.series.exams[0].state.entries['/motor/groups/elbow_flexion/R']).toBeUndefined()
  })
  it('files saved when these fields lived under /notes still open whole', () => {
    const o = fromFile(edit((j) => { Object.assign(j.exams[0].entries, { '/notes/movement/chorea/L': { v: 'present', src: 'form', ok: true }, '/notes/sensory/topognosis/L': { v: 'normal', src: 'form', ok: true } }) }))
    const e = o.series.exams[0].state.entries
    expect(o.skipped).toBe(0); expect(e['/signs/movement/chorea/L'].v).toBe('present'); expect(e['/sensory/cortical/topognosis/L'].v).toBe('intact')
  })
  it('anything that is not one of our files is refused', () => {
    for (const bad of ['', '{}', '[]', 'hola', JSON.stringify(src), edit((j) => { j.exams = [] }), edit((j) => { j.exams[0].at = 'ayer' }), edit((j) => { j.exams[1].at = j.exams[0].at }), edit((j) => { j.onset.at = '2027-01' })]) expect(() => fromFile(bad), bad.slice(0, 40)).toThrow()
  })
})

it('rejects arrays and restores replaced defaults after reopening', () => {
  expect(() => fromFile(edit(j => { j.exams[0].entries = [] }))).toThrow()
  const ptr = '/motor/groups/elbow_flexion/R'
  const s = seriesReducer(initialSeries(), { type: 'set', ptr, v: '3' })
  expect(fromFile(toFile(s)).series.exams[0].state.entries[ptr].replacedDefault).toBe('5')
})

it('reconciles an inconsistent default sensory summary on import', () => {
  const j = JSON.parse(toFile(initialSeries()))
  j.exams[0].entries['/sensory/level/pain_temp/L'] = { v: 'T10', src: 'form', ok: true }
  const { series, skipped } = fromFile(JSON.stringify(j))
  expect(skipped).toBe(0)
  expect(series.exams[0].state.entries['/sensory/overall/pain_temp'].v).toBe('abnormal')
})
