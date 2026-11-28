import { describe, expect, it } from 'vitest'
import { lookupLeaf, SECTIONS } from '../src/catalog/catalog'
import { abnormalCount, DEFAULT_SECTIONS, hasDefaults, initialState, pendingItems } from '../src/model/defaults'
import { reducer } from '../src/model/store'
import { ux } from '../src/i18n/ux'

describe('0 hallazgos alterados (VP)', () => {
  const st = initialState()
  const items = pendingItems(st.entries)
  it('text ES/EN', () => {
    expect(abnormalCount(st.entries)).toBe(0)
    expect(ux('result.zero', 'es')).toBe('No has marcado hallazgos alterados: no hay datos para localizar una lesión.')
    expect(ux('result.zero', 'en')).toMatch(/no abnormal|not marked any abnormal/i)
    expect(ux('result.pending.title', 'es')).toBe('Pendiente de explorar')
  })
  it('lists only what is «No explorado»: no value sent for any listed item', () => {
    for (const it of items) {
      if (it.ptr) {
        const fl = lookupLeaf(it.ptr.replace('{S}', 'R'))?.ref.field ?? lookupLeaf(it.ptr)?.ref.field
        expect(fl, it.ptr).toBeTruthy()
        const leaves = it.ptr.includes('{S}') ? [it.ptr.replace('{S}', 'R'), it.ptr.replace('{S}', 'L')] : [it.ptr]
        for (const p of leaves) expect(st.entries[p], p).toBeUndefined()
      } else {
        expect(Object.keys(st.entries).some((p) => lookupLeaf(p)?.ref.section.id === it.section)).toBe(false)
      }
    }
    const labels = items.map((x) => x.label.es)
    expect(labels).toEqual(expect.arrayContaining(['Fondo de ojo', 'Campos visuales', 'Respuesta plantar', 'Marcha y equilibrio', 'Estado mental, lenguaje y habla']))
  })
  it('never lists a default section, nor anything normal by default', () => {
    const wholeSections = items.filter((x) => !x.ptr).map((x) => x.section)
    for (const id of DEFAULT_SECTIONS) expect(wholeSections).not.toContain(id)
    for (const it of items) if (it.ptr) expect(it.ptr).not.toMatch(/\/motor\/groups|\/deep_tendon\/|\/coordination\//)
    expect(wholeSections).toContain('gait') // marcha: entirely «No explorado»
    expect(items.some((x) => x.section === 'gait' && x.ptr)).toBe(false)
  })
  it('each item opens an existing form section (tap → onExamine(section, ptr))', () => {
    for (const it of items) expect(SECTIONS.some((s) => s.id === it.section)).toBe(true)
    // after examining the fundus it leaves the list
    const after = pendingItems(reducer(st, { type: 'set', ptr: '/cranial_nerves/II/fundus/R', v: 'normal' }).entries)
    expect(after.some((x) => x.ptr === '/cranial_nerves/II/fundus/{S}')).toBe(false)
  })
  it('insufficient with abnormal findings: sections with defaults are never suggested', () => {
    expect(hasDefaults('motor', st.entries)).toBe(true)
    expect(hasDefaults('gait', st.entries)).toBe(false)
    expect(hasDefaults('mental', st.entries)).toBe(false)
  })
})
