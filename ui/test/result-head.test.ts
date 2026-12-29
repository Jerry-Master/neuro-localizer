import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { runEngineSync } from '../src/engine/run'
import { evidencePhrases } from '../src/result/evidence'
import { affectedOf } from '../src/result/affected'
import reg from '../../docs/atlas-registry-draft.json'

// Headline of the result (UI-F-22) and «Afectado / Respetado» (UI-F-17), on the engine's own golden cases.
const dir = new URL('../../algo/fixtures/', import.meta.url)
const names = readdirSync(dir).filter((f) => f.endsWith('.input.json')).map((f) => f.replace('.input.json', ''))
const run = (n: string) => { const exam = JSON.parse(readFileSync(new URL(`${n}.input.json`, dir), 'utf8')), out: any = runEngineSync(exam); return { exam, out, h: out.hypotheses[0] } }
const phrases = (n: string, l: 'es' | 'en' = 'es') => { const { exam, h } = run(n); return evidencePhrases(h, exam, l).map((x) => x.text) }
const TECH = /undefined|NaN|\[object|[a-z]_[a-z]|\/(motor|sensory|reflexes|cranial)/

describe('evidence phrases', () => {
  it('reads like the design: the limb with its worst grade, Babinski, aphasia', () => {
    expect(phrases('left_mca').slice(0, 5)).toEqual(['Fuerza 1/5 en el brazo derecho', 'Fuerza 4/5 en la pierna derecha', 'Babinski derecho', 'Afasia de Broca', 'Parálisis facial derecha con la frente respetada'])
    expect(phrases('lacunar_pure_motor_right')[0]).toBe('Fuerza 3/5 en el brazo y la pierna derechos')
    expect(phrases('left_mca', 'en').slice(0, 3)).toEqual(['Strength 1/5 in the right arm', 'Strength 4/5 in the right leg', 'Right Babinski'])
  })
  it('a nerve or root lesion names its muscles, never the whole limb', () => {
    for (const n of ['ulnar_elbow_left', 'radial_spiral_groove_right', 'common_peroneal_left', 'c6_radiculopathy_right']) expect(phrases(n).join()).not.toMatch(/Fuerza \d\S* en /)
    expect(phrases('common_peroneal_left')[0]).toBe('Dorsiflexión de tobillo 2/5 (izquierda)')
  })
  it('every explained finding belongs to exactly one phrase, with no technical text, in both languages', () => {
    for (const n of names) for (const l of ['es', 'en'] as const) {
      const { exam, h } = run(n); if (!h) continue
      const ev = evidencePhrases(h, exam, l), ptrs = ev.flatMap((x) => x.ptrs)
      expect(new Set(ptrs).size, n).toBe(ptrs.length)
      for (const p of ptrs) expect(h.explains, n).toContain(p)
      for (const x of ev) expect(x.text, n).not.toMatch(TECH)
    }
  })
})

describe('affected and spared', () => {
  const lists = (n: string, l: 'es' | 'en' = 'es') => { const { out, h, exam } = run(n); return affectedOf(out, h, exam, reg as any, l) }
  it('anterior cord: the tracts with their level, and the spared posterior column', () => {
    expect(lists('anterior_cord_t10')).toEqual({ probable: false,
      affected: ['Vía corticoespinal lateral T8, ambos lados — fuerza', 'Vía espinotalámica T8, ambos lados — dolor y temperatura', 'Asta anterior T8, ambos lados — segunda motoneurona'],
      spared: ['Fascículo grácil T8, ambos lados — vibración y posición de la pierna'] })
  })
  it('regions the engine only proposes are «probable»; spans give a range', () => {
    expect(lists('asa_infarct_day0_flaccid').probable).toBe(true)
    expect(lists('subacute_combined_degeneration').affected[0]).toMatch(/C1–S5, ambos lados/)
  })
  it('never lists a structure as affected and spared at once, nor technical ids', () => {
    for (const n of names) for (const l of ['es', 'en'] as const) { const a = lists(n, l); for (const x of [...a.affected, ...a.spared]) expect(x, n).not.toMatch(TECH); expect(a.affected.filter((x) => a.spared.includes(x))).toEqual([]) }
  })
  it('«spared» needs its function examined and normal', () => {
    const { out, h, exam } = run('lacunar_pure_motor_right'), of = (x: any) => affectedOf(out, h, x, reg as any, 'es').spared
    expect(of(exam)).toHaveLength(1)
    expect(of({ ...exam, sensory: undefined })).toEqual([])
    expect(of({ ...exam, sensory: { overall: { ...exam.sensory.overall, pain_temp: 'abnormal' } } })).toEqual([])
    expect(lists('cauda_equina').spared).toEqual([])
  })
  it('in English no structure disappears', () => {
    for (const n of names) { const es = lists(n), en = lists(n, 'en'); expect(en.affected.length, n).toBe(es.affected.length); expect(en.spared.length, n).toBe(es.spared.length); for (const x of en.affected) expect(x, n).not.toMatch(/ lado | ambos lados/) }
  })
  it('lists exactly what the viewer paints, and nothing when the engine abstains', () => {
    const { out, h, exam } = run('left_mca')
    expect(affectedOf({ ...out, highlight: { ...out.highlight, regions: [] } }, h, exam, reg as any, 'es').affected).toEqual([])
    const zone = { ...h, level: 'pns_unspecified', side: 'L' }
    expect(affectedOf({ ...out, hypotheses: [zone], highlight: { regions: [] } }, zone, exam, reg as any, 'es')).toMatchObject({ probable: true })
    expect(affectedOf({ ...out, hypotheses: [zone], highlight: { regions: [] } }, zone, exam, reg as any, 'es').affected.length).toBeGreaterThan(0)
  })
  it('a tie lists the structures of every alternative as probable', () => {
    const { out, h, exam } = run('left_mca')
    const b = { ...h, id: 'B', structure: { short_label: 'B' } }, a = { ...h, structure: { ...h.structure, short_label: 'A' } }
    const tie = { ...out, summary: { ...out.summary, most_likely: undefined }, headline: { ...out.headline, alternatives: ['A', 'B'] }, hypotheses: [a, b], highlight: { regions: [{ atlas_id: 'ctx.l.precentral', role: 'lesion', hypothesis: h.id }, { atlas_id: 'ctx.l.cuneus', role: 'lesion', hypothesis: 'B' }] } }
    expect(affectedOf(tie, a, exam, reg as any, 'es')).toMatchObject({ probable: true, spared: [], affected: [expect.stringContaining('Corteza motora'), expect.stringContaining('Cúneo')] })
  })
})

describe('evidence says only what was recorded', () => {
  const say = (explains: string[], exam: any, l: 'es' | 'en' = 'es') => evidencePhrases({ explains }, exam, l).map((x) => x.text)
  it('a normal forehead with a normal face is not a facial palsy', () => {
    const xs = say(['/cranial_nerves/VII/forehead/R'], { cranial_nerves: { VII: { forehead: { R: 'normal' }, lower_face: { R: 'normal' } } } })
    expect(xs.join()).not.toMatch(/Parálisis/); expect(xs).toHaveLength(1)
  })
  it('crossed or uneven reflexes are told side by side', () => {
    const p = (r: string, s: string) => `/reflexes/deep_tendon/${r}/${s}`
    const xs = say([p('biceps', 'R'), p('triceps', 'R'), p('patellar', 'L'), p('achilles', 'L')], { reflexes: { deep_tendon: { biceps: { R: '3+' }, triceps: { R: '3+' }, patellar: { L: '3+' }, achilles: { L: '3+' } } } })
    expect(xs).toEqual(['Reflejos vivos en el brazo derecho', 'Reflejos vivos en la pierna izquierda'])
  })
  it('sensation keeps its modality, and vibration is not lost behind a pain level', () => {
    const xs = say(['/sensory/level/pain_temp/R', '/sensory/overall/pain_temp', '/sensory/overall/vibration', '/sensory/regions/light_touch/C6/R'],
      { sensory: { level: { pain_temp: { R: 'T8' } }, overall: { pain_temp: 'abnormal', vibration: 'abnormal' }, regions: { light_touch: { C6: { R: 'hypo' } } } } })
    expect(xs).toEqual(['Nivel sensitivo T8 (termoalgésica)', 'Sensibilidad táctil alterada C6 (lado derecho)', 'Sensibilidad vibratoria alterada'])
  })
  it('a gaze palsy says «hacia la derecha», not the form abbreviation «hacia d» (M-R4-05)', () => {
    const exam = { cranial_nerves: { eom: { horizontal_gaze_palsy: 'R' } } }
    expect(say(['/cranial_nerves/eom/horizontal_gaze_palsy'], exam).join()).toMatch(/hacia la derecha/)
    expect(say(['/cranial_nerves/eom/horizontal_gaze_palsy'], exam).join()).not.toMatch(/hacia d\b/i)
    expect(say(['/cranial_nerves/eom/horizontal_gaze_palsy'], exam, 'en').join()).toMatch(/to the right/)
  })
})

it('keeps separate spinal levels separate in ALS', () => {
  const { out, h, exam } = run('als')
  expect(affectedOf(out, h, exam, reg as any, 'es').affected).toContain('Asta anterior C6, L4, ambos lados — segunda motoneurona')
})

it('names both sides of facial weakness', () => {
  const exam = { cranial_nerves: { VII: { lower_face: { R: 'weak', L: 'weak' } } } }
  const h = { explains: ['R', 'L'].map(s => '/cranial_nerves/VII/lower_face/' + s) }
  expect(evidencePhrases(h, exam, 'es').map(x => x.text)).toEqual(['Parálisis facial derecha', 'Parálisis facial izquierda'])
})
