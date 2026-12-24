import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ENGINE_VERSION, RULESET_VERSION, SCHEMA_VERSION } from '../../algo/src/index.ts'
import { SYNDROMES } from '../src/catalog/catalog'
import { LEVEL_ES } from '../src/review/model'
import { initialState } from '../src/model/defaults'
import { blockers, pendingWarning, serialize } from '../src/model/exam'
import { phrasesFromEntries, syndromePhrases } from '../src/model/syndrome-phrases'
import { viewerPayload } from '../src/result/highlight'
import { presetPatches, presetSides, proposePreset, UNGRADED, ungradedLabel } from '../src/model/presets'
import { reducer } from '../src/model/store'
import { runEngineSync } from '../src/engine/run'
import { parseText } from '../src/parse/parser'
import { confidentStep, headlineAlternatives, headlineTitle, present } from '../src/result/present'

describe('Localizar no se bloquea por propuestas pendientes', () => {
  it('una pregunta con opciones no entra en blockers y avisa sin bloquear', () => {
    const o = parseText('hemiparesia izquierda')
    expect(o.pending.some((p) => p.options.length > 0)).toBe(true)
    let st = initialState()
    st = reducer(st, { type: 'import', src: 'voice', text: 'hemiparesia izquierda', findings: o.findings, pending: o.pending, unparsed: o.unparsed })
    expect(blockers(st).filter((b) => b.kind === 'pending')).toEqual([])
    expect(blockers(st).some((b) => /Elige un valor/.test(b.text.es))).toBe(false)
    const w = pendingWarning(st)
    expect(w?.es).toMatch(/1 hallazgo sin graduar: se localizará sin él/)
    expect(() => serialize(st, { locale: 'es', allowOpen: true })).not.toThrow()
    const exam = serialize(st, { locale: 'es', allowOpen: true })
    expect(exam.motor?.groups?.shoulder_abduction?.L).toBeUndefined()
    expect(exam.motor?.groups?.hip_flexion?.L).toBeUndefined()
  })
})

describe('Débil, sin graduar (el esquema no tiene MRC sin grado)', () => {
  it('es una opción válida de la pregunta y no envía grupos motores', () => {
    const p = SYNDROMES.find((x) => x.id === 'hemiparesis')!
    const ui = proposePreset(p, 'R', 'es')
    expect(ui.type).toBe('import')
    if (ui.type !== 'import') return
    const opt = ui.pending[0]!.options.find((x) => x.label?.es === ungradedLabel.es)
    expect(opt).toBeTruthy()
    expect(opt!.patch.some((x) => x.ptr.startsWith('/motor/groups/'))).toBe(false)
    let st = initialState()
    st = reducer(st, ui)
    const q = st.pending[0]!
    const i = q.options.findIndex((x) => x.label?.es === ungradedLabel.es)
    st = reducer(st, { type: 'resolve', id: q.id, option: i })
    expect(st.pending).toEqual([])
    expect(st.entries['/motor/groups/shoulder_abduction/R']).toBeUndefined()
    expect(st.entries['/motor/groups/hip_flexion/R']).toBeUndefined()
  })
})

describe('atajo Brown-Séquard: sensibilidad cruzada', () => {
  it('hemicuerpo contralateral pain_temp hipo y vibración/propiocepción ipsilateral en L4 L5 S1', () => {
    const p = SYNDROMES.find((x) => x.id === 'brown_sequard')!
    const patches = presetPatches(p, 'R', UNGRADED)
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/side', v: 'L' })
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/modalities', v: ['pain_temp'] })
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/value', v: 'hypo' })
    for (const d of ['L4', 'L5', 'S1']) {
      expect(patches).toContainEqual({ ptr: `/sensory/regions/vibration/${d}/R`, v: 'hypo' })
      expect(patches).toContainEqual({ ptr: `/sensory/regions/proprioception/${d}/R`, v: 'hypo' })
    }
    expect(patches.some((x) => x.ptr.startsWith('/motor/groups/'))).toBe(false)
  })
})

describe('atajo Wallenberg: termoalgésica V1 V2 V3 del lado de la lesión', () => {
  it('punteros exactos del esquema', () => {
    const p = SYNDROMES.find((x) => x.id === 'wallenberg')!
    const patches = presetPatches(p, 'R')
    expect(patches).toContainEqual({ ptr: '/cranial_nerves/V/sensation/pain_temp/V1/R', v: 'hypo' })
    expect(patches).toContainEqual({ ptr: '/cranial_nerves/V/sensation/pain_temp/V2/R', v: 'hypo' })
    expect(patches).toContainEqual({ ptr: '/cranial_nerves/V/sensation/pain_temp/V3/R', v: 'hypo' })
  })
})

describe('hoja previa: frases clínicas agrupadas', () => {
  it('Wallenberg muestra termoalgésica I y Horner, no «Alteración: hipo»', () => {
    const p = SYNDROMES.find((x) => x.id === 'wallenberg')!
    const phrases = syndromePhrases(presetPatches(p, 'R'), 'es')
    expect(phrases.join(' · ')).not.toMatch(/^Alteración: hipo$|Alteración: hipo/)
    expect(phrases.some((s) => /termoalgésica/i.test(s) && /izquierd/i.test(s))).toBe(true)
    expect(phrases.some((s) => /facial/i.test(s) && /D/.test(s))).toBe(true)
  })
  it('Brown-Séquard muestra las dos mitades de la disociación, no «y 6 más»', () => {
    const p = SYNDROMES.find((x) => x.id === 'brown_sequard')!
    const patches = presetPatches(p, 'R', UNGRADED)
    const phrases = syndromePhrases(patches, 'es')
    expect(phrases.join(' ')).not.toMatch(/y 6 más/)
    expect(phrases.some((s) => /termoalgésica/i.test(s) && /izquierd/i.test(s))).toBe(true)
    expect(phrases.some((s) => /pierna derecha/.test(s))).toBe(true)
    expect(phrases.join(' ')).not.toMatch(/pierna derecho\b/)
  })
  it('no duplica «Termoalgésica alterada» del overall si ya hay frases clínicas', () => {
    const p = SYNDROMES.find((x) => x.id === 'brown_sequard')!
    const patches = presetPatches(p, 'R', '4')
    let st = initialState()
    st = reducer(st, { type: 'import', src: 'shortcut' as const, text: 'Brown-Séquard', findings: patches, pending: [], unparsed: [] })
    st = reducer(st, { type: 'confirmAll' })
    expect(st.entries['/sensory/overall/pain_temp']?.v).toBe('abnormal')
    const phrases = phrasesFromEntries(st.entries, 'sensory', 'es')
    expect(phrases.join(' ')).not.toMatch(/Termoalgésica alterada/)
    expect(phrases.some((s) => /termoalgésica/i.test(s) && /izquierd/i.test(s))).toBe(true)
    expect(phrases.some((s) => /pierna derecha/.test(s))).toBe(true)
  })
})

describe('heminegligencia: lado ignorado', () => {
  it('dictado: «heminegligencia izquierda» es el espacio izquierdo ignorado', () => {
    const o = parseText('heminegligencia izquierda')
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/mental_status/neglect/side', v: 'L' }))
  })
  it('atajo: el selector parte de Izquierdo y escribe el lado ignorado', () => {
    const p = SYNDROMES.find((x) => x.id === 'neglect')!
    expect(presetSides(p)[0]).toBe('R') // sides list order unchanged
    const patches = presetPatches(p, 'L')
    expect(patches).toContainEqual({ ptr: '/mental_status/neglect/side', v: 'L' })
    // default in the dialog is L (Search.tsx); applying L writes ignored left space
    const { out } = (() => {
      let st = initialState()
      st = reducer(st, { type: 'import', src: 'shortcut' as const, text: 'Heminegligencia', findings: patches, pending: [], unparsed: [] })
      st = reducer(st, { type: 'confirmAll' })
      const exam = serialize(st, { locale: 'es' })
      return { out: runEngineSync(exam) }
    })()
    expect(out.hypotheses[0]?.side === 'R' || /parietal/i.test(out.headline?.label ?? out.hypotheses[0]?.structure?.label ?? '')).toBe(true)
  })
})

describe('summary.confident null: sin escalón seguro', () => {
  it('confidentStep no lanza y no expone texto técnico', () => {
    const out = { summary: { confident: null, most_likely: { label: 'x', probability: 0.4 }, ladder: [] } }
    expect(confidentStep(out)).toBeNull()
    expect(confidentStep({ summary: { confident: { label: 'Vía oculosimpática', probability: 0.8 } } })?.label).toBe('Vía oculosimpática')
    expect(() => present({ status: 'undetermined', hypotheses: [], summary: { confident: null } })).not.toThrow()
    expect(confidentStep(out)).toBeNull()
    const title = headlineTitle({ headline: { view: 'undetermined', label: null } }, 'undetermined', () => '')
    expect(title).toBeUndefined()
  })
})

describe('level autonomic: título clínico, sin cámara de tronco', () => {
  it('Horner aislado no rompe Result ni pide cámara de tronco', () => {
    let st = initialState()
    const p = SYNDROMES.find((x) => x.id === 'horner')!
    st = reducer(st, { type: 'import', src: 'shortcut' as const, text: 'Horner', findings: presetPatches(p, 'R'), pending: [], unparsed: [] })
    st = reducer(st, { type: 'confirmAll' })
    const exam = serialize(st, { locale: 'es' })
    const out = runEngineSync(exam)
    expect(out.schema_version).toBe(SCHEMA_VERSION)
    expect(out.engine.ruleset_version).toBe(RULESET_VERSION)
    expect(out.engine.version).toBe(ENGINE_VERSION)
    const top = out.hypotheses?.[0]
    expect(top?.level).toBe('autonomic')
    expect(LEVEL_ES.autonomic).toBe('Vía oculosimpática')
    const title = headlineTitle(out, present(out).headline, (k, q) => k + JSON.stringify(q ?? {})) ?? out.headline?.label ?? top?.structure?.label ?? ''
    expect(title).toMatch(/oculosimpática|Horner/i)
    expect(title).not.toMatch(/\bautonomic\b/)
    expect(out.highlight?.camera_hint).toBeFalsy()
    // ruleset 0.18.0: toda la vía simpática como posible, ningún tramo como lesión
    expect((out.highlight?.regions ?? []).every((r: { role: string }) => r.role === 'candidate')).toBe(true)
  })
})

describe('0.4.3 empate: Brown-Séquard sin sensibilidad', () => {
  it('título «A o B» y el visor recibe las dos estructuras o ninguna, nunca una sola cámara', () => {
    const exam = JSON.parse(readFileSync(new URL('../../algo/test/ui-shortcuts/brown_sequard_R_motor_only.input.json', import.meta.url), 'utf8'))
    const out = runEngineSync(exam)
    expect(out.summary?.most_likely ?? null).toBeNull()
    expect(out.summary?.confident ?? null).toBeNull()
    const alts = headlineAlternatives(out)
    expect(alts.length).toBeGreaterThanOrEqual(2)
    const title = headlineTitle(out, present(out).headline, (k, q) => (k === 'headline.approx' ? 'Localización aproximada: ' : k) + (q ? JSON.stringify(q) : ''))
    expect(title).toMatch(/ o /)
    const titleFold = title!.toLowerCase()
    for (const a of alts) expect(titleFold).toContain(a.toLowerCase())
    // never the first hypothesis alone
    const first = out.hypotheses?.[0]?.structure?.short_label ?? out.hypotheses?.[0]?.structure?.label
    expect(title).not.toBe(first)
    expect(title).not.toBe(`Localización aproximada: ${first}`)

    const payload = viewerPayload(out)
    expect(payload?.camera_hint).toBeFalsy()
    const ids = (payload?.regions ?? []).map((r) => r.atlas_id)
    const a = out.hypotheses?.[0]?.structure?.atlas_id
    const b = out.hypotheses?.[1]?.structure?.atlas_id
    if (payload && (a || b)) {
      const hasA = !a || ids.some((id) => id === a || id.startsWith(String(a).split('.').slice(0, 3).join('.')))
      const hasB = !b || ids.some((id) => id === b || id.includes('hemicord') || id.includes('sc.'))
      expect(hasA && hasB, `viewer regions ${ids.join(', ')}`).toBe(true)
      expect((payload.regions ?? []).filter((r) => (r.role ?? 'lesion') === 'lesion')).toEqual([])
      const tied = (payload.regions ?? []).filter((r) => r.role === 'candidate')
      expect(tied.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('atlas_id ausente no rompe ni enfoca la cámara', () => {
    const payload = viewerPayload({
      headline: { view: 'localized', label: 'Vía oculosimpática' },
      hypotheses: [{ id: 'h1', structure: { label: 'Vía oculosimpática' } }],
      highlight: { regions: [{ role: 'lesion', hypothesis: 'h1', label: 'x' }], camera_hint: { focus: '', view: 'auto' } },
    })
    expect(() => payload?.regions?.forEach((r) => r.atlas_id.startsWith('x'))).not.toThrow()
    expect(payload?.camera_hint).toBeFalsy()
    expect((payload?.regions ?? []).every((r) => typeof r.atlas_id === 'string' && r.atlas_id)).toBe(true)
  })
})

function examLeaves(exam: any, base = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (exam == null || typeof exam !== 'object') return out
  if (base && (typeof exam !== 'object' || Array.isArray(exam))) { out[base] = exam; return out }
  for (const [k, v] of Object.entries(exam)) {
    if (k === 'schema_version' || k === 'meta') continue
    const ptr = `${base}/${k}`
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, examLeaves(v, ptr))
    else out[ptr] = v
  }
  return out
}

function applyShortcut(id: string, side: 'R' | 'L') {
  const p = SYNDROMES.find((x) => x.id === id)!
  const ui = proposePreset(p, side, 'es')
  let st = initialState()
  st = reducer(st, ui)
  st = reducer(st, { type: 'confirmAll' })
  return serialize(st, { locale: 'es', allowOpen: true })
}

describe('atajos: payload serializado (punteros exactos)', () => {
  it('Brown-Séquard D incluye la sensibilidad cruzada', () => {
    const exam = applyShortcut('brown_sequard', 'R')
    const leaves = examLeaves(exam)
    const expectEq = (ptr: string, v: unknown) => expect(leaves[ptr], ptr).toEqual(v)
    expectEq('/sensory/patterns/hemibody/side', 'L')
    expectEq('/sensory/patterns/hemibody/modalities', ['pain_temp'])
    expectEq('/sensory/patterns/hemibody/value', 'hypo')
    expectEq('/sensory/regions/vibration/L4/R', 'hypo')
    expectEq('/sensory/regions/vibration/L5/R', 'hypo')
    expectEq('/sensory/regions/vibration/S1/R', 'hypo')
    expectEq('/sensory/regions/proprioception/L4/R', 'hypo')
    expectEq('/sensory/regions/proprioception/L5/R', 'hypo')
    expectEq('/sensory/regions/proprioception/S1/R', 'hypo')
  })

  it('Wallenberg D incluye termoalgésica V1–V3 ipsilateral', () => {
    const exam = applyShortcut('wallenberg', 'R')
    const leaves = examLeaves(exam)
    expect(leaves['/cranial_nerves/V/sensation/pain_temp/V1/R'], 'V1/R').toBe('hypo')
    expect(leaves['/cranial_nerves/V/sensation/pain_temp/V2/R'], 'V2/R').toBe('hypo')
    expect(leaves['/cranial_nerves/V/sensation/pain_temp/V3/R'], 'V3/R').toBe('hypo')
    expect(leaves['/sensory/patterns/hemibody/side']).toBe('L')
    expect(leaves['/sensory/patterns/hemibody/modalities']).toEqual(['pain_temp'])
    expect(leaves['/sensory/patterns/hemibody/value']).toBe('hypo')
  })
})
