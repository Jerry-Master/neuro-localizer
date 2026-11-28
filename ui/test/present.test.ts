import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { runEngineSync } from '../src/engine/run'
import { against, discriminators, hypothesisTitle, notExplained, notices, present, reasoningFor, scaleOf, structureName, suggestions, territoryName } from '../src/result/present'

const dir = new URL('../../algo/fixtures/', import.meta.url)
const cases = readdirSync(dir).filter((f) => f.endsWith('.input.json'))
const FORBIDDEN = /\b(UMN|LMN|izq\.|der\.|clono|h\d\b|fit|score|LOC-|DRV-|nrm\.|rnk\.|drv\.|loc\.|ctx\.|terr\.|prior|Discriminador)/

describe('result presentation (clinical copy only)', () => {
  for (const f of cases) {
    it(f, () => {
      const out = runEngineSync(JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
      const p = present(out)
      expect(p.status).toBe('ok')
      const texts = [hypothesisTitle(p.main, 'es'), structureName(p.main, 'es'), territoryName(p.main, 'es') ?? '', ...reasoningFor(p.main, out, 'es'),
        ...[p.main, ...p.others].flatMap((h) => [hypothesisTitle(h, 'es'), structureName(h, 'es'), notExplained(h, 'es'), against(h, 'es'), ...discriminators(h, 'es').pro, ...discriminators(h, 'es').con]), suggestions(out, 'es'), ...notices(out, 'es')]
      for (const t of texts) expect(t, t).not.toMatch(FORBIDDEN)
      expect(reasoningFor(p.main, out, 'es').length).toBeGreaterThanOrEqual(2)
      expect(scaleOf(p.main, out.hypotheses)).toBe('most')
    })
  }
  it('left MCA: title, laterality and territory', () => {
    const out = runEngineSync(JSON.parse(readFileSync(new URL('left_mca.input.json', dir), 'utf8')))
    const p = present(out)
    expect(hypothesisTitle(p.main, 'es')).toBe('Afectación cortical izquierda')
    const r = reasoningFor(p.main, out, 'es')
    expect(r.join(' ')).toContain('contralaterales a la lesión')
    expect(r.join(' ')).toContain('Hemiparesia braquiofacial derecha')
    expect(territoryName(p.main, 'es')).toContain('ACM izquierda')
  })
  it('discriminators: for / against without weights', () => {
    const out = runEngineSync(JSON.parse(readFileSync(new URL('l5_radiculopathy_left.input.json', dir), 'utf8')))
    const d = discriminators(out.hypotheses[0], 'es')
    expect(d.pro.length).toBe(3)
    expect(d.pro.join(' ')).not.toMatch(/\d\.\d|DSC|n\. /)
    const cts = runEngineSync(JSON.parse(readFileSync(new URL('median_cts_right.input.json', dir), 'utf8')))
    expect(discriminators(cts.hypotheses[1], 'es').con.length).toBe(2)
  })
  it('scale thresholds', () => {
    const hs = [{ confidence: 0.5 }, { confidence: 0.42 }, { confidence: 0.2 }, { confidence: 0.1 }]
    expect(hs.map((h) => scaleOf(h, hs))).toEqual(['most', 'most', 'also', 'less'])
  })
})
