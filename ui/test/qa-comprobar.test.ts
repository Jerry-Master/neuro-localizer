import { describe, expect, it } from 'vitest'
import { SYNDROMES } from '../src/catalog/catalog'
import { blockers } from '../src/model/exam'
import { initialState } from '../src/model/defaults'
import { presetPatches, proposePreset } from '../src/model/presets'
import { reducer } from '../src/model/store'
import { parseText } from '../src/parse/parser'

const C41 = 'no siente el dolor en una pierna y la otra no la mueve'
const C42 = 'pierna derecha sin fuerza, Babinski derecho, no siente la vibración en la pierna derecha y pierde dolor y temperatura en la pierna izquierda'
const C51 = 'hormigueo en los dedos de la mano por la noche'
const C22 = 'parálisis facial central izquierda con frente respetada y debilidad del brazo y la pierna izquierda'
const C24 = 'hemiparesia izquierda y facial central'

const mute = (o: ReturnType<typeof parseText>) => o.pending.filter((q) => q.options.length === 0)

const imported = (text: string) => {
  const o = parseText(text)
  return {
    o,
    state: reducer(initialState(), { type: 'import', src: 'voice', text, findings: o.findings, pending: o.pending, unparsed: o.unparsed ?? [] }),
  }
}

const resolveAll = (text: string) => {
  const { o, state: start } = imported(text)
  expect(mute(o), text).toEqual([])
  let s = start
  while (s.pending.length) {
    const q = s.pending[0]!
    expect(q.options.length, q.question.es).toBeGreaterThan(0)
    s = reducer(s, { type: 'resolve', id: q.id, option: 0 })
  }
  return { o, state: s }
}

describe('QA · Comprobar (c4, c5, c2)', () => {
  it('c4-1 acaba en hallazgos o preguntas con opciones; se puede resolver y no bloquea Localizar', () => {
    const { o, state } = resolveAll(C41)
    expect(o.pending.every((q) => q.options.length > 0)).toBe(true)
    expect(o.pending.some((q) => /dolor y temperatura|pierna/i.test(q.question.es))).toBe(true)
    expect(o.pending.some((q) => /Fuerza de la pierna/.test(q.question.es))).toBe(true)
    expect(o.pending.find((q) => /Fuerza de la pierna/.test(q.question.es))!.question.es).toMatch(/0–5/)
    expect(o.pending.find((q) => /Fuerza de la pierna/.test(q.question.es))!.options[0]!.label!.es).not.toMatch(/MRC/)
    expect(state.pending).toEqual([])
    expect(blockers(state).filter((b) => b.kind === 'pending')).toEqual([])
    expect(Object.keys(state.entries).some((p) => p.includes('pain_temp'))).toBe(true)
    expect(Object.keys(state.entries).some((p) => p.startsWith('/motor/groups/'))).toBe(true)
  })

  it('c4-2 escribe la sensibilidad cruzada (vibración D ≠ dolor/temperatura I) y no deja tarjetas mudas', () => {
    const { o, state } = resolveAll(C42)
    expect(mute(o)).toEqual([])
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/regions/vibration/L4/R', v: 'hypo' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/regions/pain_temp/L4/L', v: 'hypo' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/reflexes/plantar/R/response', v: 'extensor' }))
    const strength = o.pending.find((q) => /Fuerza/.test(q.question.es))
    expect(strength?.question.es).toMatch(/pierna derecha \(0–5\)/)
    expect(state.pending).toEqual([])
    expect(blockers(state).filter((b) => b.kind === 'pending')).toEqual([])
  })

  it('c5-1 es una pregunta con territorio y lado, no una tarjeta muda', () => {
    const { o, state } = resolveAll(C51)
    expect(mute(o)).toEqual([])
    expect(o.findings).toEqual([])
    const q = o.pending[0]
    expect(q?.question.es).toMatch(/Hormigueo/)
    expect(q?.options.length).toBeGreaterThanOrEqual(4)
    expect(q?.options.map((x) => x.label!.es).join(' ')).toMatch(/mediano/)
    expect(q?.options.map((x) => x.label!.es).join(' ')).toMatch(/cubital/)
    expect(state.entries['/sensory/positive/n.median/R']?.v).toBe('paresthesia')
    expect(blockers(state).filter((b) => b.kind === 'pending')).toEqual([])
  })

  it('c2-2: la pregunta de fuerza dice el lado y «Fuerza (0–5)», no MRC', () => {
    const o = parseText(C22)
    const q = o.pending.find((p) => /Fuerza|grado|Hemiparesia/i.test(p.question.es))!
    expect(q.question.es).toMatch(/Fuerza del brazo y la pierna izquierda \(0–5\)/)
    expect(q.options[0]!.label!.es).toMatch(/4\/5/)
    expect(q.options.map((x) => x.label!.es).join(' ')).not.toMatch(/MRC/)
  })

  it('c2-4: la hemiparesia nombra el lado izquierdo; el facial se pregunta', () => {
    const o = parseText(C24)
    const q = o.pending.find((p) => /Fuerza/.test(p.question.es))!
    expect(q.question.es).toMatch(/izquierda/)
    expect(q.question.es).toMatch(/Fuerza/)
    expect(q.question.es).toMatch(/0–5/)
    expect(o.pending.some((p) => /facial|Frente|Tercio/i.test(p.question.es) || p.options.some((x) => /frente|Tercio/i.test(x.label?.es ?? '')))).toBe(true)
  })
})

describe('QA · atajos Brown-Séquard y Wallenberg incluyen la sensibilidad disociada', () => {
  it('Brown-Séquard derecho: vibración/propiocepción D y dolor/temperatura I van en el propio atajo, no en tarjetas aparte', () => {
    const p = SYNDROMES.find((x) => x.id === 'brown_sequard')!
    const patches = presetPatches(p, 'R', '4')
    expect(patches).toContainEqual({ ptr: '/sensory/regions/vibration/L4/R', v: 'hypo' })
    expect(patches).toContainEqual({ ptr: '/sensory/regions/proprioception/S1/R', v: 'hypo' })
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/side', v: 'L' })
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/modalities', v: ['pain_temp'] })
    const ui = proposePreset(p, 'R', 'es')
    expect(ui.type).toBe('import')
    if (ui.type === 'import') {
      expect(ui.pending).toHaveLength(1)
      expect(ui.pending[0]!.question.es).toMatch(/Fuerza de la pierna derecha \(0–5\)/)
      expect(ui.pending[0]!.options[0]!.patch).toEqual(expect.arrayContaining([
        expect.objectContaining({ ptr: '/sensory/patterns/hemibody/side', v: 'L' }),
        expect.objectContaining({ ptr: '/sensory/regions/vibration/L4/R', v: 'hypo' }),
      ]))
    }
    const o = parseText('Brown-Séquard derecho')
    expect(o.pending.every((q) => q.options.length > 0)).toBe(true)
    expect(o.pending.some((q) => /indica en el formulario/.test(q.question.es))).toBe(false)
    const first = o.pending[0]!.options[0]!.patch
    expect(first).toEqual(expect.arrayContaining([
      expect.objectContaining({ ptr: '/sensory/patterns/hemibody/side', v: 'L' }),
      expect.objectContaining({ ptr: '/sensory/regions/vibration/L5/R', v: 'hypo' }),
    ]))
  })

  it('Wallenberg derecho: termoalgésica facial D y hemicuerpo I van en el atajo', () => {
    const p = SYNDROMES.find((x) => x.id === 'wallenberg')!
    const patches = presetPatches(p, 'R')
    expect(patches).toContainEqual({ ptr: '/cranial_nerves/V/sensation/pain_temp/V1/R', v: 'hypo' })
    expect(patches).toContainEqual({ ptr: '/sensory/patterns/hemibody/side', v: 'L' })
    const o = parseText('Wallenberg derecho')
    expect(o.pending.filter((q) => q.options.length === 0)).toEqual([])
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/V/sensation/pain_temp/V2/R', v: 'hypo' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/patterns/hemibody/side', v: 'L' }))
  })
})
