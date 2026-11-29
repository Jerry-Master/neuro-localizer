import { describe, expect, it } from 'vitest'
import { initialState } from '../src/model/defaults'
import { serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { runEngineSync } from '../src/engine/run'
import { examineSections, isCoarse, present, scaleOf, unexplainedPhrases } from '../src/result/present'

const run = (st = initialState()) => { const exam = serialize(st, { locale: 'es' }); return { exam, out: runEngineSync(exam) } }

describe('result view, contract 0.2.2', () => {
  it('undetermined (Babinski alone, 0.4.0 open world): «no lo sé», coarse hypothesis, engine buckets', () => {
    const { out } = run(reducer(initialState(), { type: 'set', ptr: '/reflexes/plantar/R/response', v: 'extensor' }))
    expect(out.status).toBe('undetermined')
    expect(out.unknown_mass).toBeGreaterThan(out.hypotheses[0].confidence)
    const p = present(out)
    expect(p).toMatchObject({ status: 'ok', lowStatus: false, low: false, undetermined: true })
    expect(p.unknown).toBe(out.unknown_mass)
    expect(isCoarse(p.main)).toBe(true)
    expect(scaleOf(p.main, out.hypotheses)).toBe(p.main.compatibility)
  })
  it('uses the engine bucket instead of our own ranking', () => {
    const hyps = [{ confidence: 0.9, compatibility: 'most' }, { confidence: 0.01, compatibility: 'also' }]
    expect(scaleOf(hyps[1], hyps)).toBe('also')
    expect(scaleOf({ confidence: 0.85 }, hyps)).toBe('most') // older outputs without a bucket: fallback
  })
  it('«Sin explicar»: clinical phrases from the exam, never pointers', () => {
    const st = reducer(reducer(initialState(), { type: 'set', ptr: '/motor/groups/elbow_flexion/R', v: '4' }), { type: 'set', ptr: '/reflexes/plantar/L/response', v: 'extensor' })
    const exam = serialize(st, { locale: 'es' })
    const xs = unexplainedPhrases({ unexplained: ['/motor/groups/elbow_flexion/R', '/reflexes/plantar/L/response', '/reflexes/plantar/L', '/cranial_nerves'] }, exam, 'es')
    expect(xs[0]).toBe('Fuerza 4/5 en flexión de codo derecho')
    expect(xs[1]).toBe('Respuesta plantar: extensor, lado izquierdo')
    expect(xs.length).toBeGreaterThanOrEqual(3)
    for (const x of xs) expect(x).not.toMatch(/(^|\s)\/[a-z_]/)
  })
  it('insufficient_data + EXAMINE_SECTION → «Explora estas secciones» with form sections', () => {
    const { out } = run()
    expect(out.status).toBe('insufficient_data') // only untouched defaults: engine treats them as not examined
    const p = present(out)
    expect(p.status).toBe('none')
    expect(p.examine).toEqual(['mental', 'cranial', 'motor', 'reflexes', 'sensory', 'coordination', 'gait'])
    expect(examineSections({ suggested_exams: [{ pointer: '/speech', reason: 'x', code: 'EXAMINE_SECTION' }, { pointer: '/motor', reason: 'y' }] })).toEqual(['mental'])
  })
})
