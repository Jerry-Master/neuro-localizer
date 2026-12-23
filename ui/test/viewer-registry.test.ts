import { describe, expect, it } from 'vitest'
import { Registry, sideOfId, type RegistryJson } from '../../viewer3d/src/viewer/registry'
import COMPACT from '../../viewer3d/public/registry.json'
import DRAFT from '../../docs/atlas-registry-draft.json'
import RENDERABLE from '../../viewer3d/pipeline/renderable-ids.json'

// What the 3D viewer draws for an id without its own mesh (3D-B-02), against the real registry and the real mesh list.
const json = COMPACT as unknown as RegistryJson
const reg = new Registry(json)
const all = new Set<string>((RENDERABLE as any).ids)
const one = (id: string, r = reg, ren = all) => r.resolveOne({ atlas_id: id }, ren, new Set())

describe('viewer registry fallback', () => {
  it('the compact registry carries every fallback of the draft, in order', () => {
    for (const r of (DRAFT as any).regions) expect(json.fallback?.[r.id] ?? []).toEqual([r.fallback_to, r.fallback_to_secondary].filter(Boolean))
    expect(json.approx).toContain('ctx.l.grp_fef')
  })
  it('PICA uses its declared fallback and an approximation says so', () => {
    expect(one('terr.pica.l.main')).toMatchObject({ status: 'fallback', used: 'terr.vb.l.inferior_cerebellar', renderIds: ['terr.vb.l.inferior_cerebellar'] })
    expect(one('ctx.l.grp_fef').approx).toBe(true)
    expect(one('terr.pica.l.main').approx).toBeUndefined()
  })
  it('a structure with a side never lights the other side, whatever its ancestor holds', () => {
    let fell = 0
    for (const id of Object.keys(json.regions)) {
      const side = sideOfId(id), r = one(id)
      if (r.status !== 'fallback' || !side) continue
      fell++
      for (const x of r.renderIds) expect([null, side], `${id} → ${x}`).toContain(sideOfId(x))
    }
    expect(fell).toBeGreaterThan(100)
  })
  it('declared fallback goes before the parent; the secondary is used when the first has no mesh', () => {
    const r = new Registry({ registry_version: 't', fallback: { 'bs.pons.l.x': ['bs.pons.l.a', 'bs.pons.l.b'] }, regions: { 'bs.pons.m.gross': [null, 'P'], 'bs.pons.l.x': ['bs.pons.m.gross', 'X'], 'bs.pons.l.a': ['bs.pons.m.gross', 'A'], 'bs.pons.l.b': ['bs.pons.m.gross', 'B'], 'bs.pons.r.a': ['bs.pons.m.gross', 'C'] } })
    expect(one('bs.pons.l.x', r, new Set(['bs.pons.l.a', 'bs.pons.l.b', 'bs.pons.r.a'])).renderIds).toEqual(['bs.pons.l.a'])
    expect(one('bs.pons.l.x', r, new Set(['bs.pons.l.b', 'bs.pons.r.a'])).renderIds).toEqual(['bs.pons.l.b'])
  })
})
