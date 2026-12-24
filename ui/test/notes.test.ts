import { describe, expect, it } from 'vitest'
import { FIELDS, leavesOf, SECTIONS } from '../src/catalog/catalog'
import { isNote, isNoteGroup } from '../src/catalog/notes'
import { runEngineSync } from '../src/engine/run'
import { abnormalCount, initialState, notedPhrases, pendingItems } from '../src/model/defaults'
import { serialize } from '../src/model/exam'
import { reducer } from '../src/model/store'
import { validateExam } from '../src/model/validate'
import { parseText } from '../src/parse/parser'
import mca from '../../algo/fixtures/left_mca.input.json'

// Fields the engine has no rule for (catalog/notes.ts): recorded and shown, never sent.
const notes = FIELDS.filter((r) => isNote(r.field.ptr))
const abnormal = (f: (typeof notes)[number]['field']) => (f.control === 'number' ? 12 : f.options!.find((o) => o !== f.normal)!)
const read = (s: string) => parseText(s).findings.map((f) => `${f.ptr.replace('/notes/', '')}=${f.v}`)

describe('noted fields', () => {
  it('with every one altered the exam sent, and the result, are the same as without them', () => {
    const clean = reducer(initialState(), { type: 'load', exam: mca }), opts = { locale: 'es', examId: 'x', createdAt: '2026-01-01T00:00:00Z' } as const
    let s = clean
    for (const { field } of notes) for (const ptr of leavesOf(field)) s = reducer(s, { type: 'set', ptr, v: abnormal(field) })
    expect(Object.keys(s.entries).filter(isNote).length).toBeGreaterThan(80)
    const a = serialize(clean, opts), b = serialize(s, opts)
    expect(b).toEqual(a); expect(validateExam(b).ok).toBe(true)
    expect((runEngineSync(b) as any).hypotheses).toEqual((runEngineSync(a) as any).hypotheses)
    expect(abnormalCount(s.entries)).toBe(abnormalCount(clean.entries))
  })
  it('the result says what was noted, in words', () => {
    let s = initialState()
    for (const [ptr, v] of [['/notes/movement/rest_tremor/R', 'present'], ['/notes/movement/rest_tremor/L', 'absent'], ['/notes/cognition/moca', 21]] as const) s = reducer(s, { type: 'set', ptr, v })
    const x = notedPhrases(s.entries, 'es'); expect(x).toHaveLength(2); expect(x[0]).toMatch(/Temblor de reposo/); expect(x[1]).toBe('MoCA 21')
  })
  it('they are not normal by default nor asked for as «pending to examine»', () => {
    expect(Object.keys(initialState().entries).filter(isNote)).toEqual([])
    expect(pendingItems(initialState().entries).map((i) => i.section)).not.toContain('maneuvers')
    for (const { field, group } of notes) { expect(isNoteGroup(group.id), field.ptr).toBe(true); expect(SECTIONS.some((s) => s.groups.includes(group))).toBe(true) }
  })
  it('dictation: two manoeuvres in a sentence are both read; an unnamed Tinel site is not guessed', () => {
    expect(read('Phalen derecho positivo y Tinel derecho en la muñeca')).toEqual(['maneuvers/phalen/R=present', 'maneuvers/tinel_wrist/R=present'])
    expect(read('dolor lumbar con Lasègue derecho positivo')).toEqual(['pain/back=present', 'maneuvers/lasegue/R=present'])
    expect(read('Tinel positivo derecho')).toEqual([])
    expect(read('lagoftalmos derecho')).toEqual(['/cranial_nerves/VII/eye_closure/R=weak'])
  })
  it('signs of parkinsonism are recorded as said: no cogwheel rigidity nor gait is invented', () => {
    expect(read('temblor de reposo derecho y bradicinesia derecha')).toEqual(['movement/rest_tremor/R=present', 'movement/bradykinesia/R=present'])
    const p = parseText('bradicinesia derecha'); expect([...p.findings.map((f) => f.ptr), ...p.pending.flatMap((q) => q.options.flatMap((o) => o.patch.map((x) => x.ptr)))]).toEqual(['/notes/movement/bradykinesia/R'])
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
