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
  const lists = (n: string, l: 'es' | 'en' = 'es') => { const { out, h } = run(n); return affectedOf(out, h, reg as any, l) }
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
})
