// NeuroQA's 23 phrases (neuroloc-qa/persona-f3/INFORME.md) + the bugs VP listed. Spec: test/nq-phrases.ts.
// Measured on d24e2d3 (before f3/input): 1/23 = 4 %. After: 23/23 = 100 %.
import { describe, expect, it } from 'vitest'
import { parseText } from '../src/parse/parser'
import { NQ } from './nq-phrases'

type Pt = { ptr: string; v: unknown }
const parts = (text: string) => { const o = parseText(text); return { o, f: o.findings.map(({ ptr, v }) => ({ ptr, v })) as Pt[], opts: o.pending.map((q) => q.options.map((x) => x.patch.map(({ ptr, v }) => ({ ptr, v })) as Pt[])) } }
const flat = (text: string) => { const { f, opts } = parts(text); return [...f, ...opts.flat(2)] }

describe('NeuroQA · 23 frases', () => {
  for (const c of NQ) it(`${c.id}: ${c.text.slice(0, 60)}`, () => {
    const o = parseText(c.text)
    c.checks.forEach((k, i) => expect(k(o), `comprobación ${i + 1}`).toBe(true))
  })
  it('porcentaje correcto', () => {
    const ok = NQ.filter((c) => { const o = parseText(c.text); return c.checks.every((k) => k(o)) }).length
    expect(ok / NQ.length).toBe(1)
  })
})

describe('bugs de VP', () => {
  it('«ptosis y pupila pequeña a la derecha»: el lado se propaga a toda la coordinación (nada en el izquierdo)', () => {
    for (const text of ['ptosis y pupila pequeña a la derecha', 'ptosis y miosis a la derecha', 'ptosis y pupila pequeña a la derecha, descoordinación en el brazo derecho, y no siente el dolor ni el frío en el lado izquierdo del cuerpo']) {
      const all = flat(text)
      expect(all, text).toContainEqual({ ptr: '/cranial_nerves/eyelids/ptosis/R', v: 'partial' })
      expect(all, text).toContainEqual({ ptr: '/cranial_nerves/pupils/size/R', v: 'miotic' })
      expect(all.filter((p) => /eyelids\/ptosis\/L|pupils\/size\/L/.test(p.ptr)), text).toEqual([])
    }
    // una negación de la pieza siguiente no se lleva por delante la ptosis
    expect(flat('ptosis derecha, no siente el dolor en el lado izquierdo').some((p) => /ptosis\/L/.test(p.ptr) || p.v === 'none')).toBe(false)
  })
  it('«cerebellar» no se lee como Bell (límite de palabra)', () => {
    for (const text of ['right cerebellar syndrome', 'cerebellar ataxia right', 'síndrome cerebeloso derecho']) {
      expect(flat(text).filter((p) => p.ptr.includes('/VII/')), text).toEqual([])
    }
    expect(flat('right cerebellar syndrome')).toContainEqual({ ptr: '/coordination/finger_nose/R', v: 'dysmetria' })
    expect(flat('parálisis de Bell derecha').some((p) => p.ptr.includes('/VII/forehead/R'))).toBe(true)
    expect(flat('fenómeno de Bell derecho').filter((p) => p.ptr.includes('/VII/'))).toEqual([])
  })
  it('la frente decide: «respeta / conservada» = central; «incluye / afecta» = periférica', () => {
    const forehead = (text: string) => parts(text).opts.flat().map((o) => o.find((p) => p.ptr.includes('/forehead/'))?.v)
    for (const text of ['parálisis facial derecha que respeta la frente', 'parálisis facial derecha con frente conservada', 'parálisis facial derecha, respeta la frente']) {
      const v = forehead(text); expect(v.length, text).toBeGreaterThan(0); expect(new Set(v), text).toEqual(new Set(['normal']))
    }
    for (const text of ['parálisis facial derecha que incluye la frente', 'parálisis facial derecha, afecta la frente', 'parálisis facial derecha, no arruga la frente']) {
      const v = forehead(text); expect(v.length, text).toBeGreaterThan(0); expect(new Set(v), text).toEqual(new Set(['weak']))
    }
  })
  it('«comisura desviada a la izquierda»: la debilidad es del lado contrario (derecho); «caída» no se invierte', () => {
    const lower = (text: string) => new Set(parts(text).opts.flat().flatMap((o) => o.filter((p) => p.ptr.includes('/lower_face/')).map((p) => p.ptr.slice(-1))))
    expect(lower('comisura desviada a la izquierda')).toEqual(new Set(['R']))
    expect(lower('desviación de la comisura bucal a la derecha')).toEqual(new Set(['L']))
    expect(lower('caída de la comisura izquierda')).toEqual(new Set(['L']))
  })
  it('«incluye / respeta la cara» se aplica en hemihipoestesia y en hemiparesia', () => {
    expect(flat('hemihipoestesia derecha que incluye la cara')).toContainEqual({ ptr: '/sensory/patterns/hemibody/includes_face', v: true })
    expect(flat('hemihipoestesia derecha que respeta la cara')).toContainEqual({ ptr: '/sensory/patterns/hemibody/includes_face', v: false })
    expect(parseText('hemihipoestesia derecha que incluye la cara').unparsed).toEqual([])
    const hp = flat('hemiparesia izquierda que incluye la cara')
    expect(hp).toContainEqual({ ptr: '/cranial_nerves/VII/lower_face/L', v: 'weak' })
    expect(hp).toContainEqual({ ptr: '/cranial_nerves/VII/forehead/L', v: 'normal' })
    expect(flat('hemiparesia izquierda que respeta la cara').filter((p) => p.ptr.includes('/VII/'))).toEqual([])
  })
  it('varios hallazgos en una frase se extraen todos', () => {
    const all = flat('Wallenberg derecho, disfagia, ataxia derecha y Babinski derecho')
    for (const ptr of ['/cranial_nerves/IX_X/dysphagia', '/coordination/finger_nose/R', '/reflexes/plantar/R/response', '/cranial_nerves/pupils/size/R']) expect(all.map((p) => p.ptr), ptr).toContain(ptr)
  })
  it('lo negado no se propone', () => {
    expect(flat('sin disfagia').some((p) => p.ptr.includes('dysphagia') && p.v === 'present')).toBe(false)
    expect(flat('anosognosia ausente').some((p) => p.v === 'present')).toBe(false)
  })
})
