import { describe, expect, it } from 'vitest'
import { BUILDERS, builderPatches, GRADES, zonesOf } from '../src/catalog/builders'
import { lookupLeaf } from '../src/catalog/catalog'
import { hitLabel, search, splitSide } from '../src/model/search'

const first = (q: string) => search(q)[0]
const firstPtr = (q: string) => { const h = first(q); return h?.kind === 'item' ? h.field.ptr : h?.kind }

describe('search synonyms (UI-B-04, UI-B-08)', () => {
  it('«espasticidad», «hipertonía» and «espástico» lead to tone, not Ashworth', () => {
    for (const q of ['espasticidad', 'hipertonía', 'hipertonia', 'espástico']) {
      expect(['/motor/tone/upper_limb/{S}', '/motor/tone/lower_limb/{S}'], q).toContain(firstPtr(q))
    }
  })
  it('«anestesia», «hipoestesia» and «parestesias» lead to the sensory section', () => {
    for (const q of ['anestesia', 'hipoestesia', 'parestesias']) {
      const h = first(q)
      expect(h?.kind, q).toBe('section')
      expect(h?.kind === 'section' && h.section.id, q).toBe('sensory')
    }
  })
  it('«vértigo» finds the vestibular examination', () => {
    const ptrs = search('vértigo').flatMap((h) => (h.kind === 'item' ? [h.field.ptr] : []))
    expect(ptrs).toContain('/cranial_nerves/VIII/head_impulse/{S}')
    expect(ptrs).toContain('/cranial_nerves/eom/nystagmus/present')
  })
})

describe('search with a side (UI-B-07)', () => {
  it('splits the side word off the query', () => {
    expect(splitSide('codo derecho')).toEqual({ q: 'codo', side: 'R' })
    expect(splitSide('plantar izq')).toEqual({ q: 'plantar', side: 'L' })
    expect(splitSide('rotuliano bilateral')).toEqual({ q: 'rotuliano', side: 'both' })
    expect(splitSide('codo')).toEqual({ q: 'codo', side: undefined })
    // while typing: a side word with 3+ letters already counts; never the first word
    expect(splitSide('codo dere')).toEqual({ q: 'codo', side: 'R' })
    expect(splitSide('codo izqu')).toEqual({ q: 'codo', side: 'L' })
    expect(splitSide('derecho')).toEqual({ q: '', side: 'R' })
    expect(splitSide('bilat')).toEqual({ q: 'bilat', side: undefined })
  })
  it('«codo derecho» finds the elbow rows, each carrying the right side', () => {
    const hits = search('codo derecho')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.map((h) => (h.kind === 'item' ? h.field.ptr : ''))).toEqual(search('codo').map((h) => (h.kind === 'item' ? h.field.ptr : '')))
    for (const h of hits) if (h.kind === 'item' && h.field.ptr.includes('{S}')) expect(h.side).toBe('R')
  })
  it('a side alone gives nothing; a pattern with sides carries it', () => {
    expect(search('derecho')).toEqual([])
    const h = search('hemiparesia izquierda')[0]
    expect(h?.kind === 'builder' && h.side).toBe('L')
    expect(hitLabel(h!, 'es')).toBe('Hemiparesia · lado izquierdo')
    expect(search('codo der').length).toBeGreaterThan(0)
  })
})

describe('words that need concreting (UI-F-15)', () => {
  const b = (id: string) => BUILDERS.find((x) => x.id === id)!
  it('«debilidad», «hemiparesia»… open the sheet first; the strength section is still offered', () => {
    for (const q of ['debilidad', 'hemiparesia', 'paraplejía', 'arreflexia', 'reflejos vivos']) expect(first(q)?.kind, q).toBe('builder')
    expect(search('debilidad').some((h) => h.kind === 'section' && h.section.id === 'motor')).toBe(true)
  })
  it('nothing is filled in until where, side and grade are known', () => {
    expect(builderPatches(b('weakness'), { zones: ['foot'], side: 'L' })).toEqual([])
    expect(builderPatches(b('weakness'), { zones: [], side: 'L', grade: '3' })).toEqual([])
    expect(builderPatches(b('weakness'), { zones: ['foot'], side: 'L', grade: '3' }).map((x) => x.ptr)).toEqual(['/motor/groups/ankle_dorsiflexion/L', '/motor/groups/ankle_plantarflexion/L', '/motor/groups/hallux_extension/L'])
    expect(builderPatches(b('areflexia'), { zones: ['achilles'], side: 'both', grade: '0' })).toHaveLength(2)
  })
  it('every field a sheet can fill exists in the form with that value', () => {
    for (const x of BUILDERS) for (const g of GRADES[x.kind]) for (const p of builderPatches(x, { zones: zonesOf(x.kind).map((z) => z.id), side: 'both', grade: g.v })) expect(lookupLeaf(p.ptr)?.ref.field.options, p.ptr).toContain(p.v)
  })
})
