// Third QA round: what is said is never lost, and what is shown reads as the sign it is.
import { describe, expect, it } from 'vitest'
import { parseText } from '../src/parse/parser'
import { findingText } from '../src/model/format'
import { nearMisses } from '../src/components/DecisionGraph'
import { runEngineSync } from '../src/engine/run'
import { shownPayload } from '../src/result/affected'

const read = (s: string) => { const o = parseText(s); return [...o.findings.map((f) => `${f.ptr}=${f.v}`), ...o.pending.flatMap((q) => (q.options[0]?.patch ?? []).map((p) => `${p.ptr}=${p.v}`))] }
describe('dictation keeps both halves of a clause', () => {
  it.each([
    ['afasia de Broca y desviación de la mirada a la izquierda', ['/mental_status/language/aphasia_type=broca', '/cranial_nerves/eom/gaze_deviation=L']],
    ['hipoestesia en silla de montar y retención de orina', ['/sensory/patterns/saddle/value=hypo', '/sphincters/bladder=retention']],
  ])('%s', (s, want) => { for (const w of want) expect(read(s)).toContain(w) })
  it('a muscle with its own word does not take the grade of another', () => {
    const got = read('Pie caído derecho 2/5 con inversión normal, eversión débil y aquíleo conservado')
    expect(got).not.toContain('/motor/groups/ankle_inversion/R=2'); expect(got).not.toContain('/motor/groups/ankle_eversion/R=2'); expect(got).toContain('/motor/groups/ankle_inversion/R=5')
  })
  it('a denied clause adds nothing', () => { expect(read('sin afasia y sin retención de orina').filter((x) => /broca|retention/.test(x))).toEqual([]) })
})
describe('texts and highlights', () => {
  it('atrophy and fasciculations name the sign', () => { expect(findingText('/motor/fasciculations/knee_extension/R', 'present', 'es')).toMatch(/^Fasciculaciones · Extensión de rodilla/) })
  it('cauda equina: nothing is painted as uninvolved without proof', () => {
    const exam = { schema_version: '0.3.0', motor: { groups: { ankle_plantarflexion: { L: '4', R: '4' } } }, reflexes: { deep_tendon: { achilles: { L: '0', R: '0' } } }, sphincters: { bladder: 'retention' }, sensory: { patterns: { saddle: { side: 'bilateral', modalities: ['pain_temp'], value: 'hypo' } } } }
    const out = runEngineSync(exam) as any
    expect(out.hypotheses[0].rule_ids[0]).toBe('LOC-CE-001')
    const p = shownPayload(out, exam)!
    expect(p.regions.some((r: any) => r.role === 'spared')).toBe(false); expect(p.regions.some((r: any) => /cauda/.test(r.atlas_id))).toBe(true)
    expect(nearMisses(exam, out, 'es').some((m) => /ciliar|tónica/i.test(m.title))).toBe(false)
  })
})
