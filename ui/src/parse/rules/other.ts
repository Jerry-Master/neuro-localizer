// Meningeal signs, and the last-resort rule for ambiguous abbreviations (asked, never mapped).
import type { Txt } from '../../catalog/types'
import { t } from '../../catalog/values'
import { findingText } from '../../model/format'
import type { PendingOption } from '../../model/types'
import { NEG, SIDE_OPTS, meanings, type Rule } from './shared'

export const meningeal: Rule = (s, _si, o) => {
  const low = s.low
  let hit = false
  if (/\b(signos meningeos|meningismo|sd\.? meningeo|sindrome meningeo|meningeal signs)\b/.test(low)) {
    if (NEG.test(low)) o.ask(s.raw, t('«Sin signos meníngeos»: ¿registrar cada signo como ausente?', '“No meningeal signs”: record each sign as absent?'),
      [{ label: t('Rigidez de nuca, Kernig y Brudzinski ausentes', 'Neck stiffness, Kernig and Brudzinski absent'), patch: ['nuchal_rigidity', 'kernig', 'brudzinski'].map((k) => ({ ptr: `/meningeal/${k}`, v: 'absent' })) }])
    else o.ask(s.raw, t('Síndrome meníngeo: indica cada signo en el formulario', 'Meningeal syndrome: record each sign in the form'), [], meanings('Sd. meníngeo'))
    return true
  }
  if (/\brigidez (de )?nuca\b|\brigidez nucal\b|\bnuchal rigidity\b|\bneck stiffness\b/.test(low)) { o.add('/meningeal/nuchal_rigidity', NEG.test(low) ? 'absent' : 'present', s.raw); hit = true }
  if (/\brn\b/.test(low)) {
    const cue = /\b(kernig|brudzinski|meninge\w*|cefalea|fiebre)\b/.test(low) || /\brn\s*(\+|-|\([+-]\))/.test(low)
    const opts: PendingOption[] = [{ label: t('Rigidez de nuca: presente', 'Neck stiffness: present'), patch: [{ ptr: '/meningeal/nuchal_rigidity', v: 'present' }] }, { label: t('Rigidez de nuca: ausente', 'Neck stiffness: absent'), patch: [{ ptr: '/meningeal/nuchal_rigidity', v: 'absent' }] }]
    const neg = /\brn\s*(-|\(-\))/.test(low)
    o.ask(s.raw, t('«RN»: ¿rigidez de nuca?', '“RN”: neck stiffness?'), cue ? (neg ? [opts[1], opts[0]] : opts) : opts, meanings('RN'))
    hit = true
  }
  const signs: [RegExp, string][] = [[/\bkernig\b/, 'kernig'], [/\bbrudzinsk[iy]\b/, 'brudzinski']]
  for (const [re, k] of signs) if (re.test(low)) { o.add(`/meningeal/${k}`, NEG.test(low) ? 'absent' : 'present', s.raw); hit = true }
  return hit
}

/** Abbreviations that are interpretations or ambiguous (level A): literal "a revisar", never mapped. */
const AMBIGUOUS: [RegExp, string, Txt][] = [
  [/\brc\b/, 'RC', t('«RC»: ¿reflejo corneal o consensual? Regístralo en Pares craneales', '“RC”: corneal or consensual reflex? Record it under Cranial nerves')],
  [/\bnad\b/, 'NAD', t('«NAD»: no equivale a exploración normal', '“NAD”: does not mean a normal neurological exam')],
  [/\bsfn\b|\bsin focalidad\b|\bno focalidad\b|\bsin deficit focal\b|\bnon[- ]focal\b|\bno focal deficits\b/, 'SFN', t('«Sin focalidad»: no marca ningún ítem como normal', '“Non-focal”: does not mark any item as normal')],
  [/\b(sd\.? piramidal|sindrome piramidal|piramidalismo|signos piramidales|signos de liberacion piramidal|pyramidal signs)\b/, 'Sd. piramidal', t('Síndrome piramidal: es una interpretación; registra plantar, ROT, tono y fuerza', 'Pyramidal syndrome: an interpretation; record plantar, reflexes, tone and strength')],
  [/\b(mns|mni|umn|lmn|primera motoneurona|segunda motoneurona|motoneurona (superior|inferior))\b/, 'MNS / MNI', t('Motoneurona superior/inferior: es una interpretación, no un hallazgo', 'Upper/lower motor neuron: an interpretation, not a finding')],
  [/\b(sd\.? cerebeloso|sindrome cerebeloso|sd\.? extrapiramidal|sindrome extrapiramidal|sindrome parkinsoniano)\b/, 'Sd. cerebeloso', t('Síndrome: es una interpretación; registra coordinación, marcha y nistagmo', 'Syndrome: an interpretation; record coordination, gait and nystagmus')],
  [/\bnoe\b|\bdpar\b|\bdapr\b|\boin\b/, '', t('Abreviatura no reconocida: revísala', 'Unrecognized abbreviation: please review')],
  [/\bfo\b|\bfondo de ojo\b|\bfunduscopi\w*|\bfundoscopi\w*/, 'FO', t('Fondo de ojo: indica el resultado por ojo en el formulario', 'Fundus: record the result for each eye in the form')],
  [/\bav\b|\bavcc\b|\bavsc\b|\bagudeza visual\b|\bvisual acuity\b/, 'AV', t('Agudeza visual: indica el resultado por ojo en el formulario', 'Visual acuity: record the result for each eye in the form')],
  [/\bcvc\b/, 'CVC', t('«CVC»: ¿campos visuales por confrontación?', '“CVC”: visual fields by confrontation?')],
  [/\bnormal\b.*\b(exploracion|neurologic\w*)\b|\bexploracion neurologica normal\b|\bneuro exam normal\b/, 'NL', t('«Exploración normal» global: usa «Todo normal en este apartado» en cada sección si procede', 'Global “normal exam”: use “All normal in this section” in each section if appropriate')],
]
export const ambiguous: Rule = (s, _si, o) => {
  for (const [re, abbr, q] of AMBIGUOUS) if (re.test(s.low)) {
    if (abbr === 'FO' && /\b(papiledema|papila|normal|edema|atrofia)\b/.test(s.low)) {
      const v = /papiledema|edema de papila/.test(s.low) ? 'papilledema' : /atrofia/.test(s.low) ? 'optic_atrophy' : 'normal'
      o.ask(s.raw, t('Fondo de ojo: confirma el resultado y el ojo', 'Fundus: confirm the result and the eye'),
        SIDE_OPTS.map((so) => ({ label: t(`${findingText('/cranial_nerves/II/fundus/R', v, 'es').split(': ')[1]} · ${so.label.es}`, `${findingText('/cranial_nerves/II/fundus/R', v, 'en').split(': ')[1]} · ${so.label.en}`), patch: so.sides.map((sd) => ({ ptr: `/cranial_nerves/II/fundus/${sd}`, v })) })), meanings('FO'))
      return true
    }
    o.ask(s.raw, q, [], abbr ? meanings(abbr) : undefined)
    return true
  }
  return false
}
