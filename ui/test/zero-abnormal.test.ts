import { describe, expect, it } from 'vitest'
import { lookupLeaf, SECTIONS } from '../src/catalog/catalog'
import { abnormalCount, DEFAULT_SECTIONS, hasDefaults, initialState, pendingItems } from '../src/model/defaults'
import { reducer } from '../src/model/store'
import { ux } from '../src/i18n/ux'

describe('0 hallazgos alterados (VP)', () => {
  const st = initialState()
  // Everything starts with a value: something is pending only once the doctor marks it «No explorado».
  const skipped = ['gait', 'mental'].reduce((x, section) => reducer(x, { type: 'sectionUnexplored', section }), st)
  const items = pendingItems(skipped.entries)
  it('text ES/EN', () => {
    expect(abnormalCount(st.entries)).toBe(0)
    expect(ux('result.zero', 'es')).toBe('No has marcado hallazgos alterados: no hay datos para localizar una lesión.')
    expect(ux('result.zero', 'en')).toMatch(/no abnormal|not marked any abnormal/i)
    expect(ux('result.pending.title', 'es')).toBe('Pendiente de explorar')
  })
  it('nothing is pending on a new exam', () => {
    expect(pendingItems(st.entries)).toEqual([])
  })
  it('lists only what is «No explorado»: no value sent for any listed item', () => {
    expect(items.map((x) => x.section)).toEqual(['mental', 'gait'])
    for (const it of items) expect(Object.keys(skipped.entries).some((p) => lookupLeaf(p)?.ref.section.id === it.section)).toBe(false)
  })
  it('each item opens an existing form section (tap → onExamine(section, ptr))', () => {
    for (const it of items) expect(SECTIONS.some((s) => s.id === it.section)).toBe(true)
  })
  it('insufficient with abnormal findings: sections with defaults are never suggested', () => {
    for (const id of DEFAULT_SECTIONS) expect(hasDefaults(id, st.entries), id).toBe(true)
    expect(hasDefaults('gait', skipped.entries)).toBe(false)
  })
})
