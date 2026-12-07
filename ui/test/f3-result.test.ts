import { describe, expect, it } from 'vitest'
import { ENGINE_VERSION, RULESET_VERSION, SCHEMA_VERSION } from '../../algo/src/index.ts'
import { initialState } from '../src/model/defaults'
import { serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { runEngineSync } from '../src/engine/run'
import { contractVersion, discriminateExams, headlineTitle, present } from '../src/result/present'
import { buildGraph } from '../src/components/DecisionGraph'
import { countText, sectionSummary } from '../src/model/defaults'
import { SECTIONS } from '../src/catalog/catalog'
import { ux } from '../src/i18n/ux'
import { parseText } from '../src/parse/parser'
import { SYNDROMES } from '../src/catalog/catalog'

const run = (...acts: any[]) => { let st = initialState(); for (const a of acts) st = reducer(st, a); const exam = serialize(st, { locale: 'es' }); return { st, exam, out: runEngineSync(exam) } }

describe('resultado: el título no contradice al estado del motor', () => {
  it('«undetermined» (Babinski aislado): no hay titular localizado; el grafo no marca ninguna hipótesis como principal', () => {
    const { out, exam } = run({ type: 'set', ptr: '/reflexes/plantar/R/response', v: 'extensor' })
    expect(out.schema_version).toBe(SCHEMA_VERSION)
    expect(out.status).toBe('undetermined')
    expect(out.headline?.view).toBe('undetermined')
    expect(out.headline?.label).toBeFalsy()
    expect(present(out).headline).toBe('undetermined')
    expect(headlineTitle(out, present(out).headline, (k, q) => k + JSON.stringify(q ?? {}))).toBeUndefined()
    const g = buildGraph(out, exam, 'es')
    expect(g.nodes.filter((n) => n.tone === 'hyp-main')).toEqual([])
    expect(g.nodes.find((n) => n.id === 'r')!.label).toBe(ux('graph.res.undetermined', 'es'))
    expect(g.edges.filter((e) => e.to === 'r')).toEqual([])
  })
  it('heminegligencia izquierda aislada: el motor actual localiza; el título es la etiqueta y no se contradice con una abstención', () => {
    const { out } = run({ type: 'set', ptr: '/mental_status/neglect/side', v: 'L' })
    expect(out.status).toBe('localized')
    expect(present(out).headline).toBe('localized')
    expect(headlineTitle(out, present(out).headline, (k, q) => k + JSON.stringify(q ?? {}))).toBe(out.headline.label)
    expect(out.headline.label).toMatch(/parietal/i)
    expect(String(out.headline.label)).not.toMatch(/no puedo localizar/i)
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

describe('contrato 0.4.1 e ids de DISCRIMINATE', () => {
  it('la compatibilidad se lee de schema_version, no de engine.version ni ruleset_version', () => {
    const { out } = run({ type: 'set', ptr: '/reflexes/plantar/R/response', v: 'extensor' })
    expect(contractVersion(out)).toBe(SCHEMA_VERSION)
    expect(out.engine.version).toBe(ENGINE_VERSION)
    expect(out.engine.ruleset_version).toBe(RULESET_VERSION)
    const lied = { ...out, engine: { version: '9.9.9', ruleset_version: '9.9.9' } }
    expect(present(lied).headline).toBe(present(out).headline)
    expect(contractVersion(lied)).toBe(SCHEMA_VERSION)
  })
  it('if_normal e if_abnormal (h1, h2…) se resuelven a short_label; el id no sale y el reason es el fallback', () => {
    const hyps = [
      { id: 'h1', structure: { label: 'Corteza parietal inferior derecha (no dominante)', short_label: 'Corteza parietal inferior derecha' } },
      { id: 'h2', structure: { label: 'Tálamo derecho', short_label: 'Tálamo derecho' } },
    ]
    const d = discriminateExams({
      hypotheses: hyps,
      suggested_exams: [
        { code: 'DISCRIMINATE', pointer: '/cranial_nerves/VII/lower_face/R', if_normal: 'h1', if_abnormal: 'h2', reason: 'Frase del motor' },
        { code: 'DISCRIMINATE', pointer: '/cranial_nerves/XII/atrophy/L', if_normal: 'h9', reason: 'Solo reason' },
      ],
    }, 'es')
    expect(d[0]).toMatchObject({ ifNormal: 'Corteza parietal inferior derecha', ifAbnormal: 'Tálamo derecho', reason: 'Frase del motor' })
    expect(JSON.stringify(d)).not.toMatch(/"h1"|"h2"|"h9"/)
    expect(d[1].ifNormal).toBeUndefined()
    expect(d[1].reason).toBe('Solo reason')
    const vis = [d[0].ifNormal, d[0].ifAbnormal, d[0].reason, d[1].reason, d[1].ifNormal, d[1].ifAbnormal].filter(Boolean).join(' ')
    expect(vis).not.toMatch(/\bh[0-9]+\b/)
    expect(vis).not.toContain(ENGINE_VERSION)
    expect(vis).not.toContain(RULESET_VERSION)
  })
})
