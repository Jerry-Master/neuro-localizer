import { describe, expect, it } from 'vitest'
import { FIELDS, SYNDROMES } from '../src/catalog/catalog'
import { search } from '../src/model/search'
import { syndromePhrases } from '../src/model/syndrome-phrases'
import { presetPatches } from '../src/model/presets'
import { initialState } from '../src/model/defaults'
import { reducer } from '../src/model/store'
import { parseText } from '../src/parse/parser'

const P = (id: string) => SYNDROMES.find((p) => p.id === id)!
const known = new Set(FIELDS.flatMap((f) => (f.field.ptr.includes('{S}') ? ['R', 'L'].map((s) => f.field.ptr.replace('{S}', s)) : [f.field.ptr])))

describe('f3 · síndromes', () => {
  it('hay 9 síndromes de una palabra + 3 de VII, y todos escriben punteros del catálogo', () => {
    const ids = SYNDROMES.filter((p) => !p.group && !p.hidden).map((p) => p.id)
    for (const id of ['neglect', 'hemiparesis', 'pyramidal', 'broca', 'wernicke', 'cerebellar', 'meningeal', 'hemihypesthesia']) expect(ids).toContain(id) // facial es el noveno (VII)
    expect(SYNDROMES.filter((p) => p.group === 'cn.VII')).toHaveLength(3)
    // todos los punteros del diccionario (síndromes, epónimos, coloquial y léxico de MedBot) existen en el catálogo
    for (const p of SYNDROMES) for (const sd of (p.sides ? ['R', 'L'] : ['both']) as ('R' | 'L' | 'both')[]) for (const x of presetPatches(p, sd)) expect(known.has(x.ptr), `${p.id} ${x.ptr}`).toBe(true)
  })
  it('heminegligencia a la izquierda propone solo el lado L (lo que define el síndrome), sin confirmar', () => {
    const patches = presetPatches(P('neglect'), 'L')
    expect(patches).toEqual([{ ptr: '/mental_status/neglect/side', v: 'L' }])
    const s = reducer(initialState(), { type: 'propose', patches, raw: 'Heminegligencia' })
    expect(s.entries['/mental_status/neglect/side']).toMatchObject({ v: 'L', ok: false })
  })
  it('VII Central queda «sin confirmar» y descartar devuelve el normal por defecto', () => {
    const patches = presetPatches(P('central'), 'R')
    let s = reducer(initialState(), { type: 'propose', patches })
    expect(s.entries['/cranial_nerves/VII/lower_face/R']).toMatchObject({ v: 'weak', ok: false })
    expect(s.entries['/cranial_nerves/VII/forehead/R'].ok).toBe(false)
    s = reducer(s, { type: 'discard', ptr: '/cranial_nerves/VII/lower_face/R' })
    expect(s.entries['/cranial_nerves/VII/lower_face/R']).toMatchObject({ v: 'normal', src: 'default', ok: true })
    s = reducer(s, { type: 'discard', ptr: '/cranial_nerves/VII/forehead/R' })
    expect(s.entries['/cranial_nerves/VII/forehead/R']).toMatchObject({ src: 'default', ok: true })
  })
})

describe('f3 · buscador', () => {
  it('sinónimos y acentos: «Babinski» → plantar; «heminegligencia» → síndrome primero', () => {
    expect(search('babinski').some((h) => h.kind === 'item' && h.field.ptr.startsWith('/reflexes/plantar'))).toBe(true)
    expect(search('HEMINEGLIGENCIA')[0]).toMatchObject({ kind: 'syndrome' })
    expect(search('paralisis facial central')[0]).toMatchObject({ kind: 'syndrome' })
    expect(search('x')).toEqual([])
  })
  it('un grupo se encuentra por su título', () => {
    expect(search('Pupilas y párpados').some((h) => h.kind === 'group')).toBe(true)
  })
  it('UI-B-02: «debilidad» y variantes llevan a la sección de fuerza', () => {
    for (const q of ['debilidad', 'Debilidad', 'debil', 'débil', 'weakness']) {
      const motor = search(q).find((h) => h.kind === 'section' && h.section.id === 'motor')
      expect(motor, q).toBeDefined()
    }
    // UI-F-15: first the sheet that asks where, on which side and how much; the section comes right after.
    expect(search('debilidad')[0]).toMatchObject({ kind: 'builder', builder: { id: 'weakness' } })
    // «paresia» ya llegaba a los músculos (lista de abreviaturas): se mantiene.
    expect(search('paresia')[0]).toMatchObject({ kind: 'item', section: { id: 'motor' } })
  })
})

describe('f3 · «frente normal» = facial central', () => {
  for (const txt of ['parálisis facial derecha con frente normal', 'paresia facial izquierda, frente conservada']) {
    it(txt, () => {
      const out = parseText(txt)
      const q = out.pending[0]
      expect(q).toBeDefined()
      // solo opciones centrales (frente normal) y ninguna periférica
      expect(q.options.every((o) => o.patch.some((x) => x.ptr.includes('/forehead/') && x.v === 'normal'))).toBe(true)
    })
  }
})


describe('frases clínicas del patrón (SyndromeBody)', () => {
  const phrases = (id: string, side: 'R' | 'L') => syndromePhrases(presetPatches(SYNDROMES.find((p) => p.id === id)!, side), 'es')
  it('Horner: ptosis y miosis, no nombres de campo', () => {
    const xs = phrases('horner', 'R')
    expect(xs).toEqual(['Ptosis parcial D', 'Miosis D'])
    expect(xs.join(' ')).not.toMatch(/Lado:|Alteración:|Tamaño pupilar/)
  })
  it('Wallenberg: los parches sensoriales se juntan en una sola frase', () => {
    const xs = phrases('wallenberg', 'R')
    expect(xs).toContain('Ptosis parcial D')
    expect(xs).toContain('Miosis D')
    expect(xs.filter((x) => /Sensibilidad/.test(x))).toEqual([
      'Sensibilidad termoalgésica disminuida en hemicuerpo izquierdo',
      'Sensibilidad termoalgésica facial disminuida D',
    ])
    expect(xs.join(' ')).not.toMatch(/Lado:|Alteración:|Hipoestesia:|Hipo\\b/)
  })
  it('heminegligencia: el valor es el lado, no «Lado: Izquierdo»', () => {
    expect(phrases('neglect', 'L')).toEqual(['Lado ignorado I'])
  })
})
