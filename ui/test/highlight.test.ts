import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { runEngineSync } from '../src/engine/run'
import { lesionCaption } from '../src/result/caption'
import { expandSpan, mapHighlight } from '../src/result/highlight'

const dir = new URL('../../algo/fixtures/', import.meta.url)

describe('highlight mapping (lesion spans)', () => {
  it('expands sc.<lat>.<tract> over from/to inclusive', () => {
    expect(expandSpan({ atlas_id: 'sc.r.hemicord', from: 't8', to: 't8' })).toEqual(['sc.t8.r.hemicord'])
    expect(expandSpan({ atlas_id: 'sc.l.lateral_corticospinal', from: 'c5', to: 't1' })).toEqual([
      'sc.c5.l.lateral_corticospinal', 'sc.c6.l.lateral_corticospinal', 'sc.c7.l.lateral_corticospinal',
      'sc.c8.l.lateral_corticospinal', 'sc.t1.l.lateral_corticospinal',
    ])
  })

  it('Brown-Séquard T8: the lesion span is the main localization, labelled Hemimédula derecha T8', () => {
    const out = runEngineSync(JSON.parse(readFileSync(new URL('brown_sequard_right_t8.input.json', dir), 'utf8')))
    const raw = out.highlight
    expect(raw.spans?.some((s: any) => s.atlas_id === 'sc.r.hemicord' && s.role === 'lesion')).toBe(true)
    const payload = mapHighlight(raw, out.hypotheses)
    const lesions = (payload?.regions ?? []).filter((r) => (r.role ?? 'lesion') === 'lesion')
    expect(lesions.map((r) => r.atlas_id)).toContain('sc.t8.r.hemicord')
    const main = lesions.find((r) => r.atlas_id === 'sc.t8.r.hemicord')!
    expect(main.role).toBe('lesion')
    expect(main.label).toBe('Hemimédula derecha T8')
    const cap = lesionCaption(payload, null)
    expect(cap?.name).toBe('Hemimédula derecha T8')
    expect(cap?.more).toBe(0)
  })
})
