// Rules for mental status and language: orientation, GCS, NIHSS, dysarthria and aphasia.
import { t } from '../../catalog/values'
import { negatedBefore } from '../negation'
import { NEG, meanings, type Rule } from './shared'

export const orientation: Rule = (s, _si, o) => {
  const m = s.low.match(/\b(?:o\s*(?:&|y|\/)?\s*a|a\s*(?:&|\/)?\s*o|aao)\s*x\s*([1-4])\b|\boriented\s*x\s*([1-4])\b|\borientad[oa]s?\s+en\s+(3|4|tres|cuatro|las tres)\s+esferas\b|\borientad[oa] en tiempo,? espacio y persona\b/)
  const coc = /\b(coc|consciente y orientad[oa]|alerta y orientad[oa]|a&o)\b/.test(s.low)
  if (!m && !coc) return false
  const nRaw = m ? (m[1] ?? m[2] ?? m[3]) : '3'
  const n = nRaw === '4' || nRaw === 'cuatro' ? 4 : nRaw === '1' ? 1 : nRaw === '2' ? 2 : 3
  if (n < 3) { o.ask(s.raw, t('Orientación parcial: indica qué esferas en el formulario', 'Partial orientation: record which spheres in the form'), []); return true }
  o.add('/mental_status/consciousness', 'alert', s.raw)
  for (const k of ['person', 'place', 'time']) o.add(`/mental_status/orientation/${k}`, 'oriented', s.raw)
  if (n === 4) o.add('/mental_status/orientation/situation', 'oriented', s.raw)
  o.add('/mental_status/orientation/count', n, s.raw)
  return true
}

export const gcs: Rule = (s, _si, o) => {
  const m = s.low.match(/\b(gcs|glasgow)\s*(?:de\s*|=\s*|:\s*)?(\d{1,2})(?:\s*\/\s*15)?\b/)
  const comp = s.low.match(/\be\s*([1-4])\s*v\s*([1-5])\s*m\s*([1-6])\b/)
  if (m) {
    const n = Number(m[2]); if (n >= 3 && n <= 15) o.add('/mental_status/gcs', n, s.raw)
    else o.ask(s.raw, t('Glasgow fuera de rango: revísalo', 'Glasgow out of range: please check'), [])
    return true
  }
  if (comp) { o.add('/mental_status/gcs', Number(comp[1]) + Number(comp[2]) + Number(comp[3]), s.raw); return true }
  const ecg = s.low.match(/\becg\s*(?:de\s*|:\s*)?(\d{1,2})(\s*\/\s*15)?\b/)
  if (ecg && !/\b(ritmo|sinusal|lpm|st|derivaciones)\b/.test(s.low)) {
    const n = Number(ecg[1])
    if (n >= 3 && n <= 15) {
      o.ask(s.raw, t('«ECG»: ¿escala de Glasgow o electrocardiograma?', '“ECG”: Glasgow scale or electrocardiogram?'),
        [{ label: t(`Glasgow ${n}`, `Glasgow ${n}`), patch: [{ ptr: '/mental_status/gcs', v: n }] }], meanings('GCS'))
      return true
    }
  }
  return false
}

export const nihss: Rule = (s, _si, o) => {
  const m = s.low.match(/\bnihss\s*(?:de\s*|=\s*|:\s*)?(\d{1,2})\b/)
  if (!m) return false
  const n = Number(m[1]); if (n <= 42) o.add('/meta/nihss', n, s.raw)
  return true
}

export const speech: Rule = (s, _si, o) => {
  const low = s.low
  let hit = false
  if (/\bdisartri\w*|\bdysarthri\w*/.test(low)) { o.add('/speech/dysarthria', NEG.test(low) ? 'absent' : 'present', s.raw); hit = true }
  const aph: [RegExp, string][] = [
    [/afasia (motora )?de broca|broca'?s aphasia|afasia motora\b(?! transcortical)/, 'broca'], [/afasia (sensitiva )?de wernicke|wernicke'?s aphasia|afasia sensitiva\b(?! transcortical)/, 'wernicke'],
    [/afasia global|global aphasia/, 'global'], [/afasia de conduccion|conduction aphasia/, 'conduction'], [/afasia anomica|anomic aphasia/, 'anomic'],
    [/afasia (motora )?transcortical motora|transcortical motor/, 'transcortical_motor'], [/afasia (sensitiva )?transcortical sensitiva|transcortical sensory/, 'transcortical_sensory'],
    [/transcortical mixta|mixed transcortical/, 'mixed_transcortical'],
  ]
  const a = aph.find(([re]) => re.test(low))
  if (a && negatedBefore(low, a[0])) { o.ask(s.raw, t('Afasia negada: confirma el lenguaje', 'Aphasia denied: confirm language'), [{ patch: [{ ptr: '/mental_status/language/aphasia_type', v: 'none' }] }]); hit = true }
  else if (a) { o.add('/mental_status/language/aphasia_type', a[1], s.raw); hit = true }
  else if (negatedBefore(low, /\b(afasi|aphasi)/) || /\b(sin afasia|no afasia|no aphasia|lenguaje (normal|conservado|sin alteraciones))\b/.test(low)) { o.add('/mental_status/language/aphasia_type', 'none', s.raw); hit = true }
  else if (/\bafasi\w*|\baphasi\w*/.test(low)) { o.ask(s.raw, t('Afasia: indica el tipo y las funciones en el formulario', 'Aphasia: record the type and functions in the form'), []); hit = true }
  return hit
}
