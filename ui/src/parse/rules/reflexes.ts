// Rules for reflexes: tendon reflexes, plantar response, pyramidal signs and clonus.
import { DTR_DEFAULT } from '../../catalog/catalog'
import type { Txt } from '../../catalog/types'
import { t } from '../../catalog/values'
import { findingText } from '../../model/format'
import type { Patch, PendingOption } from '../../model/types'
import { negatedBefore } from '../negation'
import { NEG, DTR_LEX, sideTxt, meanings, type Rule, type Side } from './shared'

function dtrGrade(low: string): { v?: string; ask?: Txt; choices?: string[] } | undefined {
  const frac = low.match(/\b([0-4])\s*\/\s*4\b/)
  if (frac) return { v: frac[1] === '0' ? '0' : `${frac[1]}+` }
  const cr = low.match(/(\+{1,4})(?:\s*\/\s*(\+{1,4}))?/)
  if (cr) {
    if (cr[2] && cr[2].length < 4) return { ask: t('Reflejos expresados como rango: elige el grado', 'Reflexes given as a range: choose the grade'), choices: [`${cr[1].length}+`, `${cr[2].length}+`] }
    const n = cr[1].length
    if (n === 1 && !/\b[0-4]\s*\+/.test(low)) return { ask: t('Reflejo «+»: indica el grado', 'Reflex “+”: choose the grade'), choices: ['1+', '2+'] }
    if (!/\b[0-4]\s*\+/.test(low)) return { v: `${n}+` }
  }
  const np = low.match(/\b([0-4])\s*\+/)
  if (np) return { v: np[1] === '0' ? '0' : `${np[1]}+` }
  if (/\bmuy (viv[oa]s?|exaltad[oa]s?)\b|\bvery brisk\b/.test(low)) return { v: '4+' }
  if (/\b(exaltad[oa]s?|hiperreflexi\w*|hiperactiv[oa]s?|aumentad[oa]s?|policineticos|polocineticos|hyperreflexi\w*|hyperactive|increased)\b/.test(low)) return { ask: t('«Exaltados»: indica si son 3+ o 4+', '“Brisk/exaggerated”: choose 3+ or 4+'), choices: ['3+', '4+'] }
  if (/\b(abolid[oa]s?|ausentes?|arreflexi\w*|areflexi\w*|absent)\b/.test(low)) return { v: '0' }
  if (/\b(hipoactiv[oa]s?|disminuid[oa]s?|hiporreflexi\w*|hyporeflexi\w*|diminished|reduced)\b/.test(low)) return { v: '1+' }
  if (/\b(vivos?|vivas?|brisk)\b/.test(low)) return { v: '3+' }
  if (/\b(normales|normal|normorreflexi\w*|simetricos|conservados|symmetric)\b/.test(low)) return { v: '2+' }
  if (/\b(rot|dtr)s?\s*0\b|\b0\b/.test(low)) return { v: '0' }
  return undefined
}
export const reflexes: Rule = (s, si, o) => {
  const low = s.low
  const named = DTR_LEX.filter(([re]) => re.test(low)).map(([, id]) => id)
  const kw = /\b(rots?|rot's|dtrs?|msrs?|reflejos?|reflexes|osteotendinos\w*|miotatic\w*|rmp|rmt)\b/.test(low)
  const jaw = /\b(mandibular|maseterino|jaw jerk)\b/.test(low)
  if (!kw && !jaw && !(named.length && /\b(bicipital|tricipital|estilorradial|braquiorradial|rotulian|patelar|aquile|aquilian|patellar|achilles)\w*/.test(low))) return false
  if (/\b(plantar|babinsk|cutaneo)/.test(low) && !named.length && !/\b(rots?|dtrs?|osteotendin)/.test(low)) return false
  if (/\brmp\b/.test(low) && !named.length && !/\+|vivos|abolid/.test(low)) { o.ask(s.raw, t('«RMP»: abreviatura ambigua', '“RMP”: ambiguous abbreviation'), [], meanings('RMP')); return true }
  if (/\brmt\b/.test(low)) { o.ask(s.raw, t('«RMT»: abreviatura no confirmada', '“RMT”: unconfirmed abbreviation'), [], meanings('RMT')); return true }
  if (si.ambiguousMII) { o.ask(s.raw, t('«MII»: ¿miembro inferior izquierdo o ambos miembros inferiores?', '“MII”: left lower limb or both lower limbs?'), [], meanings('MII')); return true }
  // Reflexes listed under «Más» (and the superficial / frontal ones) belong to the catalog layer.
  if (!named.length && /\b(flexor de los dedos|aductor|isquiotibial medial|tibial posterior|cremasteric\w*|anal|abdominal\w*|cutaneoabdominal\w*|bulbocavernoso|prension|palmomentonian\w*|hociqueo|succion|glabelar|corneal|nauseoso|fotomotor|consensual|acomodacion)\b/.test(low)) return false
  const g = dtrGrade(low)
  if (!g) return false
  if (jaw && !named.length) {
    if (g.v) o.add('/reflexes/jaw_jerk', g.v, s.raw)
    else o.ask(s.raw, g.ask!, g.choices!.map((v) => ({ patch: [{ ptr: '/reflexes/jaw_jerk', v }] })))
    return true
  }
  const ids = named.length ? named : si.limb === 'upper' ? ['biceps', 'triceps', 'brachioradialis'] : si.limb === 'lower' ? ['patellar', 'achilles'] : undefined
  const scopeKnown = !!ids
  const targets = ids ?? DTR_DEFAULT
  const sideSets: Side[][] = si.sides ? [si.sides] : [['R', 'L'], ['R'], ['L']]
  const choices = g.v ? [g.v] : g.choices!
  const scopeTxt = scopeKnown ? t('', '') : t(' · los 5 reflejos visibles', ' · the 5 visible reflexes')
  const mk = (v: string, ss: Side[]): PendingOption => ({
    label: t(`${v} · ${sideTxt(ss).es}${scopeTxt.es}`, `${v} · ${sideTxt(ss).en}${scopeTxt.en}`),
    patch: ss.flatMap((sd) => targets.map((id) => ({ ptr: `/reflexes/deep_tendon/${id}/${sd}`, v }))),
  })
  if (g.v && scopeKnown && si.sides) {
    si.sides.forEach((sd) => targets.forEach((id) => o.add(`/reflexes/deep_tendon/${id}/${sd}`, g.v!, s.raw)))
  } else {
    const q = g.ask ?? (scopeKnown ? t('Reflejos: ¿qué lado?', 'Reflexes: which side?') : t('Reflejos sin especificar: ¿aplicar a los reflejos visibles?', 'Unspecified reflexes: apply to the visible reflexes?'))
    o.ask(s.raw, q, choices.flatMap((v) => sideSets.map((ss) => mk(v, ss))))
  }
  if (g.v === '4+') {
    o.ask(s.raw, t('ROT 4+: ¿hay clonus aquíleo? (no se marca solo)', 'DTR 4+: is there ankle clonus? (never set automatically)'),
      (['absent', 'unsustained', 'sustained'] as const).flatMap((st) => (si.sides ?? (['R', 'L'] as Side[])).map((sd) => ({ patch: [{ ptr: `/reflexes/clonus/ankle/${sd}/state`, v: st }] }))))
  }
  return true
}

export const plantar: Rule = (s, si, o) => {
  const low = s.low
  const rcp = /\brcp\b/.test(low)
  const plantarWord = /\b(reflejo )?cutaneo[- ]?plantar(es)?\b|\breflejo plantar\b|\brespuesta plantar\b|\bplantar(es|s)?\b(?! ?flex)|\bplantar response\b|\b(upgoing|downgoing) toes?\b/.test(low)
  const bab = /\bbabinsk[iy]\b|\bbab\b/.test(low)
  if (!rcp && !plantarWord && !bab) return false
  const ptrs = (sd: Side) => `/reflexes/plantar/${sd}/response`
  let value: string | undefined; let ask: { q: Txt; vals: { v: string; inferred?: boolean }[] } | undefined
  if (/\b(no|sin)\s+(es\s+|son\s+|respuesta\s+)?(extensor|flexor|upgoing|downgoing)/.test(low)) ask = { q: t('Respuesta plantar negada: elige la respuesta observada', 'Negated plantar response: choose what was observed'), vals: [{ v: 'flexor' }, { v: 'extensor' }, { v: 'mute' }] }
  else if (/\bflexor(es)?\b|\ben flexion\b|\bdowngoing\b/.test(low)) value = 'flexor'
  else if (/\bextensor(es)?\b|\ben extension\b|\bupgoing\b/.test(low)) value = 'extensor'
  else if (/\bindiferentes?\b/.test(low)) ask = { q: t('Plantar «indiferente»: ¿mudo o equívoco?', 'Plantar “indifferent”: mute or equivocal?'), vals: [{ v: 'mute' }, { v: 'equivocal' }] }
  else if (/\b(mud[oa]s?|mute|sin respuesta)\b/.test(low)) value = 'mute'
  else if (/\bno (obtenible|valorable|explorable)\b|\bnot obtainable\b/.test(low)) value = 'not_obtainable'
  else if (/\bequivoc[oa]s?\b/.test(low) && !bab) value = 'equivocal'
  else if (bab) {
    if (/±|\bdudos[oa]\b|\bequivoc/.test(low)) ask = { q: t('Babinski dudoso: elige la respuesta', 'Equivocal Babinski: choose the response'), vals: [{ v: 'equivocal' }, { v: 'mute' }] }
    else if (/\b(negativ[oa]|ausente)\b|\(-\)|babinsk[iy]\s*-|bab\s*-/.test(low)) ask = { q: t('«Babinski negativo» = no extensor: ¿flexor o mudo?', '“Negative Babinski” = not extensor: flexor or mute?'), vals: [{ v: 'flexor', inferred: true }, { v: 'mute' }] }
    else if (negatedBefore(low, /\b(signo de )?(babinsk[iy]|bab)\b/) || /\bno\s+(es\s+)?(positiv|presente)/.test(low)) ask = { q: t('«Sin Babinski» = no extensor: ¿flexor o mudo?', '“No Babinski” = not extensor: flexor or mute?'), vals: [{ v: 'flexor', inferred: true }, { v: 'mute' }] }
    else value = 'extensor'
  } else if (rcp && /(?:^|\s)[+-](?:\s|$)|\([+-]\)/.test(low)) {
    ask = { q: t('«RCP +/−» sin flexor/extensor: elige la respuesta plantar', '“RCP +/−” without flexor/extensor: choose the plantar response'), vals: [{ v: 'flexor' }, { v: 'extensor' }, { v: 'mute' }, { v: 'equivocal' }] }
  }
  if (rcp && !value && !ask) {
    // Level B: plantar only with neuro cues; resuscitation cues → ignore; otherwise "a revisar".
    if (/\b(maniobras|avanzada|basica|iniciar|parada|pcr|dea|masaje|compresiones)\b/.test(low)) return true
    o.ask(s.raw, t('«RCP»: abreviatura ambigua', '“RCP”: ambiguous abbreviation'), [], meanings('RCP'))
    return true
  }
  if (!value && !ask) return false
  if (value) {
    const v = value
    o.sided((sd) => [{ ptr: ptrs(sd), v }], si, s.raw, t('Respuesta plantar', 'Plantar response'))
    return true
  }
  const sideSets: Side[][] = si.sides ? [si.sides] : [['R'], ['L'], ['R', 'L']]
  o.ask(s.raw, ask!.q, ask!.vals.flatMap(({ v, inferred }) => sideSets.map((ss) => ({
    label: t(`${findingText(ptrs('R'), v, 'es').split(': ')[1]}${inferred ? ' (inferido)' : ''} · ${sideTxt(ss).es}`, `${findingText(ptrs('R'), v, 'en').split(': ')[1]}${inferred ? ' (inferred)' : ''} · ${sideTxt(ss).en}`),
    patch: ss.flatMap((sd): Patch[] => [{ ptr: ptrs(sd), v }, ...(inferred ? [{ ptr: `/reflexes/plantar/${sd}/inferred`, v: true }] : [])]),
  }))))
  return true
}

export const pyramidal: Rule = (s, si, o) => {
  let hit = false
  for (const [re, id] of [[/\bhoffman+\b/, 'hoffmann'], [/\bchaddock\b/, 'chaddock'], [/\boppenheim\b/, 'oppenheim'], [/\bgordon\b/, 'gordon'], [/\brossolimo\b/, 'rossolimo'], [/\bschaeffer\b/, 'schaeffer']] as [RegExp, string][]) {
    if (!re.test(s.low)) continue
    const v = NEG.test(s.low) ? 'absent' : 'present'
    o.sided((sd) => [{ ptr: `/reflexes/pyramidal_signs/${id}/${sd}`, v }], si, s.raw, t(id[0].toUpperCase() + id.slice(1), id[0].toUpperCase() + id.slice(1)))
    hit = true
  }
  return hit
}

export const clonus: Rule = (s, si, o) => {
  if (!/\bclon(us|o)\b/.test(s.low)) return false
  const site = /\b(aquile\w*|tobillo|ankle|pie)\b/.test(s.low) ? 'ankle' : /\b(rotulian\w*|patelar|patellar|rodilla)\b/.test(s.low) ? 'patellar' : undefined
  const beats = s.low.match(/\b(\d{1,2})\s*(sacudidas|batidas|beats)\b/)
  const state = /\b(sin|no)\s+clon|\bclon(us|o)\s+(ausente|negativo)\b/.test(s.low) ? 'absent'
    : /\b(inagotable|sostenido|sustained|mantenido)\b/.test(s.low) && !/\bno sostenido\b/.test(s.low) ? 'sustained'
      : /\b(agotable|no sostenido|unsustained|no mantenido)\b/.test(s.low) || beats ? 'unsustained' : undefined
  if (!state) { o.ask(s.raw, t('Clonus: ¿agotable o inagotable?', 'Clonus: unsustained or sustained?'), []); return true }
  const mk = (st: string) => (sd: Side): Patch[] => [{ ptr: `/reflexes/clonus/${site}/${sd}/state`, v: st }, ...(beats && st !== 'absent' ? [{ ptr: `/reflexes/clonus/${site}/${sd}/beats`, v: Number(beats[1]) }] : [])]
  if (!site) {
    o.ask(s.raw, t('Clonus: ¿aquíleo o rotuliano?', 'Clonus: ankle or patellar?'), (['ankle', 'patellar'] as const).flatMap((c) => (si.sides ?? (['R', 'L'] as Side[])).map((sd) => ({ patch: [{ ptr: `/reflexes/clonus/${c}/${sd}/state`, v: state }] }))))
    return true
  }
  o.sided(mk(state), si, s.raw, t('Clonus', 'Clonus'))
  return true
}
