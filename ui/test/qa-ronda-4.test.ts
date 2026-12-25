// 0.23.0: interface points of the fourth QA round.
import { describe, expect, it } from 'vitest'
import { fieldName, leafLabel } from '../src/model/format'
import { evidencePhrases } from '../src/result/evidence'
import { lookupLeaf } from '../src/catalog/catalog'
import { runEngineSync } from '../src/engine/run'
import { parseText } from '../src/parse/parser'

const PTR = '/motor/fasciculations/knee_extension/R'
const exam = { schema_version: '0.3.0', motor: { groups: { knee_extension: { R: '3' } }, fasciculations: { knee_extension: { R: 'present' } } } }

describe('atrophy and fasciculations keep their name everywhere', () => {
  it('label and field name', () => {
    expect(leafLabel(PTR, 'es')).toMatch(/^Fasciculaciones · Extensión de rodilla/)
    expect(fieldName(lookupLeaf(PTR)!.ref.field, 'es')).toBe('Fasciculaciones · Extensión de rodilla')
    expect(fieldName(lookupLeaf('/motor/groups/knee_extension/R')!.ref.field, 'es')).toBe('Extensión de rodilla')
  })
  it('sentence of the result', () => {
    const out = runEngineSync(exam) as any
    const h = { ...out.hypotheses[0], explains: [PTR] }
    expect(evidencePhrases(h, exam, 'es').map((x) => x.text).join()).toMatch(/fasciculaciones/i)
  })
})

describe('a dictated grade is not asked again', () => {
  const read = (s: string) => { const o = parseText(s); return { f: Object.fromEntries(o.findings.map((x) => [x.ptr, x.v])), ask: o.pending.map((q) => q.question.es) } }
  it('foot drop 2/5', () => {
    const o = read('Pie caído derecho 2/5')
    expect(o.f).toEqual({ '/motor/groups/ankle_dorsiflexion/R': '2' }); expect(o.ask).toEqual([])
  })
  it('hemiparesis 3/5, on its own side only', () => {
    const o = read('hemiparesia izquierda 3/5')
    expect(o.f['/motor/groups/hip_flexion/L']).toBe('3'); expect(Object.keys(o.f).some((p) => p.endsWith('/R'))).toBe(false); expect(o.ask).toEqual([])
  })
  it('the rest of the sentence is still asked', () => {
    const o = read('Pie caído derecho 2/5 con hipoestesia en el dorso del pie')
    expect(o.f['/motor/groups/ankle_dorsiflexion/R']).toBe('2'); expect(o.ask).toHaveLength(1)
  })
  it('without a grade, or with two, the question stays', () => {
    expect(read('Pie caído derecho').ask).toHaveLength(1)
    expect(read('hemiparesia derecha 3/5 y 2/5').f).toEqual({})
  })
})
