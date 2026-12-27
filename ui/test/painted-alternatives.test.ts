import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { localizeSeries } from '../../algo/src/index.ts'
import { EXAMPLES } from '../src/app/examples'
import { runEngineSync } from '../src/engine/run'
import { paintedHypotheses, plausibleAlternatives, viewerPayload } from '../src/result/highlight'
import { doubtItems, present } from '../src/result/present'

const FIX = new URL('../../algo/fixtures/', import.meta.url)
const file = (id: string) => [`${id}.input.json`, `multifocal/${id}.input.json`, `cognition/${id}.input.json`].map((f) => new URL(f, FIX)).find((u) => { try { readFileSync(u); return true } catch { return false } })!
const run = (id: string) => runEngineSync(JSON.parse(readFileSync(file(id), 'utf8')))
const ids = (out: any) => [...(viewerPayload(out)?.regions ?? []), ...(viewerPayload(out)?.spans ?? [])].map((r) => r.atlas_id)
const cortical = (out: any) => ids(out).filter((a) => /^(ctx|terr\.aca)\./.test(a))

describe('the 3D paints the main localization, not the other alternatives', () => {
  it('spinal and peripheral cases do not paint the cortex of a 0 % cortical alternative', () => {
    for (const id of ['asa_infarct_day7_spastic', 'spastic_paraparesis_no_level', 'guillain_barre', 'guillain_barre_early_reflexes_kept']) {
      const out = run(id)
      // the engine still sends a cortical alternative (it stays in «En duda»); the viewer just does not paint it
      expect(out.highlight.regions.some((r: any) => r.hypothesis !== 'h1' && /^(ctx|terr\.aca)\./.test(r.atlas_id)), id).toBe(true)
      expect(cortical(out), id).toEqual([])
      // …and it is still listed in «En duda»
      const alt = out.highlight.regions.find((r: any) => r.hypothesis !== 'h1' && /^(ctx|terr\.aca)\./.test(r.atlas_id)).hypothesis
      expect(doubtItems(out, present(out).others, 'es').some((d) => d.h.id === alt), id).toBe(true)
    }
  })
  it('the trauma series that turns spastic (28 March) does not paint the cortex', () => {
    const { out } = localizeSeries(JSON.parse(readFileSync(new URL('series/cord_shock_to_spastic.series.json', FIX), 'utf8')))
    expect(cortical(out)).toEqual([])
  })
  it('in every example, everything painted belongs to the main, multifocal or tied hypotheses, or is a faint plausible alternative', () => {
    for (const e of EXAMPLES) {
      const out = run(e.id), keep = paintedHypotheses(out), faint = plausibleAlternatives(out, keep)
      const p = viewerPayload(out)
      for (const r of [...(p?.regions ?? []), ...(p?.spans ?? [])]) {
        const where = `${e.id}: ${r.atlas_id} (${r.hypothesis}, ${r.role})`
        expect(!r.hypothesis || keep.has(r.hypothesis) || (faint.has(r.hypothesis) && r.role === 'candidate'), where).toBe(true)
      }
    }
  })
  it('a plausible alternative (≥ 15 %) is drawn as a possible zone, without its territory (M1)', () => {
    const out = run('foot_drop_l5_dermatome'), faint = plausibleAlternatives(out)
    expect(faint.size).toBeGreaterThan(0)
    const alt = (viewerPayload(out)?.regions ?? []).filter((r) => faint.has(r.hypothesis!))
    expect(alt.length).toBeGreaterThan(0)
    expect(alt.every((r) => r.role === 'candidate')).toBe(true)
  })
  it('a multifocal result still paints each of its lesions', () => {
    const out = run('wallenberg_right__peroneal_left')
    const hyp = new Set((viewerPayload(out)?.regions ?? []).filter((r) => r.role === 'lesion').map((r) => r.hypothesis))
    expect(hyp.size).toBeGreaterThanOrEqual(2)
  })
})
