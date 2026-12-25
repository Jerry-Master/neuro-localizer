// External review of the gyri graph and the result lists.
import { describe, expect, it } from 'vitest'
import { localize } from '../../algo/src/index.ts'
import reg from '../../docs/atlas-registry-draft.json'
import exam from '../../algo/test/ui-shortcuts/brown_sequard_R_motor_only.input.json'
import { buildGraph } from '../src/components/DecisionGraph'
import { affectedOf } from '../src/result/affected'
import { doubtItems, hypothesisTitle, isTied, ladderSteps } from '../src/result/present'

const H = (id: string, o: object) => ({ id, level: 'cortex', side: 'L', specificity: 'specific', explains: [], ...o })
describe('«En duda»', () => {
  const a = H('h2', { level: 'subcortical', structure: { short_label: 'Cápsula interna izquierda' } })
  const b = H('h3', { level: 'subcortical', structure: { short_label: 'Región estriatocapsular izquierda' } })
  const main = H('h1', { structure: { short_label: 'Corteza izquierda' } })
  it('two with the same title say their structure', () => {
    expect(doubtItems({ hypotheses: [main, a, b] }, [a, b], 'es').map((x) => x.title)).toEqual(['Cápsula interna izquierda', 'Región estriatocapsular izquierda'])
  })
  it('one with a title of its own keeps it, and a generic one is left out next to a specific one', () => {
    const generic = H('h4', { level: 'subcortical', specificity: 'coarse', structure: { short_label: 'Subcortical' } })
    expect(doubtItems({ hypotheses: [main, a, generic] }, [a, generic], 'es')).toEqual([{ h: a, title: hypothesisTitle(a, 'es') }])
  })
})
describe('certainty ladder', () => {
  const steps = (...ps: number[]) => ladderSteps({ hypotheses: [], summary: { ladder: ps.map((probability, i) => ({ scope: `s${i}`, label: `l${i}`, probability })) } }).map((s) => s.probability)
  it('hides a generic step that adds nothing, keeps one that is much surer', () => {
    expect(steps(0.99, 0.98)).toEqual([0.98])
    expect(steps(0.99, 0.65)).toEqual([0.99, 0.65])
  })
})
describe('a tie with a cortical lesion', () => {
  const out = localize(exam as any, { registry: reg as any }) as any
  it('finds both hypotheses by the headline and shows the gyri', () => {
    const alts = out.headline.alternatives
    expect(alts).toHaveLength(2)
    expect(out.hypotheses.filter((h: any) => isTied(h, alts))).toHaveLength(2)
    expect(buildGraph(out, exam, 'es').nodes.some((n) => n.col === 'gyri')).toBe(true)
    expect(() => affectedOf(out, out.hypotheses[0], exam, null, 'es')).not.toThrow()
  })
})
