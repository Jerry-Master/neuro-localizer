import { describe, expect, it } from 'vitest'
import { parseText } from '../src/parse/parser'

const f = (text: string) => parseText(text)
const has = (out: ReturnType<typeof parseText>, ptr: string, v: unknown) => out.findings.some((x) => x.ptr === ptr && JSON.stringify(x.v) === JSON.stringify(v))

describe('deterministic parser', () => {
  it('spec example (03 §3)', () => {
    const o = f('fuerza 4 sobre 5 en bíceps derecho, ROT exaltados a la izquierda, Babinski izquierdo extensor')
    expect(has(o, '/motor/groups/elbow_flexion/R', '4')).toBe(true)
    expect(has(o, '/reflexes/plantar/L/response', 'extensor')).toBe(true)
    // "exaltados" is never resolved: 3+ or 4+ must be chosen, and the reflexes are not preselected
    const q = o.pending.find((p) => p.question.es.includes('3+ o 4+'))!
    expect(q).toBeTruthy()
    expect(q.options.length).toBe(2)
    expect(o.findings.some((x) => x.ptr.startsWith('/reflexes/deep_tendon'))).toBe(false)
  })
  it('MRC subgrades are kept as strings, never rounded', () => {
    expect(has(f('Fuerza 4+/5 en cuádriceps izquierdo'), '/motor/groups/knee_extension/L', '4+')).toBe(true)
    expect(has(f('tibial anterior derecho 5-/5'), '/motor/groups/ankle_dorsiflexion/R', '5-')).toBe(true)
    expect(f('deltoides derecho 5+/5').pending[0].question.es).toMatch(/no válido/)
  })
  it('limb scope never spreads silently', () => {
    const o = f('Fuerza 4/5 en MSD')
    expect(o.findings.length).toBe(0)
    expect(o.pending[0].options[0].patch.every((p) => p.ptr.endsWith('/R') && p.v === '4')).toBe(true)
  })
  it('reflex scales (MedBot §C.2)', () => {
    expect(has(f('ROT bicipital ++ bilateral'), '/reflexes/deep_tendon/biceps/L', '2+')).toBe(true)
    expect(has(f('reflejo rotuliano derecho 3/4'), '/reflexes/deep_tendon/patellar/R', '3+')).toBe(true)
    expect(has(f('aquíleos abolidos bilaterales'), '/reflexes/deep_tendon/achilles/R', '0')).toBe(true)
    expect(f('ROT + simétricos').pending[0].question.es).toMatch(/«\+»/)
    expect(f('ROT ++/+++').pending[0].question.es).toMatch(/rango/)
    const four = f('reflejo aquíleo izquierdo ++++')
    expect(has(four, '/reflexes/deep_tendon/achilles/L', '4+')).toBe(true)
    expect(four.findings.some((x) => x.ptr.includes('clonus'))).toBe(false)
    expect(four.pending.some((p) => p.question.es.includes('clonus'))).toBe(true)
  })
  it('plantar: Babinski negative is not extensor and asks flexor vs mute; no side → ask', () => {
    const o = f('Babinski negativo bilateral')
    expect(o.findings.length).toBe(0)
    expect(o.pending[0].options[0].patch).toContainEqual({ ptr: '/reflexes/plantar/R/inferred', v: true })
    expect(f('Babinski +').pending[0].question.es).toMatch(/qué lado/)
    expect(has(f('RCP flexor bilateral'), '/reflexes/plantar/L/response', 'flexor')).toBe(true)
    expect(f('RCP indiferente derecho').pending[0].options.map((x) => x.patch[0].v)).toEqual(['mute', 'equivocal'])
    expect(f('Se inició RCP avanzada').pending.length).toBe(0)
  })
  it('orientation, pupils, eom, Romberg, meningeal', () => {
    const o = f('Consciente, O&A x3. PICNR. MOE conservados. Romberg negativo. Rigidez de nuca ausente, Kernig y Brudzinski negativos')
    expect(has(o, '/mental_status/orientation/count', 3)).toBe(true)
    expect(has(o, '/cranial_nerves/pupils/light_reaction/L', 'brisk')).toBe(true)
    expect(has(o, '/cranial_nerves/eom/cn6_palsy/R', 'none')).toBe(true)
    expect(has(o, '/gait/romberg/result', 'negative')).toBe(true)
    expect(has(o, '/meningeal/nuchal_rigidity', 'absent')).toBe(true)
    expect(has(o, '/meningeal/brudzinski', 'absent')).toBe(true)
  })
  it('level-A abbreviations stay "a revisar" without options', () => {
    for (const txt of ['RC presente', 'NAD', 'sin focalidad neurológica', 'NOE']) {
      const o = f(txt)
      expect(o.findings.length).toBe(0)
      expect(o.pending.length).toBe(1)
      expect(o.pending[0].options.length).toBe(0)
    }
    const hh = f('HHD')
    expect(hh.findings.length).toBe(0)
    expect(hh.pending[0].question.es).toMatch(/HH/)
  })
  it('homonymous hemianopia uses hemifield, not eye', () => {
    const o = f('Hemianopsia homónima derecha')
    expect(has(o, '/cranial_nerves/II/visual_fields/hemifield', 'R')).toBe(true)
  })
  it('clonus with beats', () => {
    const o = f('clonus aquíleo izquierdo agotable de 3 sacudidas')
    expect(has(o, '/reflexes/clonus/ankle/L/state', 'unsustained')).toBe(true)
    expect(has(o, '/reflexes/clonus/ankle/L/beats', 3)).toBe(true)
  })
  it('English notes', () => {
    const o = f('A&O x4. PERRLA. EOMI. Strength 4/5 right hip flexion. DTRs 2+ symmetric. Plantar response flexor bilaterally')
    expect(has(o, '/mental_status/orientation/situation', 'oriented')).toBe(true)
    expect(has(o, '/motor/groups/hip_flexion/R', '4')).toBe(true)
    expect(has(o, '/reflexes/plantar/R/response', 'flexor')).toBe(true)
  })
  it('enumerations across commas inherit grade and side', () => {
    const o = f('Fuerza 4/5 en bíceps, tríceps y deltoides derechos')
    for (const m of ['elbow_flexion', 'elbow_extension', 'shoulder_abduction']) expect(has(o, `/motor/groups/${m}/R`, '4')).toBe(true)
  })
  it('is deterministic', () => {
    const txt = 'fuerza 4/5 MSI, ROT vivos, Babinski izquierdo, dismetría dedo-nariz izquierda'
    expect(JSON.stringify(f(txt))).toBe(JSON.stringify(f(txt)))
  })
})

describe('facial palsy without central/peripheral (MedBot)', () => {
  it('«paresia facial derecha» and «caída de comisura» ask, offering both patterns and never writing alone', () => {
    for (const txt of ['paresia facial derecha', 'caída de comisura derecha']) {
      const o = f(txt)
      expect(o.findings.some((x) => x.ptr.includes('/VII/'))).toBe(false)
      const q = o.pending.find((p) => p.question.es.includes('facial'))!
      expect(q).toBeTruthy()
      expect(q.options.length).toBe(2)
    }
  })
  it('a denied facial palsy never writes weak', () => {
    const o = f('sin paresia facial')
    expect(o.findings.some((x) => x.ptr.includes('/VII/') && x.v === 'weak')).toBe(false)
  })
})

describe('UI-B-12: «desde el ombligo» asks the side of the T10 level', () => {
  it('without a side: one question, D · I · Ambos lados', () => {
    const r = parseText('no siente desde el ombligo hacia abajo')
    expect(r.findings.filter((f) => f.ptr.startsWith('/sensory/level/'))).toEqual([])
    const q = r.pending.find((p) => /T10/.test(p.question.es))!
    expect(q.options.map((o) => o.patch.map((x) => x.ptr))).toEqual([
      ['/sensory/level/pain_temp/R'], ['/sensory/level/pain_temp/L'], ['/sensory/level/pain_temp/R', '/sensory/level/pain_temp/L']])
  })
  it('with a side: only that side', () => {
    const r = parseText('no siente desde el ombligo hacia abajo en el lado derecho')
    expect(r.findings.filter((f) => f.ptr.startsWith('/sensory/level/')).map((f) => [f.ptr, f.v])).toEqual([['/sensory/level/pain_temp/R', 'T10']])
  })
})
