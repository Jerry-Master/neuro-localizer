import { describe, expect, it } from 'vitest'
import { areasIn, parseText } from '../src/parse/parser'
import { runWhyNot, runEngineSync } from '../src/engine/run'
import exam from '../../algo/fixtures/anterior_cord_t10.input.json'

const ptrs = (s: string) => parseText(s).findings.map((x) => x.ptr).sort()
describe('body areas in dictation (ALG-F-14, UI-F-18)', () => {
  it('face and arm on one side become areas, never dermatomes', () => {
    expect(ptrs('hipoestesia táctil en cara y brazo derechos')).toEqual(['arm', 'face', 'forearm', 'hand'].map((a) => `/sensory/areas/light_touch/${a}/R`))
  })
  it('asks the modality when it is missing, and offers areas', () => {
    const o = parseText('hipoestesia en mano y antebrazo izquierdos')
    expect(o.findings).toEqual([])
    expect(o.pending[0].options.every((x) => x.patch.every((p) => p.ptr.startsWith('/sensory/areas/') && p.ptr.endsWith('/L')))).toBe(true)
  })
  it('a dermatome is still a dermatome', () => { expect(ptrs('hipoestesia táctil C7 derecha')).toEqual(['/sensory/regions/light_touch/C7/R']) })
  it('reads feet, big toe and perioral', () => { expect(areasIn('hipoestesia en ambos pies')).toEqual(['foot']); expect(areasIn('dedo gordo')).toEqual(['foot']); expect(areasIn('hipoestesia perioral')).toEqual(['perioral']) })
})
describe('why not another level (UI-F-13)', () => {
  it('gives clinical reasons with the findings of this patient', () => {
    const w = runWhyNot(exam, runEngineSync(exam), 'es')
    expect(w.map((x) => x.level)).toContain('muscle'); expect(w.map((x) => x.level)).not.toContain('spinal_cord')
    expect(w.every((x) => x.reasons.every((r) => r.findings.length > 0))).toBe(true)
  })
})
