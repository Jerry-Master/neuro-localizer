import { describe, expect, it } from 'vitest'
import { initialState } from '../src/model/defaults'
import { serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { runEngineSync } from '../src/engine/run'
import { present } from '../src/result/present'
import { buildGraph } from '../src/components/DecisionGraph'
import { countText, sectionSummary } from '../src/model/defaults'
import { SECTIONS } from '../src/catalog/catalog'
import { ux } from '../src/i18n/ux'
import { parseText } from '../src/parse/parser'
import { SYNDROMES } from '../src/catalog/catalog'

const run = (...acts: any[]) => { let st = initialState(); for (const a of acts) st = reducer(st, a); const exam = serialize(st, { locale: 'es' }); return { st, exam, out: runEngineSync(exam) } }

describe('resultado: el título no contradice al estado del motor', () => {
  it('«undetermined» (heminegligencia izquierda sola): no hay titular localizado; el grafo no marca ninguna hipótesis como principal', () => {
    const { out, exam } = run({ type: 'set', ptr: '/mental_status/neglect/side', v: 'L' })
    expect(out.status).toBe('undetermined')
    expect(present(out).headline).toBe('undetermined')
    const g = buildGraph(out, exam, 'es')
    expect(g.nodes.filter((n) => n.tone === 'hyp-main')).toEqual([])
    expect(g.nodes.find((n) => n.id === 'r')!.label).toBe(ux('graph.res.undetermined', 'es'))
    expect(g.edges.filter((e) => e.to === 'r')).toEqual([])
  })
  it('«low_confidence» o «localized»: el titular localizado se mantiene (con su aviso de baja confianza)', () => {
    expect(present({ status: 'low_confidence', hypotheses: [{ id: 'a', confidence: 0.4 }] }).headline).toBe('approximate')
    expect(present({ status: 'localized', hypotheses: [{ id: 'a', confidence: 0.9 }] }).headline).toBe('localized')
    expect(present({ status: 'insufficient_data', hypotheses: [] }).headline).toBe('none')
  })
})

describe('recuentos en lenguaje clínico', () => {
  it('«N alterados · M normales confirmados · K normales sin confirmar»', () => {
    const { st } = run({ type: 'set', ptr: '/reflexes/plantar/R/response', v: 'extensor' })
    const reflexes = SECTIONS.find((s) => s.id === 'reflexes')!
    const txt = countText(sectionSummary(reflexes, st.entries, 'es'), 'es')
    expect(txt).toMatch(/^1 alterado/)
    expect(txt).not.toMatch(/por defecto|hallazgos/)
    expect(txt).toMatch(/normales? sin confirmar/)
  })
})

describe('léxico de MedBot en el diccionario', () => {
  it('trae las entradas generadas (ocultas, sin confirmar) y la ranura sigue abierta', () => {
    expect(SYNDROMES.filter((p) => p.id.startsWith('mb_')).length).toBeGreaterThan(30)
    expect(SYNDROMES.filter((p) => p.id.startsWith('mb_')).every((p) => p.hidden)).toBe(true)
  })
  it('frases del léxico que antes no se leían', () => {
    const ptrs = (t: string) => { const o = parseText(t); return [...o.findings.map((f) => f.ptr), ...o.pending.flatMap((q) => q.options.flatMap((x) => x.patch.map((p) => p.ptr)))] }
    expect(ptrs('lagoftalmos derecho')).toContain('/cranial_nerves/VII/eye_closure/R')
    expect(ptrs('síndrome de Benedikt derecho')).toContain('/cranial_nerves/eom/cn3_palsy/R')
    expect(parseText('lagoftalmos derecho').unparsed).toEqual([])
  })
})

describe('headline del motor 0.4.1 (tolerante)', () => {
  const hyps = [{ id: 'a', confidence: 0.2, structure: { label: 'corteza parietal derecha' } }, { id: 'b', confidence: 0.1, structure: { label: 'tálamo derecho' } }]
  it('si llega headline, manda su view y su label (ya en el idioma del examen)', async () => {
    const { present, headlineTitle, discriminateExams } = await import('../src/result/present')
    const out = { status: 'undetermined', hypotheses: hyps, headline: { view: 'undetermined', label: null }, suggested_exams: [{ code: 'DISCRIMINATE', pointer: '/cranial_nerves/II/visual_fields', if_normal: 'a', if_abnormal: 'b', reason: 'R' }, { code: 'EXAMINE_SECTION', pointer: '/gait' }] }
    expect(present(out)).toMatchObject({ headline: 'undetermined', undetermined: true })
    const u = (k: string, p?: any) => (k === 'headline.approx' ? 'Aprox: ' : `${p.n} lesiones: `)
    expect(headlineTitle(out, 'undetermined', u as any)).toBeUndefined()
    expect(headlineTitle({ headline: { view: 'localized', label: 'Parietal D' } }, 'localized', u as any)).toBe('Parietal D')
    expect(headlineTitle({ headline: { view: 'approximate', label: 'Parietal D' } }, 'approximate', u as any)).toBe('Aprox: Parietal D')
    expect(headlineTitle({ headline: { view: 'multifocal', label: 'A + B' } }, 'multifocal', u as any)).toBe('2 lesiones: A + B')
    expect(headlineTitle({ headline: { view: 'undetermined_height', label: 'SNC, lado derecho' } }, 'undetermined_height', u as any)).toBeUndefined()
    const d = discriminateExams(out, 'es')
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({ pointer: '/cranial_nerves/II/visual_fields', reason: 'R' })
    expect(d[0].ifNormal).toBeTruthy(); expect(d[0].ifAbnormal).toBeTruthy()
    expect(present({ status: 'localized', hypotheses: hyps, headline: { view: 'approximate', label: 'Localización aproximada: parietal derecho' } })).toMatchObject({ headline: 'approximate', lowStatus: true })
    expect(present({ status: 'multifocal', hypotheses: hyps, multifocal: { lesions: ['a'] }, headline: { view: 'multifocal', label: '2 lesiones: A + B' } }).headline).toBe('multifocal')
  })
  it('sin headline (motor anterior) se mantiene el comportamiento actual, sin la contradicción', async () => {
    const { present, discriminateExams } = await import('../src/result/present')
    expect(discriminateExams({})).toEqual([])
    expect(present({ status: 'undetermined', hypotheses: hyps }).headline).toBe('undetermined')
    expect(present({ status: 'undetermined', hypotheses: hyps, summary: { indeterminate: 'height' } }).headline).toBe('undetermined_height')
  })
})
