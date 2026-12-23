import { describe, expect, it } from 'vitest'
import { runEngineSync } from '../src/engine/run'
import { serialize } from '../src/model/exam'
import { initialState } from '../src/model/defaults'
import { reducer } from '../src/model/store'
import { parseText } from '../src/parse/parser'
import { timedParts } from '../src/parse/when'

const read = (s: string) => Object.fromEntries(parseText(s).findings.map((f) => [f.ptr.replace('/cranial_nerves/VIII/', ''), f.v]))

describe('tuning-fork tests (UI-F-16)', () => {
  it('hearing loss, Rinne and Weber in one sentence, in any order', () => {
    expect(read('hipoacusia derecha, Rinne negativo derecho')).toEqual({ 'hearing/R': 'reduced', 'rinne/R': 'negative' })
    expect(read('hipoacusia izquierda rinne negativo izquierdo weber a la izquierda')).toEqual({ 'hearing/L': 'reduced', 'rinne/L': 'negative', weber: 'lateralizes_L' })
    expect(read('Weber centrado, Rinne positivo en ambos oídos')).toEqual({ weber: 'midline', 'rinne/R': 'positive', 'rinne/L': 'positive' })
    expect(read('Rinne derecho negativo, izquierdo positivo')).toEqual({ 'rinne/R': 'negative', 'rinne/L': 'positive' })
    expect(read('cofosis izquierda')).toEqual({ 'hearing/L': 'absent' })
  })
  it('without a side it asks; a denial is normal and does not swallow what follows', () => {
    expect(parseText('Rinne negativo').pending[0].question.es).toBe('Rinne negativo: ¿qué lado?')
    expect(read('sin hipoacusia ni disartria')).toEqual({ 'hearing/R': 'normal', 'hearing/L': 'normal', '/speech/dysarthria': 'absent' })
  })
  it('the midbrain syndrome is still the eponym', () => { expect(read('síndrome de Weber derecho')).toHaveProperty('/cranial_nerves/eom/cn3_palsy/R') })
  it('conductive hearing loss (LOC-CRS-070) can be reached by dictation alone', () => {
    const p = parseText('hipoacusia derecha, Rinne negativo derecho, Weber a la derecha')
    let s = initialState(); s = reducer(s, { type: 'import', src: 'voice', text: '', findings: p.findings, pending: p.pending, unparsed: p.unparsed })
    for (const ptr of Object.keys(s.entries)) s = { ...s, entries: { ...s.entries, [ptr]: { ...s.entries[ptr], ok: true } } }
    const out: any = runEngineSync(serialize(s, { locale: 'es', allowOpen: true }) as any)
    expect(out.hypotheses.map((h: any) => h.rule_ids[0])).toContain('LOC-CRS-070')
  })
})

describe('time expressions (UI-F-20)', () => {
  const base = { onset: '2026-03-14', active: '2026-03-14T08:00', now: '2026-06-20T10:00' }
  const at = (s: string, b: any = base) => timedParts(s, b).map((p) => [p.when?.at ?? p.when?.problem ?? null, p.text])
  it('counts from onset, from today or from the previous date', () => {
    expect(at('a los cinco días espasticidad en piernas')).toEqual([['2026-03-19', 'espasticidad en piernas']])
    expect(at('Hace dos meses, afasia de Broca')).toEqual([['2026-04', 'afasia de Broca']])
    expect(at('al inicio paraplejia flácida, a los 5 días Babinski bilateral y dos semanas después clonus')).toEqual([[null, 'al inicio paraplejia flácida'], ['2026-03-19', 'Babinski bilateral y'], ['2026-04-02', 'clonus']])
    expect(at('ayer fuerza 3/5')).toEqual([['2026-06-19', 'fuerza 3/5']])
  })
  it('written dates: without a year, the last one that is not in the future', () => {
    expect(at('el 15 de abril fuerza 4/5')[0][0]).toBe('2026-04-15'); expect(at('el 15 de diciembre fuerza 4/5')[0][0]).toBe('2025-12-15')
    expect(at('en enero de 2026 exploración normal')[0][0]).toBe('2026-01'); expect(at('el 31 de abril nistagmo')[0][0]).toBe('vague')
  })
  it('an expression at the end dates what was said before it', () => { expect(at('fuerza 3/5 en deltoides derecho hace 3 semanas')).toEqual([['2026-05-30', 'fuerza 3/5 en deltoides derecho']]) })
  it('never guesses: a duration is not a date, no onset or a month-only onset says so, and an expression can be dismissed', () => {
    expect(at('cefalea desde hace dos meses')).toEqual([[null, 'cefalea desde hace dos meses']])
    expect(at('a los 5 días Babinski', { ...base, onset: undefined })[0][0]).toBe('noOnset')
    expect(at('a los 5 días Babinski', { ...base, onset: '2025-12' })[0][0]).toBe('vague')
    expect(timedParts('a los 5 días Babinski', base, new Set([0]))).toEqual([{ when: null, text: 'a los 5 días Babinski' }])
  })
})
