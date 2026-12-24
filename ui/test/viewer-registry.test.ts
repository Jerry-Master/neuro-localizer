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
  })
  it('PICA uses its declared fallback, which is not an approximation', () => {
    expect(one('terr.pica.l.main')).toMatchObject({ status: 'fallback', used: 'terr.vb.l.inferior_cerebellar', renderIds: ['terr.vb.l.inferior_cerebellar'] })
    expect(one('terr.pica.l.main').approx).toBeUndefined()
  })
  it('a structure with a side never lights the other side, whatever its ancestor holds', () => {
    let fell = 0
    for (const id of Object.keys(json.regions)) {
      const side = sideOfId(id), r = one(id)
      if (r.status !== 'fallback' || !side) continue
      fell++
      for (const x of r.renderIds) expect(sideOfId(x), `${id} → ${x}`).toBe(side)
    }
    expect(fell).toBeGreaterThan(100)
  })
  it('declared fallback goes before the parent; the secondary is used when the first has no mesh', () => {
    const r = new Registry({ registry_version: 't', fallback: { 'bs.pons.l.x': ['bs.pons.l.a', 'bs.pons.l.b'] }, regions: { 'bs.pons.m.gross': [null, 'P'], 'bs.pons.l.x': ['bs.pons.m.gross', 'X'], 'bs.pons.l.a': ['bs.pons.m.gross', 'A'], 'bs.pons.l.b': ['bs.pons.m.gross', 'B'], 'bs.pons.r.a': ['bs.pons.m.gross', 'C'] } })
    expect(one('bs.pons.l.x', r, new Set(['bs.pons.l.a', 'bs.pons.l.b', 'bs.pons.r.a'])).renderIds).toEqual(['bs.pons.l.a'])
    expect(one('bs.pons.l.x', r, new Set(['bs.pons.l.b', 'bs.pons.r.a'])).renderIds).toEqual(['bs.pons.l.b'])
  })
  it('the vestibular nuclei of the medulla and the frontal eye field have their own mesh, on their side', () => {
    for (const s of ['l', 'r']) for (const id of [`bs.medulla.${s}.vestibular_nuclei`, `bs.pons.${s}.vestibular_nuclei`, `ctx.${s}.grp_fef`])
      expect(one(id)).toMatchObject({ status: 'ok', renderIds: [id] })
    expect(one('ctx.l.caudalmiddlefrontal').renderIds.sort()).toEqual(['ctx.l.caudalmiddlefrontal', 'ctx.l.grp_fef'])
  })
  it('follows a chain of declared substitutes and keeps the «approximate» mark', () => {
    const r = new Registry({ registry_version: 't', approx: ['bs.pons.l.a'], fallback: { 'bs.pons.l.x': ['bs.pons.l.a'], 'bs.pons.l.a': ['bs.pons.l.b'] }, regions: { 'bs.pons.l.x': [null, 'X'], 'bs.pons.l.a': [null, 'A'], 'bs.pons.l.b': [null, 'B'] } })
    expect(one('bs.pons.l.x', r, new Set(['bs.pons.l.b']))).toMatchObject({ used: 'bs.pons.l.b', approx: true, renderIds: ['bs.pons.l.b'] })
  })
  it('cord: a tract without mesh is drawn at the nearest level that has it, never as its neighbours or the whole cord', () => {
    for (const lv of ['s3', 's4', 's5', 'co1']) expect(one(`sc.${lv}.l.lateral_corticospinal`)).toMatchObject({ approx: true, renderIds: ['sc.s2.l.lateral_corticospinal'] })
    for (const id of Object.keys(json.regions).filter((x) => /^sc\.[a-z]+\d+\.[lr]\./.test(x))) { const r = one(id); expect(r.renderIds.length, id).toBe(r.status === 'not_at_level' ? 0 : 1) }
    expect(one('sc.co1.m.cord').used).toBe('sc.s5.m.cord')
  })
  it('cord: nothing is drawn at a level where the tract does not exist, instead of its nearest level', () => {
    for (const id of ['sc.t7.l.fasciculus_cuneatus', 'sc.l1.r.fasciculus_cuneatus', 'sc.c8.l.intermediolateral_column', 'sc.t9.r.anterior_corticospinal', 'sc.l3.l.descending_sympathetic', 'sc.s5.l.onuf', 'sc.s1.r.sacral_parasympathetic'])
      expect(one(id), id).toMatchObject({ status: 'not_at_level', renderIds: [] })
    expect(one('sc.t6.l.fasciculus_cuneatus').status).toBe('ok')
    expect(one('sc.t7.l.anterior_corticospinal')).toMatchObject({ status: 'fallback', approx: true, renderIds: ['sc.t4.l.anterior_corticospinal'] })
  })
  it('a structure named as spared is not painted by a group that contains it', () => {
    const rs = reg.resolve({ regions: [{ atlas_id: 'pns.brachial.r.median', role: 'pathway' }, { atlas_id: 'pns.brachial.r.anterior_interosseous', role: 'spared' }] } as any, all, new Set())
    expect(rs[0].renderIds.length).toBeGreaterThan(0)
    expect(rs[0].renderIds).not.toContain(rs[1].renderIds[0])
  })
})
