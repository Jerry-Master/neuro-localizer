import { isNote } from '../src/catalog/notes'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allLeaves, FIELDS, isSided, leafPtr } from '../src/catalog/catalog'
import { deserialize, serialize, blockers } from '../src/model/exam'
import { validateExam } from '../src/model/validate'
import { reducer, shortcutPatches } from '../src/model/store'
import { emptyState } from '../src/model/types'
import { runEngineSync } from '../src/engine/run'
import { parseText } from '../src/parse/parser'

const FIX = new URL('../../algo/fixtures/', import.meta.url)
const REG = JSON.parse(readFileSync(new URL('../../docs/atlas-registry-draft.json', import.meta.url), 'utf8'))
const cases = readdirSync(FIX).filter((f) => f.endsWith('.input.json'))
const load = (f: string) => JSON.parse(readFileSync(new URL(f, FIX), 'utf8'))
const body = (e: any) => { const c = structuredClone(e); delete c.meta; return c }

describe('fixtures round-trip through the form', () => {
  it('there are fixtures', () => expect(cases.length).toBeGreaterThanOrEqual(10))
  for (const c of cases) {
    it(c, () => {
      const fx = load(c)
      const { entries, unknown } = deserialize(fx)
      expect(unknown).toEqual([])
      const state = { ...emptyState(), entries }
      expect(blockers(state)).toEqual([])
      const out = serialize(state, { locale: fx.meta.locale ?? 'es', examId: fx.meta.exam_id, createdAt: '2026-11-28T17:00:00+01:00' })
      const v = validateExam(out)
      expect(v.raw).toEqual([])
      // Body identical (the form adds only the sensory level convention when a level is recorded).
      const expected = body(fx)
      if (expected.sensory?.level && !expected.sensory.level_convention) expected.sensory.level_convention = 'last_normal'
      expect(body(out)).toEqual(expected)
      expect(out.meta.confirmed_by_user).toBe(true)
      expect(Object.keys(out.meta.provenance).length).toBe(Object.keys(entries).length)
      if (fx.meta.handedness) expect(out.meta.handedness).toBe(fx.meta.handedness)
      // Same engine result as the original fixture.
      const a = runEngineSync(out, REG), b = runEngineSync(fx, REG)
      const norm = (h: any[]) => h.map((x) => ({ ...x, explains: [...x.explains].sort(), unexplained: [...(x.unexplained ?? [])].sort(), contradicting: [...(x.contradicting ?? [])].sort(), reasoning_step_ids: undefined }))
      expect(norm(a.hypotheses)).toEqual(norm(b.hypotheses))
      expect(a.status).toBe(b.status)
      expect(a.highlight.regions).toEqual(b.highlight.regions)
    })
  }
})

describe('catalog covers the schema', () => {
  it('every leaf, with every option, validates (with required siblings)', () => {
    const leaves = new Set(allLeaves())
    for (const { field } of FIELDS) {
      if (field.control === 'hidden' || isNote(field.ptr)) continue   // never sent: notes.test.ts
      const vals = field.options ?? (field.control === 'bool' ? [true] : field.control === 'number' ? [field.min ?? 0] : field.control === 'measure' ? ['20/40', 0.5] : [])
      for (const v of vals.length ? vals : ['x']) {
        const ptr = isSided(field) ? leafPtr(field, 'L') : field.ptr
        let s = reducer(emptyState(), { type: 'set', ptr, v: field.control === 'multi' ? [v] : (v as any) })
        // fill required siblings so the object is complete
        const req: Record<string, any> = {
          '/reflexes/plantar/L/response': 'flexor', '/reflexes/clonus/ankle/L/state': 'absent', '/reflexes/clonus/patellar/L/state': 'absent',
          '/mental_status/neglect/side': 'L', '/cranial_nerves/eom/nystagmus/present': 'present', '/gait/romberg/result': 'positive',
          '/cranial_nerves/II/visual_fields/pattern': 'homonymous_hemianopia', '/cranial_nerves/II/visual_fields/hemifield': 'L',
        }
        for (const [p, rv] of Object.entries(req)) if (!s.entries[p] && ptr.split('/').slice(0, -1).join('/') === p.split('/').slice(0, -1).join('/')) s = reducer(s, { type: 'set', ptr: p, v: rv })
        const pat = s.entries['/cranial_nerves/II/visual_fields/pattern']?.v
        if (['monocular_loss', 'central_scotoma', 'altitudinal_superior', 'altitudinal_inferior'].includes(String(pat)) && !s.entries['/cranial_nerves/II/visual_fields/eye']) s = reducer(s, { type: 'set', ptr: '/cranial_nerves/II/visual_fields/eye', v: 'L' })
        if (String(pat).startsWith('homonymous') && !s.entries['/cranial_nerves/II/visual_fields/hemifield']) s = reducer(s, { type: 'set', ptr: '/cranial_nerves/II/visual_fields/hemifield', v: 'L' })
        if (ptr.startsWith('/sensory/patterns/')) {
          const base = ptr.split('/').slice(0, 4).join('/')
          for (const [k, rv] of [['side', 'L'], ['modalities', ['pain_temp']], ['value', 'hypo']] as const) if (!s.entries[`${base}/${k}`]) s = reducer(s, { type: 'set', ptr: `${base}/${k}`, v: rv as any })
        }
        if (!s.entries[ptr]) continue // pruned by a visibility rule (covered via its parent)
        const out = serialize(s, { locale: 'es', examId: 't' })
        const r = validateExam(out)
        expect(r.raw, `${ptr}=${String(v)}`).toEqual([])
        expect(leaves.has(ptr)).toBe(true)
      }
    }
  })
  it('omitted ≠ normal: an empty form sends no findings, and shortcuts stay unconfirmed', () => {
    const out = serialize(emptyState(), { locale: 'en', examId: 'e' })
    expect(Object.keys(out)).toEqual(['schema_version', 'meta'])
    const s = reducer(emptyState(), { type: 'shortcut', patches: shortcutPatches('motor', new Set(), true) })
    expect(Object.values(s.entries).every((e) => !e.ok && e.v === '5')).toBe(true)
    expect(() => serialize(s, { locale: 'es' })).toThrow()
  })
  it('plantar not_obtainable is sent explicitly', () => {
    const s = reducer(emptyState(), { type: 'set', ptr: '/reflexes/plantar/R/response', v: 'not_obtainable' })
    const out = serialize(s, { locale: 'es', examId: 'p' })
    expect(out.reflexes.plantar.R).toEqual({ response: 'not_obtainable' })
    expect(validateExam(out).ok).toBe(true)
  })
  it('text → review → confirm → valid payload with provenance', () => {
    let s = reducer(emptyState(), { type: 'import', src: 'voice', text: 'x', ...parseText('fuerza 4 sobre 5 en bíceps derecho, ROT exaltados a la izquierda, Babinski izquierdo extensor') })
    expect(s.pending.length + Object.values(s.entries).filter((e) => !e.ok).length).toBeGreaterThan(0)
    const q = s.pending.find((p) => p.question.es.includes('3+'))!
    s = reducer(s, { type: 'resolve', id: q.id, option: 0 })
    s = reducer(s, { type: 'confirmAll' })
    expect(blockers(s)).toEqual([])
    const out = serialize(s, { locale: 'es', examId: 'v' })
    expect(validateExam(out).ok).toBe(true)
    expect(out.meta.provenance['/motor/groups/elbow_flexion/R']).toBe('voice')
    expect(out.meta.input_methods).toEqual(['voice'])
    expect(out.reflexes.deep_tendon.biceps.L).toBe('3+')
  })
})
