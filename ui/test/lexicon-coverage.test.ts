// Every textbook/clinical term in lexicon-data.json is recognized from a sample phrase, every option it proposes
// writes a schema-valid exam, it never writes a finding without confirmation, and each entry has a cited source.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import data from '../src/parse/lexicon-data.json'
import { parseText } from '../src/parse/parser'
import { setAt } from '../src/model/pointer'
import { validateExam } from '../src/model/validate'

const SAMPLE: Record<string, string> = {
  tromner: 'Trömner positivo izquierdo', papilledema: 'papiledema bilateral', 'central-scotoma': 'escotoma central derecho',
  'urinary-incontinence': 'incontinencia urinaria', fatigability: 'fatigabilidad', 'generalized-hyperreflexia': 'hiperreflexia generalizada',
  areflexia: 'arreflexia', spasticity: 'espasticidad en pierna derecha', 'nasal-voice': 'voz nasal', ageusia: 'ageusia derecha',
  'drags-leg': 'arrastra la pierna izquierda', 'hand-falls': 'se le cae la mano derecha', tinel: 'Tinel positivo en muñeca derecha',
  phalen: 'Phalen positivo derecho', froment: 'Froment positivo izquierdo', lasegue: 'Lasègue positivo izquierdo', bragard: 'Bragard positivo derecho',
  lhermitte: 'signo de Lhermitte', chorea: 'corea', athetosis: 'atetosis', dystonia: 'distonía', asterixis: 'asterixis',
  myotonia: 'miotonía de percusión', palilalia: 'palilalia', 'rest-tremor': 'temblor de reposo derecho', vertigo: 'vértigo',
}
const ENTRIES = (data as { entries: { id: string; kind: string }[] }).entries
const base = (ptrs: string[]) => ({ schema_version: '0.3.0', meta: { exam_id: 'lex', locale: 'es', confirmed_by_user: true, provenance: Object.fromEntries(ptrs.map((p) => [p, 'voice'])) } })

describe('lexicon-data: textbook terms', () => {
  it('every entry has a sample phrase and a cited source', () => {
    for (const e of ENTRIES) {
      expect(SAMPLE[e.id], e.id).toBeTruthy()
      expect(existsSync(`../evidence/lexicon/${e.id}.json`), `evidence/lexicon/${e.id}.json`).toBe(true)
      expect(JSON.parse(readFileSync(`../evidence/lexicon/${e.id}.json`, 'utf8')).sources.length, e.id).toBeGreaterThan(0)
    }
  })
  for (const e of ENTRIES) it(`${e.id}: «${SAMPLE[e.id]}» recognized, never auto-written, options valid`, () => {
    const o = parseText(SAMPLE[e.id])
    if (e.kind !== 'alias') expect(o.unresolved ?? [], 'not sent to the model as unknown').not.toContain(SAMPLE[e.id])
    expect(o.findings.length + o.pending.length).toBeGreaterThan(0)
    if (e.kind === 'patch') {
      expect(o.findings).toEqual([])
      const opts = o.pending.flatMap((q) => q.options)
      expect(opts.length).toBeGreaterThan(0)
      for (const op of opts) {
        const ex: any = base(op.patch.map((p) => p.ptr)); op.patch.forEach((p) => setAt(ex, p.ptr, p.v))
        expect(validateExam(ex).raw, JSON.stringify(op.patch)).toEqual([])
      }
    }
  })
  it('a denied term is not proposed as present', () => {
    const o = parseText('sin espasticidad')
    expect(o.findings).toEqual([])
    expect(o.pending.flatMap((q) => q.options)).toEqual([])
  })
})
