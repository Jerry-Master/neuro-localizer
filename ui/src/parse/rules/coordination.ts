// Rules for coordination and gait: Romberg, limb ataxia and gait patterns.
import { t } from '../../catalog/values'
import { negatedBefore } from '../negation'
import { NEG, POS, NORMALWORD, type Rule, type SideInfo } from './shared'

export const romberg: Rule = (s, _si, o) => {
  if (!/\bromberg\b/.test(s.low)) return false
  if (/\bno se (mantiene|tiene) (en pie|de pie)\b|\bunable to stand\b/.test(s.low)) { o.add('/gait/romberg/result', 'unable_to_stand', s.raw); return true }
  if (/±|\bsensibilizad\w*|\bdudoso\b/.test(s.low)) { o.ask(s.raw, t('Romberg dudoso o sensibilizado: elige el resultado', 'Equivocal Romberg: choose the result'), (['negative', 'positive'] as const).map((v) => ({ patch: [{ ptr: '/gait/romberg/result', v }] }))); return true }
  const pos = /\bromberg\s*(\+|\(\+\)|positiv\w*|presente)/.test(s.low) || (POS.test(s.low) && !NEG.test(s.low))
  const neg = /\bromberg\s*(-|\(-\)|negativ\w*|ausente)/.test(s.low) || NEG.test(s.low)
  if (!pos && !neg) { o.ask(s.raw, t('Romberg: ¿positivo o negativo?', 'Romberg: positive or negative?'), (['negative', 'positive'] as const).map((v) => ({ patch: [{ ptr: '/gait/romberg/result', v }] }))); return true }
  o.add('/gait/romberg/result', pos && !/\bromberg\s*(-|negativ)/.test(s.low) ? 'positive' : 'negative', s.raw)
  const fall = s.low.match(/(caida|cae|lateraliza\w*|fall\w*)[^.]*?\b(derecha|izquierda|right|left|atras|adelante|delante|backward|forward)\b/)
  if (fall && pos) o.add('/gait/romberg/fall_direction', /derecha|right/.test(fall[2]) ? 'R' : /izquierda|left/.test(fall[2]) ? 'L' : /atras|backward/.test(fall[2]) ? 'backward' : 'forward', s.raw)
  return true
}

export const coordination: Rule = (s, si, o) => {
  const low = s.low
  let hit = false
  const dnFull = /\b(dedo[- ]?nariz(-dedo)?|indice[- ]?nariz|finger[- ](to[- ])?nose|fnf)\b/.test(low)
  const trFull = /\b(talon[- ]?(rodilla|tibia|espinilla)|heel[- ](to[- ])?(knee[- ])?shin|hks|hts)\b/.test(low)
  const dnAbbr = /\bdn\b/.test(low), trAbbr = /\btr\b/.test(low)
  const coordCue = /\b(dismetri\w*|cerebelos\w*|ataxi\w*|coordinacion)\b/.test(low) || (dnAbbr && trAbbr)
  const dn = dnFull || (dnAbbr && coordCue), tr = trFull || (trAbbr && coordCue)
  const sides = si.sides ?? undefined
  const weak = /\b(limitad[oa]|no valorable|no explorable)\b.*\b(paresia|debilidad|weakness)\b|limited by weakness/.test(low)
  const abnormal = /\b(dismetri\w*|dysmetri\w*|atax\w*|hipermetri\w*|past pointing)\b/.test(low) && !/\bsin (dismetri|ataxi)/.test(low)
  const normal = NORMALWORD.test(low) || /\b(sin dismetri\w*|eumetri\w*|eumetric\w*)\b/.test(low)
  if (dn || tr) {
    const v = (test: 'dn' | 'tr') => (weak ? 'limited_by_weakness' : abnormal ? (test === 'dn' ? (/temblor intencional|intention tremor/.test(low) ? 'intention_tremor' : 'dysmetria') : 'ataxic') : normal ? 'normal' : undefined)
    for (const [on, k, ptr] of [[dn, 'dn', 'finger_nose'], [tr, 'tr', 'heel_shin']] as const) {
      if (!on) continue
      const val = v(k)
      if (!val) { o.ask(s.raw, t('Coordinación: indica el resultado en el formulario', 'Coordination: record the result in the form'), []); continue }
      const fallback: SideInfo = sides ? si : normal && !abnormal ? { sides: ['R', 'L'] } : si
      o.sided((sd) => [{ ptr: `/coordination/${ptr}/${sd}`, v: val }], fallback, s.raw, t(k === 'dn' ? 'Dedo-nariz' : 'Talón-rodilla', k === 'dn' ? 'Finger-nose' : 'Heel-shin'))
    }
    hit = true
  } else if (/\b(dismetri\w*|dysmetri\w*)\b/.test(low)) {
    const v = /\bsin dismetri|\bno dismetri|\bno dysmetri/.test(low) ? 'normal' : 'dysmetria'
    o.sided((sd) => [{ ptr: `/coordination/finger_nose/${sd}`, v }], v === 'normal' && !sides ? { sides: ['R', 'L'] } : si, s.raw, t('Dismetría', 'Dysmetria'))
    hit = true
  }
  if (/\b(a?disdiadococinesi\w*|adiadococinesi\w*|diadococinesi\w*|dysdiadochokinesi\w*|rapid alternating)\b/.test(low)) {
    const v = /\b(diadococinesia|rapid alternating movements?) (normal|conservada|intact)/.test(low) || /\bsin disdiadococinesi/.test(low) ? 'normal' : 'dysdiadochokinesia'
    o.sided((sd) => [{ ptr: `/coordination/rapid_alternating/${sd}`, v }], v === 'normal' && !sides ? { sides: ['R', 'L'] } : si, s.raw, t('Movimientos alternantes', 'Rapid alternating movements'))
    hit = true
  }
  if (/\bataxia (troncal|axial|de tronco)\b|\btruncal ataxia\b/.test(low)) { o.add('/coordination/truncal_ataxia', NEG.test(low) ? 'absent' : 'present', s.raw); hit = true }
  return hit
}

export const gait: Rule = (s, si, o) => {
  const low = s.low
  let hit = false
  if (/\btandem\b/.test(low)) {
    const v = /\b(imposible|no puede|incapaz|unable)\b/.test(low) ? 'unable' : /\b(alterad\w*|inestable|impaired|dificultad)\b/.test(low) ? 'impaired' : NORMALWORD.test(low) ? 'normal' : undefined
    if (v) o.add('/gait/tandem', v, s.raw); else o.ask(s.raw, t('Tándem: indica el resultado', 'Tandem: choose the result'), (['normal', 'impaired', 'unable'] as const).map((x) => ({ patch: [{ ptr: '/gait/tandem', v: x }] })))
    hit = true
  }
  if (/\b(marcha|deambulacion|gait)\b/.test(low) && !/\btandem\b/.test(low)) {
    const map: [RegExp, string][] = [
      [/\bno (deambula|camina)|\bincapaz de caminar|\bunable to walk/, 'unable'],
      [/\bhemiparetic\w*|\ben segador\b|\bhelicopod\w*|\bcircumduct/, 'hemiparetic'],
      [/\bparkinsonian\w*|\ba pequenos pasos\b|\bfestinan\w*|\bshuffling/, 'parkinsonian'],
      [/\bcerebelos\w*|\bcon aumento de (la )?base\b|\bbroad[- ]based/, 'cerebellar_ataxic'],
      [/\btaloneante\b|\bataxia sensitiva\b|\bsensory ataxic/, 'sensory_ataxic'],
      [/\bestepaje\b|\bsteppage\b|\bequina\b/, 'steppage'],
      [/\banadeante\b|\bwaddling\b/, 'waddling'],
      [/\bantialgica\b|\bantalgic\b/, 'antalgic'],
      [/\ben tijera\b|\bscissor/, 'spastic_scissoring'],
      [/\bvestibular\b/, 'vestibular'],
      [/\bapraxi\w*|\bmagnetic\w*/, 'apraxic_frontal'],
    ]
    const found = map.find(([re]) => re.test(low))
    if (found && negatedBefore(low.replace(/^.*?\b(marcha|deambulacion|gait)\b/, ''), found[0]) && found[1] !== 'unable') o.ask(s.raw, t('Patrón de marcha negado: elige el patrón observado', 'Gait pattern denied: choose what was observed'), [{ patch: [{ ptr: '/gait/pattern', v: 'normal' }] }])
    else if (found) o.add('/gait/pattern', found[1], s.raw)
    else if (/\batax\w*/.test(low)) o.ask(s.raw, t('Marcha atáxica: ¿cerebelosa o sensitiva?', 'Ataxic gait: cerebellar or sensory?'), (['cerebellar_ataxic', 'sensory_ataxic'] as const).map((v) => ({ patch: [{ ptr: '/gait/pattern', v }] })))
    else if (/\bespastic\w*|\bspastic\b/.test(low)) o.ask(s.raw, t('Marcha espástica: elige el patrón', 'Spastic gait: choose the pattern'), (['spastic_paraparetic', 'spastic_scissoring', 'hemiparetic'] as const).map((v) => ({ patch: [{ ptr: '/gait/pattern', v }] })))
    else if (NORMALWORD.test(low)) o.add('/gait/pattern', 'normal', s.raw)
    else return hit
    hit = true
  }
  if (/\b(talones|puntillas|heel walk|toe walk)\b/.test(low)) {
    const v = /\b(imposible|no puede|unable)\b/.test(low) ? 'unable' : /\b(alterad\w*|dificultad|impaired)\b/.test(low) ? 'impaired' : NORMALWORD.test(low) ? 'normal' : undefined
    if (v) {
      const which = [/talones|heel/.test(low) && 'heel_walk', /puntillas|toe/.test(low) && 'toe_walk'].filter(Boolean) as string[]
      o.sided((sd) => which.map((w) => ({ ptr: `/gait/${w}/${sd}`, v })), v === 'normal' && !si.sides ? { sides: ['R', 'L'] } : si, s.raw, t('Marcha de talones/puntillas', 'Heel/toe walking'))
      hit = true
    }
  }
  if (/\blateropulsi\w*/.test(low)) {
    const v = NEG.test(low) ? 'none' : si.sides?.length === 1 ? si.sides[0] : undefined
    if (v) o.add('/gait/lateropulsion', v, s.raw)
    else o.ask(s.raw, t('Lateropulsión: ¿hacia qué lado?', 'Lateropulsion: to which side?'), (['R', 'L'] as const).map((d) => ({ patch: [{ ptr: '/gait/lateropulsion', v: d }] })))
    hit = true
  }
  return hit
}
