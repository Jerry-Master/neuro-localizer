// Realistic dictation: fast unpunctuated speech, speech-engine misspellings and, above all, denials.
import { describe, expect, it } from 'vitest'
import { lookupLeaf } from '../src/catalog/catalog'
import { valueState } from '../src/model/format'
import { correctWord } from '../src/parse/correct'
import { parseText } from '../src/parse/parser'

type Exp = [string, unknown]
const found = (text: string) => parseText(text).findings.map((f) => `${f.ptr}=${JSON.stringify(f.v)}`)
const expectAll = (text: string, exp: Exp[]) => { const got = found(text); for (const [p, v] of exp) expect(got, text).toContain(`${p}=${JSON.stringify(v)}`) }

describe('fast speech without punctuation', () => {
  it('splits a run-on dictation into its findings', () => {
    expectAll('fuerza cuatro sobre cinco en biceps derecho babinski izquierdo romberg negativo', [
      ['/motor/groups/elbow_flexion/R', '4'], ['/reflexes/plantar/L/response', 'extensor'], ['/gait/romberg/result', 'negative']])
    expectAll('paciente alerta orientado pupilas picnr sin nistagmo no hay disartria marcha normal romber negativo', [
      ['/mental_status/consciousness', 'alert'], ['/cranial_nerves/pupils/light_reaction/L', 'brisk'], ['/cranial_nerves/eom/nystagmus/present', 'absent'],
      ['/speech/dysarthria', 'absent'], ['/gait/pattern', 'normal'], ['/gait/romberg/result', 'negative']])
    expectAll('fuerza tres de cinco en dorsiflexion del pie izquierdo reflejo cutaneo plantar extensor izquierdo', [
      ['/motor/groups/ankle_dorsiflexion/L', '3'], ['/reflexes/plantar/L/response', 'extensor']])
  })
})

describe('speech-engine misspellings', () => {
  it.each([
    ['bavinski positivo derecho', '/reflexes/plantar/R/response', 'extensor'], ['babin ski izquierdo', '/reflexes/plantar/L/response', 'extensor'],
    ['vavinsky izquierdo', '/reflexes/plantar/L/response', 'extensor'], ['jofman positivo a la derecha', '/reflexes/pyramidal_signs/hoffmann/R', 'present'],
    ['romver negativo', '/gait/romberg/result', 'negative'], ['no presenta kernic', '/meningeal/kernig', 'absent'], ['brudsinski negativo', '/meningeal/brudzinski', 'absent'],
    ['no hay nistagno', '/cranial_nerves/eom/nystagmus/present', 'absent'], ['fasciculasiones linguales', '/cranial_nerves/XII/fasciculations', 'present'],
  ])('%s', (text, ptr, v) => expectAll(text, [[ptr, v]]))
  it('never rewrites across clinically opposite words', () => {
    for (const w of ['afasia', 'ataxia', 'apraxia', 'disfagia', 'disfonia', 'abducción', 'aducción', 'hipoestesia', 'hiperestesia', 'miosis', 'marcha', 'mancha']) expect(correctWord(w), w).toBeNull()
  })
  it('reports what it rewrote', () => { expect(parseText('bavinski derecho').corrections).toEqual([{ from: 'bavinski', to: 'babinski' }]) })
})

describe('anatomy said in words', () => {
  it.each([
    ['desviación de la lengua a la izquierda', '/cranial_nerves/XII/deviation', 'L'], ['tono espástico en la pierna derecha', '/motor/tone/lower_limb/R', 'spastic'],
    ['Mingazzini positivo izquierdo', '/motor/maintenance/leg/L', 'downward_drift'], ['reflejo corneal abolido izquierdo', '/cranial_nerves/V/corneal_reflex/L', 'absent'],
    ['clonus aquileo derecho inagotable', '/reflexes/clonus/ankle/R/state', 'sustained'], ['glasgow quince', '/mental_status/gcs', 15], ['paciente zurdo', '/meta/handedness', 'left'],
  ])('%s', (text, ptr, v) => expectAll(text, [[ptr, v]]))
})

describe('denials never become findings', () => {
  const TERMS = ['babinski','signo de babinski','hoffmann','chaddock','oppenheim','clonus aquileo','clonus rotuliano','rigidez de nuca','kernig','brudzinski','disartria','afasia','disfagia','disfonia','nistagmo','diplopia','ptosis','midriasis','miosis','hemianopsia homonima','paralisis facial central','paresia','hemiparesia','hemiplejia','hipoestesia en C6','hemihipoestesia','parestesias en C6','anestesia en L5','dismetria','disdiadococinesia','ataxia troncal','ataxia','romberg','lateropulsion','marcha parkinsoniana','marcha hemiparetica','atrofia','atrofia de biceps','fasciculaciones','fasciculaciones linguales','anosognosia','apraxia','heminegligencia','escapula alada','defecto pupilar aferente','oftalmoplejia internuclear','desviacion oblicua','extincion visual','hiperacusia','espasticidad','rueda dentada','desviacion de la lengua','desviacion de la uvula','reflejo de prension','reflejo palmomentoniano','ptosis fatigable','gerstmann','claudicacion en mingazzini','mingazzini','barre','ataxia sensitiva','dismetria dedo nariz','temblor intencional','respuesta plantar extensora','reflejo plantar extensor','incontinencia','retencion urinaria','papiledema','hiperreflexia','arreflexia','reflejos exaltados']
  const FORMS = ['no hay X derecho','sin X derecho','no se observa X derecho','no presenta X','sin signos de X','ausencia de X izquierda','no hay X']
  it(`${TERMS.length * FORMS.length} denied sentences write no abnormal value`, () => {
    const bad: string[] = []
    for (const term of TERMS) for (const form of FORMS) {
      const text = form.replace('X', term)
      for (const f of parseText(text).findings) {
        const fl = lookupLeaf(f.ptr)?.ref.field
        const state = fl ? valueState(fl, f.v) : undefined
        if (state === 'mild' || state === 'severe') bad.push(`${text} => ${f.ptr}=${f.v}`)
      }
    }
    expect(bad).toEqual([])
  })
  it('«sin Babinski» asks flexor or mute instead of recording an extensor response (regression)', () => {
    for (const text of ['no hay babinski izquierdo', 'sin signo de Babinski bilateral']) {
      const o = parseText(text)
      expect(o.findings).toEqual([])
      expect(o.pending[0].options.length).toBeGreaterThan(0)
    }
  })
})

describe('nothing said vanishes silently', () => {
  it('an unread second statement without punctuation is listed and sent to the model', () => {
    const out = parseText('romberg negativo al rascar la planta del pie izquierdo el dedo gordo sube')
    expect(out.findings.map((f) => f.ptr)).toEqual(['/gait/romberg/result'])
    expect(out.unresolved!.join(' ')).toContain('el dedo gordo sube')
  })
  it('fully read sentences leave no tail', () => {
    for (const s of ['fuerza cuatro sobre cinco en la flexión del codo derecho', 'reflejo cutáneo plantar extensor en el lado izquierdo', 'no se observa ningún signo de Babinski en el pie derecho'])
      expect(parseText(s).unparsed, s).toEqual([])
  })
})
