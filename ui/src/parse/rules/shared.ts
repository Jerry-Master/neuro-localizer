// Shared pieces of the dictation rules: side detection, the lexicons of muscles / reflexes / modalities, negation words
// and the output collector. parser.ts and every file of rules/ use them.
import dict from '../../../../docs/abbreviations-draft.json'
import type { Txt, Value } from '../../catalog/types'
import { t } from '../../catalog/values'
import type { Patch, Pending, PendingOption } from '../../model/types'
import { type Seg } from '../normalize'
import type { Correction } from '../correct'


export type Side = 'L' | 'R'
export type SideInfo = { sides?: Side[]; limb?: 'upper' | 'lower'; ambiguousMII?: boolean }
export interface Finding extends Patch { raw: string }
export type Question = Omit<Pending, 'id' | 'src'>
export interface ParseOutput {
  findings: Finding[]; pending: Question[]; unparsed: string[]
  /** Words rewritten by the tolerant spelling layer, shown to the doctor. */
  corrections?: Correction[]
  /** Clauses the rules could not turn into anything selectable: candidates for the language model. */
  unresolved?: string[]
}

// ---------- dictionary notes for "a revisar" ----------
type DictEntry = { abbr: string; expansion?: string; alt_expansion?: string[] }
const ENTRIES = (dict as { entries: DictEntry[] }).entries
export function meanings(abbr: string): string | undefined {
  const e = ENTRIES.find((x) => x.abbr === abbr)
  if (!e) return undefined
  return [e.expansion, ...(e.alt_expansion ?? [])].filter(Boolean).join(' · ')
}

// ---------- lexicon ----------
export const MUSCLE_LEX: [RegExp, string][] = [
  [/\btriceps sural\b|\bgemelos?\b|\bgastrocnemi\w*|\bflexion plantar\b|\bplantar ?flexion\b|\bplantarflex\w*/, 'ankle_plantarflexion'],
  [/\bextensor (largo )?del (1er|primer) dedo\b|\bextension del (1er|primer) dedo\b|\b(ehl|hallux)\b|\bdedo gordo\b/, 'hallux_extension'],
  [/\btibial anterior\b|\bdorsiflexi\w*|\bflexion dorsal\b|\bdorsal flexion\b/, 'ankle_dorsiflexion'],
  [/\btibial posterior\b|\binversion\b/, 'ankle_inversion'],
  [/\bperoneos?\b|\beversion\b/, 'ankle_eversion'],
  [/\bdeltoides?\b|\bdeltoid\b|\babduccion (del? )?hombro\b|\bshoulder abduction\b/, 'shoulder_abduction'],
  [/\bbiceps\b|\bflexi\w* (del? )?codo\b|\belbow flexi\w*/, 'elbow_flexion'],
  [/\btriceps\b|\bextensi\w* (del? )?codo\b|\belbow extensi\w*/, 'elbow_extension'],
  [/\bextensi\w* (de la )?muneca\b|\bextensores (de la )?muneca\b|\bwrist extensi\w*/, 'wrist_extension'],
  [/\bflexi\w* (de la )?muneca\b|\bflexores (de la )?muneca\b|\bwrist flexi\w*/, 'wrist_flexion'],
  [/\bextensi\w* (de )?(los )?dedos\b|\bextensores (de )?(los )?dedos\b|\bfinger extensi\w*/, 'finger_extension'],
  [/\bflexi\w* (de )?(los )?dedos\b|\bflexores (de )?(los )?dedos\b|\bprension\b|\bfinger flexi\w*|\bgrip\b/, 'finger_flexion'],
  [/\binteroseos?\b|\babduccion (de )?(los )?dedos\b|\bfinger abduction\b/, 'finger_abduction'],
  [/\b(ilio)?psoas\b|\bflexi\w* (de la )?cadera\b|\bhip flexi\w*/, 'hip_flexion'],
  [/\bgluteo mayor\b|\bextensi\w* (de la )?cadera\b|\bhip extensi\w*/, 'hip_extension'],
  [/\bgluteo medio\b|\babduccion (de la )?cadera\b|\bhip abduction\b/, 'hip_abduction'],
  [/\baductores\b|\baduccion (de la )?cadera\b|\bhip adduction\b/, 'hip_adduction'],
  [/\bcuadriceps\b|\bquadriceps\b|\bextensi\w* (de la )?rodilla\b|\bknee extensi\w*/, 'knee_extension'],
  [/\bisquiotibiales\b|\bhamstrings?\b|\bflexi\w* (de la )?rodilla\b|\bknee flexi\w*/, 'knee_flexion'],
  [/\bflexi\w* (del )?cuello\b|\bneck flexi\w*/, 'neck_flexion'],
  [/\bextensi\w* (del )?cuello\b|\bneck extensi\w*/, 'neck_extension'],
]
export const DTR_LEX: [RegExp, string][] = [
  [/\bbicipital(es)?\b|\bbiceps\b/, 'biceps'],
  [/\btricipital(es)?\b|\btriceps\b/, 'triceps'],
  [/\bestilorradial(es)?\b|\bbraquiorradial(es)?\b|\bsupinador\b|\bbrachioradialis\b/, 'brachioradialis'],
  [/\brotulian[oa]s?\b|\bpatelar(es)?\b|\bpatellar\b|\bknee jerks?\b/, 'patellar'],
  [/\baquile[oa]s?\b|\baquilian[oa]s?\b|\bachilles\b|\bankle jerks?\b/, 'achilles'],
]
export const MOD_LEX: [RegExp, string[]][] = [
  [/\btermoalgesic\w*|\balgesic\w*|\bdolor\b|\bpinchazo\b|\btemperatura\b|\bpain\b|\bpinprick\b|\bhipoalgesi\w*|\banalgesi\w*/, ['pain_temp']],
  [/\btactil\b|\btacto\b|\blight touch\b|\btouch\b/, ['light_touch']],
  [/\bvibrat\w*|\bpalestesi\w*|\bvibration\b/, ['vibration']],
  [/\bposicional\b|\bpropiocep\w*|\bartrocinet\w*|\bbatiestesi\w*|\bproprioception\b|\bjoint position\b/, ['proprioception']],
  [/\bsuperficial\b/, ['pain_temp', 'light_touch']],
  [/\bprofunda\b/, ['vibration', 'proprioception']],
]

// ---------- generic helpers ----------
export const NEG = /\b(sin|no|niega|ausencia de|ausentes?|negativ[oa]s?|absent|without|neg)\b|\(-\)|(?:^|\s)-(?:\s|$)/
export const POS = /\b(positiv[oa]s?|presentes?|present)\b|\(\+\)|(?:^|\s|[a-z])\+(?:\s|$|[^+/])/
export const NORMALWORD = /\b(normal(es)?|conservad[oa]s?|sin alteraciones|correct[oa]s?|wnl|nl|intact[oa]?s?|preserved|ok)\b/

export function sideInfo(s: Seg): SideInfo {
  const { low, fold } = s
  const out: SideInfo = {}
  const limbR = /\b(msd|esd|rue)\b/.test(low), limbL = /\b(msi|esi|lue)\b/.test(low)
  const llR = /\b(mid|eid|rle)\b/.test(low), llL = /\b(lle)\b/.test(low)
  const upBoth = /\b(mmss|mss|eess|bue|extremidades superiores|miembros superiores|upper (extremities|limbs))\b/.test(low)
  const loBoth = /\b(mmii|eeii|ble|extremidades inferiores|miembros inferiores|lower (extremities|limbs))\b/.test(low)
  if (/\b(mii|eii)\b/.test(low)) out.ambiguousMII = true
  if (limbR || limbL || upBoth) out.limb = 'upper'
  if (llR || llL || loBoth) out.limb = 'lower'
  const romanCtx = /\b(par|pares|pc|ppcc|cn)\s+I\b|\bI\s*-\s*XII\b|\bI\s+par\b/
  const right = /\b(derech[oa]s?|dcha|dcho|dch|der|right|rt)\b/.test(low) || /(^|[^A-Za-z])D(?![A-Za-z0-9])/.test(fold) || /(^|[^A-Za-z])R(?![A-Za-z0-9])/.test(fold) || limbR || llR
  const left = /\b(izquierd[oa]s?|izda|izdo|izq|left|lt)\b/.test(low) || (/(^|[^A-Za-z])I(?![A-Za-z0-9])/.test(fold) && !romanCtx.test(fold)) || /(^|[^A-Za-z])L(?![A-Za-z0-9])/.test(fold) || limbL || llL
  const both = /\b(bilateral(es|mente)?|ambos|ambas|simetric[oa]s|both|bilaterally|symmetric(al)?)\b/.test(low) || upBoth || loBoth
  if (both || (right && left)) out.sides = right && left && !both ? undefined : ['R', 'L']
  else if (right) out.sides = ['R']
  else if (left) out.sides = ['L']
  return out
}

export const SIDE_OPTS: { sides: Side[]; label: Txt }[] = [
  { sides: ['R'], label: t('Derecho', 'Right') },
  { sides: ['L'], label: t('Izquierdo', 'Left') },
  { sides: ['R', 'L'], label: t('Ambos lados', 'Both sides') },
]
export const sideTxt = (sides: Side[]): Txt => (sides.length === 2 ? t('ambos lados', 'both sides') : sides[0] === 'R' ? t('derecho', 'right') : t('izquierdo', 'left'))

export class Out {
  findings: Finding[] = []
  pending: Question[] = []
  add(ptr: string, v: Value, raw: string) { this.findings.push({ ptr, v, raw }) }
  ask(raw: string, question: Txt, options: PendingOption[], note?: string) { this.pending.push({ raw, question, options, note }) }
  /** Sided finding(s): if the side is unknown, ask (never assume bilateral). */
  sided(tpls: (side: Side) => Patch[], si: SideInfo, raw: string, what: Txt) {
    if (si.sides) { si.sides.forEach((s) => tpls(s).forEach((p) => this.add(p.ptr, p.v, raw))); return }
    this.ask(raw, t(`${what.es}: ¿qué lado?`, `${what.en}: which side?`), SIDE_OPTS.map((o) => ({ label: o.label, patch: o.sides.flatMap(tpls) })))
  }
}

/** A rule reads one clause: it writes findings or questions into `o` and says whether it recognized anything. */
export type Rule = (s: Seg, si: SideInfo, o: Out) => boolean

