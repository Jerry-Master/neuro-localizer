import { describe, expect, it } from 'vitest'
import { lookupLeaf, SECTIONS } from '../src/catalog/catalog'
import { abnormalCount, DEFAULT_SECTIONS, defaultPatches, initialState, NOT_BY_DEFAULT, notByDefault, sectionSummary, untouchedSections } from '../src/model/defaults'
import { FIELDS } from '../src/catalog/catalog'
import { dtrAsymmetry } from '../src/components/FieldRow'
import { isDefault } from '../src/model/types'
import { SCHEMA_ACCEPTS_DEFAULT, serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { validateExam } from '../src/model/validate'

const sec = (id: string) => SECTIONS.find((s) => s.id === id)!
const send = (st: ReturnType<typeof initialState>) => serialize(st, { locale: 'es', examId: 'ex-test', createdAt: '2026-11-28T18:00:00+01:00' })

describe('normal por defecto', () => {
  it('each default section starts as explicit normal values and is sent as such', () => {
    const st = initialState()
    const exam = send(st)
    expect(validateExam(exam).raw).toEqual([])
    expect(exam.motor.groups.elbow_flexion.R).toBe('5')
    expect(exam.reflexes.deep_tendon.biceps.L).toBe('2+')
    expect(exam.cranial_nerves).toBeDefined()
    expect(exam.coordination).toBeDefined()
    expect(exam.gait).toBeUndefined() // marcha y Romberg: not by default
    expect(exam.sensory.overall.pain_temp).toBe('normal')
    expect(exam.mental_status).toBeUndefined() // not in the default list: not examined
    for (const id of DEFAULT_SECTIONS) {
      const sum = sectionSummary(sec(id), st.entries, 'es')
      expect(sum).toMatchObject({ status: 'normal', confirmed: 0 })
      expect(sum.text).toBe(`${sum.byDefault} normales sin confirmar`)
    }
    expect(Object.values(st.entries).every(isDefault)).toBe(true)
    expect(sectionSummary(sec('mental'), st.entries, 'es').text).toBe('No explorado · no se envía')
    expect(abnormalCount(st.entries)).toBe(0)
    // exam 0.2.2 on disk accepts 'default': untouched defaults go out as such (Ajv strict above).
    expect(SCHEMA_ACCEPTS_DEFAULT).toBe(true)
    expect(new Set(Object.values(exam.meta.provenance))).toEqual(new Set(['default']))
    expect(exam.meta.input_methods).toEqual(['form'])
  })

  it('jaw jerk 0 or 1+ is not abnormal; only 3+/4+ are (UI-B-10, ALG-B-01)', () => {
    for (const v of ['0', '1+']) {
      const st = reducer(initialState(), { type: 'set', ptr: '/reflexes/jaw_jerk', v })
      expect(sectionSummary(sec('reflexes'), st.entries, 'es').status).not.toBe('abnormal')
      expect(abnormalCount(st.entries)).toBe(0)
    }
    const brisk = reducer(initialState(), { type: 'set', ptr: '/reflexes/jaw_jerk', v: '3+' })
    expect(sectionSummary(sec('reflexes'), brisk.entries, 'es').status).toBe('abnormal')
  })

  it('one abnormal tap changes only that value and the one-line summary says it', () => {
    let st = initialState()
    st = reducer(st, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '3' })
    expect(sectionSummary(sec('motor'), st.entries, 'es')).toMatchObject({ status: 'abnormal', text: 'Fuerza 3/5 en flexión de codo derecho' })
    expect(abnormalCount(st.entries)).toBe(1)
    const exam = send(st)
    expect(exam.motor.groups.elbow_flexion).toEqual({ R: '3', L: '5' })
  })

  it('dictated findings replace defaults without a conflict and still need confirmation', () => {
    let st = initialState()
    st = reducer(st, { type: 'import', src: 'voice', text: 'Babinski derecho', findings: [{ ptr: '/reflexes/plantar/R', v: 'extensor', raw: 'Babinski derecho' }], pending: [], unparsed: [] })
    expect(st.pending).toEqual([])
    expect(st.entries['/reflexes/plantar/R']).toMatchObject({ v: 'extensor', src: 'voice', ok: false })
    expect(() => send(st)).toThrow()
  })

  it('a sensory level turns the default modality summary into altered', () => {
    let st = initialState()
    st = reducer(st, { type: 'set', ptr: '/sensory/level/pain_temp/L', v: 'T10' })
    expect(st.entries['/sensory/overall/pain_temp'].v).toBe('abnormal')
    st = reducer(st, { type: 'clear', ptr: '/sensory/level/pain_temp/L' })
    expect(st.entries['/sensory/overall/pain_temp'].v).toBe('normal')
  })
})

describe('No explorado (un toque por sección)', () => {
  it('removes everything of the section from what is sent, and the summary says so', () => {
    let st = initialState()
    st = reducer(st, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '3' })
    st = reducer(st, { type: 'sectionUnexplored', section: 'motor' })
    expect(Object.keys(st.entries).some((p) => lookupLeaf(p)?.ref.section.id === 'motor')).toBe(false)
    const exam = send(st)
    expect(exam.motor).toBeUndefined()
    expect(exam.reflexes.deep_tendon.biceps.R).toBe('2+')
    const s = sectionSummary(sec('motor'), st.entries, 'es')
    expect(s).toMatchObject({ status: 'unexplored', text: 'No explorado · no se envía' })
    expect(s.text).not.toBe(sectionSummary(sec('reflexes'), st.entries, 'es').text)
  })

  it('«Todo normal» brings the section back as explicit normal', () => {
    let st = reducer(initialState(), { type: 'sectionUnexplored', section: 'coordination' })
    st = reducer(st, { type: 'sectionNormal', section: 'coordination' })
    expect(sectionSummary(sec('coordination'), st.entries, 'es').status).toBe('normal')
    expect(send(st).coordination).toBeDefined()
  })

  it('new examination resets to the defaults', () => {
    const st = reducer(reducer(initialState(), { type: 'sectionUnexplored', section: 'cranial' }), { type: 'reset' })
    expect(sectionSummary(sec('cranial'), st.entries, 'es').status).toBe('normal')
  })
})

describe('provenance de los valores por defecto (exam 0.3.0)', () => {
  const at = (st: ReturnType<typeof initialState>, o: object) => serialize(st, { locale: 'es', examId: 'ex', createdAt: '2026-11-28T18:30:00+01:00', ...o }).meta.provenance
  it('untouched defaults → default; touched → form; final-check confirmation → form', () => {
    const st = reducer(initialState(), { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '5' })
    const p = at(st, { acceptsDefault: true })
    expect(p['/motor/groups/elbow_flexion/R']).toBe('form')
    expect(p['/motor/groups/elbow_flexion/L']).toBe('default')
    const c = at(st, { acceptsDefault: true, confirmDefaults: true })
    expect(new Set(Object.values(c))).toEqual(new Set(['form']))
    // Schema without 'default' (0.2.1): always form, Ajv strict stays green.
    expect(new Set(Object.values(at(st, { acceptsDefault: false })))).toEqual(new Set(['form']))
    expect(validateExam(serialize(st, { locale: 'es' })).raw).toEqual([])
  })
  it('real schema 0.3.0 + Ajv strict: default / form / checkbox', () => {
    const st = reducer(initialState(), { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '4' })
    const plain = serialize(st, { locale: 'es' })
    expect(plain.schema_version).toBe('0.3.0')
    expect(validateExam(plain).raw).toEqual([])
    expect(plain.meta.provenance['/motor/groups/elbow_flexion/R']).toBe('form')
    expect(plain.meta.provenance['/motor/groups/elbow_flexion/L']).toBe('default')
    const confirmed = serialize(st, { locale: 'es', confirmDefaults: true })
    expect(validateExam(confirmed).raw).toEqual([])
    expect(new Set(Object.values(confirmed.meta.provenance))).toEqual(new Set(['form']))
  })
  it('summary «N normales confirmados · M normales sin confirmar» and the untouched list of the final check', () => {
    const st = reducer(initialState(), { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '5' })
    const m = sectionSummary(sec('motor'), st.entries, 'es')
    expect(m.text).toBe(`1 normal confirmado · ${m.byDefault} normales sin confirmar`)
    const names = untouchedSections(st.entries).map((s) => s.id)
    expect(names).not.toContain('motor')
    expect(names).toEqual(expect.arrayContaining(['cranial', 'reflexes', 'sensory', 'coordination']))
  })
})

describe('D · I · Bilateral: each side keeps its own value', () => {
  const fl = (ptr: string) => lookupLeaf(ptr)!.ref.field
  it('MRC 4 I / 5 D and ROT 3+ D / 2+ I are sent per side, with the asymmetry badge on ROT', () => {
    let st = initialState()
    st = reducer(st, { type: 'set', ptr: '/motor/groups/elbow_flexion/L', v: '4' })
    st = reducer(st, { type: 'set', ptr: '/reflexes/deep_tendon/biceps/R', v: '3+' })
    const exam = serialize(st, { locale: 'es' })
    expect(exam.motor.groups.elbow_flexion).toEqual({ L: '4', R: '5' })
    expect(exam.reflexes.deep_tendon.biceps).toEqual({ R: '3+', L: '2+' })
    const b = fl('/reflexes/deep_tendon/biceps/R')
    expect(dtrAsymmetry(b, '3+', '2+')).toEqual({ r: '3+', l: '2+' })
    expect(dtrAsymmetry(b, '2+', '2+')).toBeNull()
    expect(dtrAsymmetry(b, '3+', undefined)).toBeNull()
    expect(dtrAsymmetry(fl('/motor/groups/elbow_flexion/L'), '4', '5')).toBeNull() // MRC < 5 is abnormal by itself: no badge
  })
})

describe('NOT_BY_DEFAULT (MedBot/VP): start as «No explorado»', () => {
  const all = () => DEFAULT_SECTIONS.flatMap((id) => defaultPatches(id).map((p) => p.ptr))
  it('every entry maps to real catalog fields', () => {
    for (const x of NOT_BY_DEFAULT) expect(FIELDS.some(({ field }) => (x.endsWith('/') ? field.ptr.startsWith(x) : field.ptr === x)), x).toBe(true)
  })
  it('none of them is sent at rest', () => {
    const ptrs = all()
    for (const p of ptrs) expect(notByDefault(p.replace(/\/(L|R)(?=\/|$)/, '/{S}')), p).toBe(false)
    const exam = send(initialState())
    expect(exam.cranial_nerves.II?.fundus).toBeUndefined()
    expect(exam.cranial_nerves.II?.visual_fields).toBeUndefined()
    expect(exam.reflexes.plantar).toBeUndefined()
    expect(exam.reflexes.clonus).toBeUndefined()
    expect(exam.reflexes.superficial).toBeUndefined()
    expect(exam.reflexes.frontal_release).toBeUndefined()
    expect(exam.sensory.overall).toEqual({ pain_temp: 'normal', light_touch: 'normal' })
    expect(exam.sensory.level).toBeUndefined()
    expect(exam.sphincters).toBeUndefined()
    expect(exam.gait).toBeUndefined()
    expect(DEFAULT_SECTIONS).not.toContain('gait') // no gait field left by default
    expect(exam.cranial_nerves.II.acuity).toEqual({ R: 'normal', L: 'normal' }) // the rest of CN II stays
  })
})

describe('«Sustituye el normal por defecto»', () => {
  it('form: an abnormal value over a default is flagged; back to normal clears it', () => {
    let st = reducer(initialState(), { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '3' })
    expect(st.entries['/motor/groups/elbow_flexion/R'].replacedDefault).toBe('5')
    st = reducer(st, { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '5' })
    expect(st.entries['/motor/groups/elbow_flexion/R'].replacedDefault).toBeUndefined()
  })
  it('voice / photo: flagged in Revisar y confirmar, kept on confirm, default restored on discard', () => {
    const imp = (src: 'voice' | 'ocr') => reducer(initialState(), { type: 'import', src, text: 'x', findings: [{ ptr: '/reflexes/deep_tendon/patellar/L', v: '4+' }], pending: [], unparsed: [] })
    for (const src of ['voice', 'ocr'] as const) {
      let st = imp(src)
      expect(st.entries['/reflexes/deep_tendon/patellar/L']).toMatchObject({ v: '4+', ok: false, replacedDefault: '2+' })
      const kept = reducer(st, { type: 'confirm', ptr: '/reflexes/deep_tendon/patellar/L' })
      expect(kept.entries['/reflexes/deep_tendon/patellar/L'].replacedDefault).toBe('2+')
      st = reducer(st, { type: 'discard', ptr: '/reflexes/deep_tendon/patellar/L' })
      expect(st.entries['/reflexes/deep_tendon/patellar/L']).toMatchObject({ v: '2+', src: 'default' })
    }
  })
  it('reconcile: the default sensory modality flagged when a finding contradicts it', () => {
    let st = reducer(initialState(), { type: 'set', ptr: '/sensory/level/pain_temp/L', v: 'T10' })
    expect(st.entries['/sensory/overall/pain_temp']).toMatchObject({ v: 'abnormal', replacedDefault: 'normal' })
    st = reducer(st, { type: 'clear', ptr: '/sensory/level/pain_temp/L' })
    expect(st.entries['/sensory/overall/pain_temp'].replacedDefault).toBeUndefined()
  })
  it('not flagged when nothing default was replaced', () => {
    const st = reducer(initialState(), { type: 'set', ptr: '/reflexes/plantar/R/response', v: 'extensor' })
    expect(st.entries['/reflexes/plantar/R/response'].replacedDefault).toBeUndefined()
  })
})
