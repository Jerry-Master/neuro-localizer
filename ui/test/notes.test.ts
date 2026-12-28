import { describe, expect, it } from 'vitest'
import { FIELDS, leavesOf, SECTIONS } from '../src/catalog/catalog'
import { isNoteGroup, isSign } from '../src/catalog/notes'
import { runEngineSync } from '../src/engine/run'
import { abnormalCount, contextPhrases, initialState, pendingItems } from '../src/model/defaults'
import { serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { validateExam } from '../src/model/validate'
import { parseText } from '../src/parse/parser'

// Named signs, manoeuvres, symptoms and scores (catalog/notes.ts): sent to the engine since ALG-F-07.
const signs = FIELDS.filter((r) => isSign(r.field.ptr))
const abnormal = (f: (typeof signs)[number]['field']) => (f.control === 'number' ? 12 : f.options!.filter((o) => o !== f.normal).at(-1)!)
const read = (s: string) => parseText(s).findings.map((f) => `${f.ptr.replace('/signs/', '')}=${f.v}`)
const opts = { locale: 'es', examId: 'x', createdAt: '2026-01-01T00:00:00Z' } as const

describe('named signs', () => {
  it('each one, altered, makes a valid exam and changes what the engine says', () => {
    const empty = runEngineSync(serialize(initialState(), opts)) as any
    const said = (o: any) => JSON.stringify([o.hypotheses.map((h: any) => [h.structure.label, h.explains]), (o.warnings ?? []).map((w: any) => w.code)])
    expect(signs.length).toBeGreaterThan(45)
    for (const { field } of signs) for (const ptr of leavesOf(field)) {
      const exam = serialize(reducer(initialState(), { type: 'set', ptr, v: abnormal(field) }), opts)
      expect(validateExam(exam).ok, ptr).toBe(true)
      expect(said(runEngineSync(exam)), ptr).not.toBe(said(empty))
    }
  })
  it('context is said apart and is not counted as an abnormal finding; signs and low scores are', () => {
    const put = (xs: [string, any][]) => xs.reduce((s, [ptr, v]) => reducer(s, { type: 'set', ptr, v }), initialState()).entries
    const ctx = put([['/signs/pain/headache', 'thunderclap'], ['/signs/cognition/moca', 28], ['/signs/pain/back', 'absent']])
    expect(abnormalCount(ctx)).toBe(0); expect(contextPhrases(ctx, 'es')).toHaveLength(2); expect(contextPhrases(ctx, 'es')[1]).toBe('MoCA 28')
    const alt = put([['/signs/movement/rest_tremor/R', 'present'], ['/signs/cognition/moca', 21]])
    expect(abnormalCount(alt)).toBe(2); expect(contextPhrases(alt, 'es')).toEqual([])
  })
  it('manoeuvres start as default normals and are not asked for as «pending to examine»', () => {
    const def = Object.entries(initialState().entries).filter(([p]) => isSign(p))
    expect(def.length).toBeGreaterThan(0)
    expect(def.every(([, e]) => e.src === 'default')).toBe(true)
    expect(abnormalCount(initialState().entries)).toBe(0)
    expect(contextPhrases(initialState().entries, 'es')).toEqual([])
    expect(pendingItems(initialState().entries).map((i) => i.section)).not.toContain('maneuvers')
    for (const { field, group } of signs) { expect(isNoteGroup(group.id), field.ptr).toBe(true); expect(SECTIONS.some((s) => s.groups.includes(group))).toBe(true) }
  })
  it('dictation: two manoeuvres in a sentence are both read; an unnamed Tinel site is not guessed', () => {
    expect(read('Phalen derecho positivo y Tinel derecho en la muñeca')).toEqual(['maneuvers/phalen/R=present', 'maneuvers/tinel_wrist/R=present'])
    expect(read('dolor lumbar con Lasègue derecho positivo')).toEqual(['pain/back=present', 'maneuvers/lasegue/R=present'])
    expect(read('Tinel positivo derecho')).toEqual([])
    expect(read('lagoftalmos derecho')).toEqual(['/cranial_nerves/VII/eye_closure/R=weak'])
  })
  it('signs of parkinsonism are recorded as said: no cogwheel rigidity nor gait is invented', () => {
    expect(read('temblor de reposo derecho y bradicinesia derecha')).toEqual(['movement/rest_tremor/R=present', 'movement/bradykinesia/R=present'])
    const p = parseText('bradicinesia derecha'); expect([...p.findings.map((f) => f.ptr), ...p.pending.flatMap((q) => q.options.flatMap((o) => o.patch.map((x) => x.ptr)))]).toEqual(['/signs/movement/bradykinesia/R'])
    expect(parseText('parkinsonismo derecho').findings.map((f) => f.ptr)).toContain('/gait/pattern')
  })
  it('crossed Lasègue, hemiballism, convergence-retraction, and back pain with sciatica', () => {
    expect(read('Lasègue cruzado derecho positivo')).toEqual(['maneuvers/crossed_lasegue/R=present'])
    expect(read('Lasègue derecho positivo')).toEqual(['maneuvers/lasegue/R=present'])
    expect(read('hemibalismo izquierdo')).toEqual(['movement/hemiballism/L=present'])
    expect(read('nistagmo de convergencia-retracción')).toEqual(['eye/convergence_retraction=present'])
    expect(read('lumbalgia con ciática izquierda')).toEqual(['pain/back=present', 'pain/radicular/L=present'])
  })
})
