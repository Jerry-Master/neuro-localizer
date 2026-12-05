import { describe, expect, it } from 'vitest'
import { SYNDROMES } from '../src/catalog/catalog'
import { presetPatches, proposePreset } from '../src/model/presets'
import { parseText } from '../src/parse/parser'

const f = (text: string) => parseText(text)
const ptrs = (patch: { ptr: string; v: unknown }[]) => patch.map((x) => x.ptr)
const val = (patch: { ptr: string; v: unknown }[], ptr: string) => patch.find((x) => x.ptr === ptr)?.v
const first = (text: string) => {
  const o = f(text)
  expect(o.findings, text).toEqual([])
  expect(o.pending[0], text).toBeTruthy()
  return { o, q: o.pending[0], patch: o.pending[0].options[0].patch }
}

describe('MedBot · expansiones de catálogo', () => {
  it('facial periférica incluye el cierre ocular débil', () => {
    const o = f('parálisis facial periférica derecha')
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/VII/eye_closure/R', v: 'weak' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/VII/forehead/R', v: 'weak' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/VII/lower_face/R', v: 'weak' }))
  })

  it('Wallenberg: hipoalgesia y termoanestesia facial ipsilateral + hemicuerpo contrario', () => {
    const o = f('síndrome de Wallenberg derecho')
    expect(o.pending.length).toBe(0)
    for (const v of ['V1', 'V2', 'V3']) {
      expect(o.findings).toContainEqual(expect.objectContaining({ ptr: `/cranial_nerves/V/sensation/pain_temp/${v}/R`, v: 'hypo' }))
    }
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/patterns/hemibody/side', v: 'L' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/patterns/hemibody/value', v: 'hypo' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/eyelids/ptosis/R', v: 'partial' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/pupils/size/R', v: 'miotic' }))
  })

  it('Brown-Séquard: el MRC 4 es la primera opción, no un hallazgo; disociación sensitiva', () => {
    const { patch, q } = first('Brown-Séquard derecho')
    expect(q.options[0]!.label!.es).toMatch(/4\/5/)
    expect(val(patch, '/motor/groups/hip_flexion/R')).toBe('4')
    expect(val(patch, '/reflexes/plantar/R/response')).toBe('extensor')
    expect(val(patch, '/sensory/patterns/hemibody/side')).toBe('L')
    expect(val(patch, '/sensory/regions/vibration/L4/R')).toBe('hypo')
    expect(val(patch, '/sensory/regions/proprioception/S1/R')).toBe('hypo')
    expect(val(patch, '/sensory/regions/vibration/L4/L')).toBeUndefined()
  })

  it('túnel carpiano: APB débil, antebrazo respetado; MRC 4 solo como primera opción', () => {
    const { patch, q } = first('túnel carpiano derecho')
    expect(q.options[0]!.label!.es).toMatch(/4\/5/)
    expect(val(patch, '/motor/groups/thumb_abduction/R')).toBe('4')
    expect(val(patch, '/sensory/positive/n.median/R')).toBe('paresthesia')
    expect(ptrs(patch).some((p) => /forearm|wrist_flexion|elbow_flexion_brachioradialis|pronation|supination/.test(p))).toBe(false)
  })

  it('mano caída: primera opción MRC 2, el 3 sigue disponible', () => {
    const { patch, q } = first('mano caída derecha')
    expect(q.options.map((x) => x.label!.es)).toEqual(['2/5', '3/5', '1/5', '0/5'])
    expect(val(patch, '/motor/groups/wrist_extension/R')).toBe('2')
  })

  it('hemiparesia: MRC 4 es opción preseleccionada, no hallazgo registrado', () => {
    const { patch, q } = first('hemiparesia izquierda')
    expect(q.options[0]!.label!.es).toMatch(/4\/5/)
    expect(val(patch, '/motor/groups/elbow_flexion/L')).toBe('4')
    const ui = proposePreset(SYNDROMES.find((p) => p.id === 'hemiparesis')!, 'L', 'es')
    expect(ui.type).toBe('import')
    if (ui.type === 'import') {
      expect(ui.findings).toEqual([])
      expect(ui.pending[0]!.options[0]!.label!.es).toMatch(/4\/5/)
    }
  })
})

describe('MedBot · Weber y III', () => {
  it('«síndrome de Weber derecho» es el epónimo, no la prueba del diapasón', () => {
    const { patch } = first('síndrome de Weber derecho')
    expect(val(patch, '/cranial_nerves/eom/cn3_palsy/R')).toBe('partial')
    expect(val(patch, '/cranial_nerves/eyelids/ptosis/R')).toBe('partial')
    expect(val(patch, '/motor/groups/elbow_flexion/L')).toBe('4')
    expect(val(patch, '/motor/groups/hip_flexion/L')).toBe('4')
    expect(ptrs(patch).some((p) => p.includes('/VIII/weber'))).toBe(false)
  })

  it('«Weber derecho» también se lee como epónimo (lado de la lesión)', () => {
    const { patch } = first('Weber derecho')
    expect(val(patch, '/cranial_nerves/eom/cn3_palsy/R')).toBe('partial')
    expect(val(patch, '/motor/groups/elbow_flexion/L')).toBe('4')
  })

  it('«prueba de Weber centrado» es el diapasón', () => {
    const o = f('prueba de Weber centrado')
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/VIII/weber', v: 'midline' }))
    expect(o.findings.some((x) => x.ptr.includes('cn3_palsy'))).toBe(false)
  })

  it('«Weber» a secas pregunta mesencéfalo vs diapasón', () => {
    const o = f('Weber')
    expect(o.findings).toEqual([])
    expect(o.pending[0].question.es).toMatch(/mesencefálico|diapasón/)
    expect(o.pending[0].options.some((x) => x.patch.some((p) => p.ptr.includes('cn3_palsy')))).toBe(true)
    expect(o.pending[0].options.some((x) => x.patch.some((p) => p.ptr === '/cranial_nerves/VIII/weber'))).toBe(true)
  })

  it('«III derecho» se entiende como paresia del III', () => {
    const { patch } = first('III derecho')
    expect(val(patch, '/cranial_nerves/eom/cn3_palsy/R')).toBe('partial')
  })
})

describe('MedBot · epónimos de tronco (lado = lesión)', () => {
  const lesion = (text: string, side: 'R' | 'L') => {
    const opp = side === 'R' ? 'L' : 'R'
    const { patch, q } = first(text)
    return { patch, q, side, opp }
  }

  it('Wallenberg izquierdo: pares ipsilaterales, hemicuerpo contralateral (sin pregunta de grado)', () => {
    const o = f('Wallenberg izquierdo')
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/eyelids/ptosis/L', v: 'partial' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/V/sensation/pain_temp/V1/L', v: 'hypo' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/coordination/finger_nose/L', v: 'dysmetria' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/sensory/patterns/hemibody/side', v: 'R' }))
  })

  it('Weber izquierdo: III ipsilateral, miembros contralaterales', () => {
    const { patch, opp, side } = lesion('síndrome de Weber izquierdo', 'L')
    expect(val(patch, `/cranial_nerves/eom/cn3_palsy/${side}`)).toBe('partial')
    expect(val(patch, `/motor/groups/elbow_flexion/${opp}`)).toBe('4')
    expect(val(patch, `/motor/groups/elbow_flexion/${side}`)).toBeUndefined()
  })

  it('Millard-Gubler derecho: VI y VII ipsilaterales, miembros contralaterales', () => {
    const { patch } = first('síndrome de Millard-Gubler derecho')
    expect(val(patch, '/cranial_nerves/eom/cn6_palsy/R')).toBe('partial')
    expect(val(patch, '/cranial_nerves/VII/forehead/R')).toBe('weak')
    expect(val(patch, '/cranial_nerves/VII/eye_closure/R')).toBe('weak')
    expect(val(patch, '/motor/groups/elbow_flexion/L')).toBe('4')
    expect(val(patch, '/motor/groups/hip_flexion/L')).toBe('4')
  })

  it('Foville izquierdo: mirada y VII del lado de la lesión, miembros contralaterales (no fija la mirada a la derecha)', () => {
    const { patch } = first('síndrome de Foville izquierdo')
    expect(val(patch, '/cranial_nerves/eom/horizontal_gaze_palsy')).toBe('L')
    expect(val(patch, '/cranial_nerves/VII/forehead/L')).toBe('weak')
    expect(val(patch, '/motor/groups/elbow_flexion/R')).toBe('4')
  })

  it('Dejerine derecho: XII ipsilateral, miembros contralaterales', () => {
    const { patch } = first('Dejerine derecho')
    expect(val(patch, '/cranial_nerves/XII/deviation')).toBe('R')
    expect(val(patch, '/motor/groups/elbow_flexion/L')).toBe('4')
    expect(val(patch, '/motor/groups/elbow_flexion/R')).toBeUndefined()
  })

  it('Benedikt izquierdo: III ipsilateral, temblor contralateral', () => {
    const { patch } = first('síndrome de Benedikt izquierdo')
    expect(val(patch, '/cranial_nerves/eom/cn3_palsy/L')).toBe('partial')
    expect(val(patch, '/coordination/finger_nose/R')).toBe('intention_tremor')
  })
})

describe('MedBot · uno y medio, III y anisocoria', () => {
  it('síndrome del uno y medio derecho: mirada e INO ipsilaterales', () => {
    const o = f('síndrome del uno y medio derecho')
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/eom/horizontal_gaze_palsy', v: 'R' }))
    expect(o.findings).toContainEqual(expect.objectContaining({ ptr: '/cranial_nerves/eom/ino/R', v: 'present' }))
  })

  it('«paresia del tercer par izquierdo» pregunta el grado, no deja el texto sin leer', () => {
    const { patch, o } = first('paresia del tercer par izquierdo')
    expect(val(patch, '/cranial_nerves/eom/cn3_palsy/L')).toBe('partial')
    expect(o.unparsed ?? []).not.toContain('paresia del tercer par izquierdo')
  })

  it('anisocoria entra solo como pregunta, sin miosis ni midriasis inventadas', () => {
    const o = f('anisocoria')
    expect(o.findings).toEqual([])
    expect(o.pending[0].question.es).toMatch(/Anisocoria/)
    expect(o.pending[0].options.every((x) => x.patch.length === 0)).toBe(true)
    expect(o.findings.some((x) => /pupils/.test(x.ptr))).toBe(false)
  })
})
