import { describe, expect, it } from 'vitest'
import { LAYERS, LOADING_TEXT, loadingState } from '../../viewer3d/src/viewer/layers'

const p = (...ids: string[]) => ({ regions: ids.map((atlas_id) => ({ atlas_id, role: 'lesion' })) }) as any

describe('what the 3D viewer says while it loads', () => {
  it('the base atlas comes first, whatever the case is', () => expect(loadingState(p('sc.t6.m.cord'), false, [])).toEqual({ main: 'atlas' }))
  it('the layer that holds the lesion is announced in the centre; any other one, as a tag', () => {
    expect(loadingState(p('sc.t6.m.cord'), true, ['deep', 'spinal'])).toEqual({ main: 'spinal' })
    expect(loadingState(p('pns.brachial.r.median'), true, ['spinal', 'pns'])).toEqual({ main: 'pns' })
    expect(loadingState({ regions: [], spans: [{ atlas_id: 'sc.l.lateral_corticospinal', from: 'c1', to: 't6' }] } as any, true, ['spinal'])).toEqual({ main: 'spinal' })
    expect(loadingState(p('ctx.l.precentral'), true, ['vessels'])).toEqual({ extra: 'vessels' })
  })
  it('a cord that is only the pathway of a cortical lesion does not take the centre', () =>
    expect(loadingState({ regions: [{ atlas_id: 'ctx.l.precentral', role: 'lesion' }, { atlas_id: 'sc.c5.r.lateral_corticospinal', role: 'pathway' }] } as any, true, ['spinal'])).toEqual({ extra: 'spinal' }))
  it('nothing pending, nothing said; every layer has its text in both languages', () => {
    expect(loadingState(p('sc.t6.m.cord'), true, [])).toEqual({})
    for (const L of LAYERS.filter((x) => !x.base)) for (const l of ['es', 'en'] as const) expect(LOADING_TEXT[l][L.key], L.key).toBeTruthy()
  })
})
