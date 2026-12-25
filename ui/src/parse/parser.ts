// Deterministic extraction of exam findings from free text (dictation or typed notes).
// Dictionary + rules only (docs/abbreviations-draft.json v0.2, docs/medical-review.md §A–§C). No LLM, no guessing:
//  - everything extracted is proposed as "sin confirmar";
//  - level-A ambiguities are never auto-resolved; level-B context rules only ORDER the options (never preselect);
//  - missing side / grade / scope → a question for the doctor.
import dict from '../../../docs/abbreviations-draft.json'
import { DTR_DEFAULT, LOWER_DEFAULT, lookupLeaf, MRC, MUSCLES, UPPER_DEFAULT } from '../catalog/catalog'
import type { Txt, Value } from '../catalog/types'
import { t } from '../catalog/values'
import { findingText, valueState } from '../model/format'
import type { Patch, Pending, PendingOption } from '../model/types'
import { segments, stripAccents, type Seg } from './normalize'
import { ALERT, catalogRule, probe, specialRules } from './catalogRules'
import { correctText, type Correction } from './correct'
import { deniesClause, negatedBefore } from './negation'
import { splitDictation } from './split'
import { lexiconPass } from './lexicon'
import { hearingPass } from './hearing'
import lexiconData from './lexicon-data.json'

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
function meanings(abbr: string): string | undefined {
  const e = ENTRIES.find((x) => x.abbr === abbr)
  if (!e) return undefined
  return [e.expansion, ...(e.alt_expansion ?? [])].filter(Boolean).join(' · ')
}

// ---------- lexicon ----------
const MUSCLE_LEX: [RegExp, string][] = [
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
const DTR_LEX: [RegExp, string][] = [
  [/\bbicipital(es)?\b|\bbiceps\b/, 'biceps'],
  [/\btricipital(es)?\b|\btriceps\b/, 'triceps'],
  [/\bestilorradial(es)?\b|\bbraquiorradial(es)?\b|\bsupinador\b|\bbrachioradialis\b/, 'brachioradialis'],
  [/\brotulian[oa]s?\b|\bpatelar(es)?\b|\bpatellar\b|\bknee jerks?\b/, 'patellar'],
  [/\baquile[oa]s?\b|\baquilian[oa]s?\b|\bachilles\b|\bankle jerks?\b/, 'achilles'],
]
const MOD_LEX: [RegExp, string[]][] = [
  [/\btermoalgesic\w*|\balgesic\w*|\bdolor\b|\bpinchazo\b|\btemperatura\b|\bpain\b|\bpinprick\b|\bhipoalgesi\w*|\banalgesi\w*/, ['pain_temp']],
  [/\btactil\b|\btacto\b|\blight touch\b|\btouch\b/, ['light_touch']],
  [/\bvibrat\w*|\bpalestesi\w*|\bvibration\b/, ['vibration']],
  [/\bposicional\b|\bpropiocep\w*|\bartrocinet\w*|\bbatiestesi\w*|\bproprioception\b|\bjoint position\b/, ['proprioception']],
  [/\bsuperficial\b/, ['pain_temp', 'light_touch']],
  [/\bprofunda\b/, ['vibration', 'proprioception']],
]

// ---------- generic helpers ----------
const NEG = /\b(sin|no|niega|ausencia de|ausentes?|negativ[oa]s?|absent|without|neg)\b|\(-\)|(?:^|\s)-(?:\s|$)/
const POS = /\b(positiv[oa]s?|presentes?|present)\b|\(\+\)|(?:^|\s|[a-z])\+(?:\s|$|[^+/])/
const NORMALWORD = /\b(normal(es)?|conservad[oa]s?|sin alteraciones|correct[oa]s?|wnl|nl|intact[oa]?s?|preserved|ok)\b/

function sideInfo(s: Seg): SideInfo {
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

const SIDE_OPTS: { sides: Side[]; label: Txt }[] = [
  { sides: ['R'], label: t('Derecho', 'Right') },
  { sides: ['L'], label: t('Izquierdo', 'Left') },
  { sides: ['R', 'L'], label: t('Ambos lados', 'Both sides') },
]
const sideTxt = (sides: Side[]): Txt => (sides.length === 2 ? t('ambos lados', 'both sides') : sides[0] === 'R' ? t('derecho', 'right') : t('izquierdo', 'left'))

class Out {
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

// ---------- textbook / clinical terms (lexicon-data.json; consulted only when no rule read the clause) ----------
type TermPatch = { ptr: string; v: unknown }
type Term = { id: string; re: string; kind: 'patch' | 'alias' | 'note'; sided?: boolean; limb?: boolean; objSide?: string; to?: string
  label?: Txt; optionLabels?: Txt[]; options?: TermPatch[][] }
const TERMS: (Term & { rx: RegExp })[] = (lexiconData as { entries: Term[] }).entries.map((e) => ({ ...e, rx: new RegExp(e.re) }))
const fillTerm = (p: TermPatch, side: Side | 'bilateral', limb: string): Patch => {
  const ptr = p.ptr.replace('{S}', side).replace('{LIMB}', limb)
  const v = typeof p.v === 'string' ? p.v : JSON.parse(JSON.stringify(p.v).replace('"{S}"', JSON.stringify(side)))
  return { ptr, v } as Patch
}
/** Term notes: recognized (no field to write), so they are not sent to the language model as unknown. */
const TERM_NOTES = new WeakSet<Question>()
const noteTerm = (o: Out, raw: string, label: Txt) => { o.ask(raw, label, []); TERM_NOTES.add(o.pending[o.pending.length - 1]) }
function termRule(seg: Seg, o: Out): boolean {
  const e = TERMS.find((x) => x.rx.test(seg.low))
  if (!e) return false
  if (e.kind === 'alias') return parseClause({ ...seg, low: seg.low.replace(e.rx, e.to!), fold: seg.low.replace(e.rx, e.to!) }, o) || (noteTerm(o, seg.raw, t(`Entendido como «${e.to}»: complétalo en el formulario`, `Read as «${e.to}»: complete it in the form`)), true)
  if (e.kind === 'note' || NEG.test(seg.low)) { noteTerm(o, seg.raw, e.label ?? t('Término reconocido', 'Recognized term')); return true }
  const si = sideInfo(seg)
  const limbs = !e.limb ? [''] : /\b(pierna|piernas|miembros? inferior|mi[id]?|leg)\b/.test(seg.low) ? ['lower_limb'] : /\b(brazo|brazos|miembros? superior|ms[id]?|arm)\b/.test(seg.low) ? ['upper_limb'] : ['upper_limb', 'lower_limb']
  const sideSets: (Side[] | null)[] = !e.sided ? [null] : si.sides ? [si.sides] : SIDE_OPTS.map((x) => x.sides)
  const opts: PendingOption[] = []
  for (const ss of sideSets) e.options!.forEach((group, gi) => {
    const sides: (Side | 'bilateral')[] = !ss ? ['R'] : e.objSide ? [ss.length === 2 ? 'bilateral' : ss[0]] : ss
    const patch = sides.flatMap((sd) => limbs.flatMap((lb) => group.map((p) => fillTerm(p, sd, lb))))
    const base = e.optionLabels?.[gi] ?? e.label!
    opts.push({ label: ss ? t(`${base.es} (${sideTxt(ss).es})`, `${base.en} (${sideTxt(ss).en})`) : base, patch })
  })
  o.ask(seg.raw, e.label!, opts)
  return true
}

// ---------- rules ----------
type Rule = (s: Seg, si: SideInfo, o: Out) => boolean

const orientation: Rule = (s, _si, o) => {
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

const gcs: Rule = (s, _si, o) => {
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

const nihss: Rule = (s, _si, o) => {
  const m = s.low.match(/\bnihss\s*(?:de\s*|=\s*|:\s*)?(\d{1,2})\b/)
  if (!m) return false
  const n = Number(m[1]); if (n <= 42) o.add('/meta/nihss', n, s.raw)
  return true
}

const pupils: Rule = (s, si, o) => {
  let hit = false
  if (/\b(picnr|pirnc|pinr|pirl|pirla|perrla|perrl|pearl|perl)\b|pupilas isocoricas (y )?normorreactivas|pupils equal and reactive|pupilas iguales y reactivas/.test(s.low)) {
    const accommodation = /\b(perrla|pearl|pirla)\b/.test(s.low)
    for (const sd of ['R', 'L']) {
      o.add(`/cranial_nerves/pupils/size/${sd}`, 'normal', s.raw); o.add(`/cranial_nerves/pupils/light_reaction/${sd}`, 'brisk', s.raw)
      if (accommodation) o.add(`/cranial_nerves/pupils/accommodation/${sd}`, 'brisk', s.raw)
    }
    hit = true
  }
  const deniedPupil = negatedBefore(s.low, /\b(midriasis|miosis|mydria\w*|miotic\w*)/)
  if (deniedPupil) { o.ask(s.raw, t('Alteración pupilar negada: revisa el tamaño en el formulario', 'Pupil abnormality denied: check the size in the form'), []); hit = true }
  if (!deniedPupil && (/\bmidriasis\b|\bmydria/.test(s.low) || (/\bpupila/.test(s.low) && /(?<!no )\bdilatada/.test(s.low)))) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'mydriatic' }], si, s.raw, t('Midriasis', 'Mydriasis')); hit = true }
  if (!deniedPupil && /\bmiosis\b|\bmiotic/.test(s.low)) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'miotic' }], si, s.raw, t('Miosis', 'Miosis')); hit = true }
  if (/\barreactiva|\bno reactiva|\bnonreactive|\bfixed pupil/.test(s.low)) { o.sided((sd) => [{ ptr: `/cranial_nerves/pupils/light_reaction/${sd}`, v: 'nonreactive' }], si, s.raw, t('Pupila arreactiva', 'Non-reactive pupil')); hit = true }
  if (/\bptosis\b/.test(s.low)) {
    if (NEG.test(s.low)) o.sided((sd) => [{ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v: 'none' }], si.sides ? si : { sides: ['R', 'L'] }, s.raw, t('Ptosis', 'Ptosis'))
    else {
      const sides = si.sides
      const opts = (v: string) => (sides ? [{ label: t(v === 'partial' ? 'Parcial' : 'Completa', v === 'partial' ? 'Partial' : 'Complete'), patch: sides.map((sd) => ({ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v })) }] :
        SIDE_OPTS.map((so) => ({ label: t(`${v === 'partial' ? 'Parcial' : 'Completa'} · ${so.label.es}`, `${v === 'partial' ? 'Partial' : 'Complete'} · ${so.label.en}`), patch: so.sides.map((sd) => ({ ptr: `/cranial_nerves/eyelids/ptosis/${sd}`, v })) })))
      o.ask(s.raw, t('Ptosis: ¿parcial o completa?', 'Ptosis: partial or complete?'), [...opts('partial'), ...opts('complete')])
    }
    hit = true
  }
  return hit
}

const eom: Rule = (s, si, o) => {
  let hit = false
  if (/\b(moe|moes)\b.*\b(conservad|normal|complet|sin alteraciones)|\beomi\b|\beoms? intact|\bfull eoms?\b|motilidad ocular (extrinseca|externa) (conservada|normal)/.test(s.low)) {
    for (const sd of ['R', 'L']) {
      o.add(`/cranial_nerves/eom/cn3_palsy/${sd}`, 'none', s.raw); o.add(`/cranial_nerves/eom/cn4_palsy/${sd}`, 'absent', s.raw); o.add(`/cranial_nerves/eom/cn6_palsy/${sd}`, 'none', s.raw)
    }
    hit = true
  }
  if (/\bnista[gn]m\w*|\bnystagmus\b/.test(s.low)) {
    if (/\b(sin|no)\s+(hay\s+)?(nista[gn]m\w*|nystagmus)|\bnista[gn]m\w* (ausente|negativo)\b/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/present', 'absent', s.raw)
    else {
      o.add('/cranial_nerves/eom/nystagmus/present', 'present', s.raw)
      if (/horizontal(?![- ]?rotatori)/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/type', 'horizontal', s.raw)
      else if (/rotatori|torsional/.test(s.low) && /horizontal/.test(s.low)) o.add('/cranial_nerves/eom/nystagmus/type', 'horizontal_torsional', s.raw)
      const fp = s.low.match(/fase rapida ((hacia |a )(la )?)?(derecha|izquierda)|beating (right|left)/)
      if (fp) o.add('/cranial_nerves/eom/nystagmus/fast_phase', /derecha|right/.test(fp[0]) ? 'R' : 'L', s.raw)
    }
    hit = true
  }
  if (/\bdiplopi\w*/.test(s.low)) {
    if (NEG.test(s.low)) o.add('/cranial_nerves/eom/diplopia', 'absent', s.raw)
    else o.ask(s.raw, t('Diplopía: ¿de qué tipo?', 'Diplopia: which type?'), (['binocular_horizontal', 'binocular_vertical', 'monocular'] as const).map((v) => ({ patch: [{ ptr: '/cranial_nerves/eom/diplopia', v }] })))
    hit = true
  }
  const dev = s.low.match(/desviacion (oculocefalica|conjugada)( de la mirada)?( hacia (la )?)?(derecha|izquierda)|gaze deviation (to the )?(right|left)/)
  if (dev) { o.add('/cranial_nerves/eom/gaze_deviation', /derecha|right/.test(dev[0]) ? 'R' : 'L', s.raw); hit = true }
  if (/\bino\b|internuclear/.test(s.low) && (/\bausente\b/.test(s.low) || negatedBefore(s.low, /\b(ino\b|oftalmoplejia|internuclear)/))) {
    o.sided((sd) => [{ ptr: `/cranial_nerves/eom/ino/${sd}`, v: 'absent' }], si.sides ? si : { sides: ['R', 'L'] }, s.raw, t('Oftalmoplejía internuclear ausente', 'No INO'))
    hit = true
  } else if (/\bino\b|internuclear/.test(s.low)) {
    o.ask(s.raw, t('Oftalmoplejía internuclear: ¿qué ojo no aduce?', 'Internuclear ophthalmoplegia: which eye fails to adduct?'),
      SIDE_OPTS.map((so) => ({ label: so.label, patch: so.sides.map((sd) => ({ ptr: `/cranial_nerves/eom/ino/${sd}`, v: 'present' })) })))
    hit = true
  }
  return hit
}

const CN_NORMAL: Patch[] = [
  { ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'full' },
  ...(['R', 'L'] as const).flatMap((sd): Patch[] => [
    { ptr: `/cranial_nerves/pupils/size/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/pupils/light_reaction/${sd}`, v: 'brisk' },
    { ptr: `/cranial_nerves/eom/cn3_palsy/${sd}`, v: 'none' }, { ptr: `/cranial_nerves/eom/cn4_palsy/${sd}`, v: 'absent' }, { ptr: `/cranial_nerves/eom/cn6_palsy/${sd}`, v: 'none' },
    { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'normal' },
    { ptr: `/cranial_nerves/IX_X/palate_elevation/${sd}`, v: 'normal' },
  ]),
  { ptr: '/cranial_nerves/XII/deviation', v: 'none' },
]
const cranialGlobal: Rule = (s, _si, o) => {
  const roman = /\b(II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\b|\b(II|I)\s*-\s*XII\b/.test(s.fold)
  const normal = NORMALWORD.test(s.low)
  const pp = /\bpares craneales\b|\bpares cran\b|\bcranial nerves\b|\bcns?\b(?= (ii|2)\b| intact| grossly)/.test(s.low)
  const ppcc = /\bppcc\b/.test(s.low), pc = /\bpc\b/.test(s.low)
  if (!pp && !ppcc && !pc) return false
  const opt: PendingOption = { label: t('Proponer pares craneales normales (II–XII)', 'Propose normal cranial nerves (II–XII)'), patch: CN_NORMAL }
  if (pp && normal) { CN_NORMAL.forEach((p) => o.add(p.ptr, p.v, s.raw)); return true }
  if ((ppcc || pc) && (roman || normal) && !/\b(analitica|tc|rm|eeg|ecg|rx|lcr|ecografia|puncion|perdida|sincope|caida|crisis)\b/.test(s.low)) {
    o.ask(s.raw, t(`«${ppcc ? 'PPCC' : 'PC'}»: ¿pares craneales normales?`, `“${ppcc ? 'PPCC' : 'PC'}”: normal cranial nerves?`), [opt], meanings(ppcc ? 'PPCC' : 'PC'))
    return true
  }
  if (ppcc || pc) { o.ask(s.raw, t(`«${ppcc ? 'PPCC' : 'PC'}»: abreviatura ambigua`, `“${ppcc ? 'PPCC' : 'PC'}”: ambiguous abbreviation`), [], meanings(ppcc ? 'PPCC' : 'PC')); return true }
  return false
}

const facial: Rule = (s, si, o) => {
  if (/\b(facial (simetric|normal|conservad)|sin asimetria facial|cara simetrica)/.test(s.low)) {
    for (const sd of ['R', 'L']) for (const k of ['forehead', 'eye_closure', 'lower_face']) o.add(`/cranial_nerves/VII/${k}/${sd}`, 'normal', s.raw)
    return true
  }
  // The forehead decides: spared («frente normal», «respeta la frente») = central; involved («incluye / afecta / no arruga la frente») = peripheral.
  const facialCtx = /\bfacial\b|\bcomisura\b|\bhemicara\b|\bcara\b|\bboca\b|\bpfc\b|\bpfp\b/.test(s.low)
  const foreheadSpared = facialCtx && /\bfrente (normal|conservad[ao]|respetad[ao]|preservad[ao]|bien)\b|\b(respeta|respetando|conserva|preserva|sin afectar|no afecta|sin afectacion de)( a)? la frente\b|(?<!\bno )\b(puede|logra|consigue) (arrugar|mover|levantar) (bien )?la frente\b|(?<!\bno )\barruga (bien )?la frente\b/.test(s.low)
  const foreheadHit = facialCtx && /\b(incluye|incluyendo|incluida|afecta|afectando|compromete|con afectacion de)( a)? la frente\b|\bno (puede )?(arruga|arrugar|mueve|levanta|levantar)( bien)? la frente\b|\bfrente (afectada|debil|caida|paralizada)\b/.test(s.low)
  const central = (foreheadSpared && !foreheadHit) || /\bpfc\b|(paralisis|paresia) facial central|central facial|facial central/.test(s.low)
  const periph = (foreheadHit && !foreheadSpared) || /\bpfp\b|(paralisis|paresia) facial periferica|peripheral facial|(?<!fenomeno de |signo de |phenomenon )\bbell\b/.test(s.low)
  // «paresia/parálisis facial derecha» or «caída de comisura» without central/peripheral: never guess, offer both
  const generic = !central && !periph && /(paralisis|paresia|debilidad|asimetria) facial|facial (palsy|weakness)|caida (de la |de )?comisura|desviacion (de la |de )?comisura|(comisura|boca) (desviad|caid|torcid)\w+|(desviad|torcid)\w+ (la )?(comisura|boca)/.test(s.low)
  if (!central && !periph && !generic) return false
  if (negatedBefore(s.low, /\b(pfc|pfp|paralisis|paresia|debilidad|asimetria|caida|desviacion|facial|central facial|peripheral facial|\bbell\b)/)) { o.ask(s.raw, t('Parálisis facial negada: revisa el apartado VII', 'Facial palsy denied: check section VII'), []); return true }
  // «Comisura / boca desviada a la izquierda»: the mouth is pulled toward the healthy side, so the weak side is the opposite one.
  const deviated = /\b(desviacion|desviad[ao]s?|torcid[ao]s?)\b[^,.;]*\b(comisura|boca)\b|\b(comisura|boca)\b[^,.;]*\b(desviad[ao]s?|torcid[ao]s?)\b|\bdesviacion (de la |de )?(comisura|boca)\b/.test(s.low) && !/\bcaid[ao]s?\b/.test(s.low)
  const sides = deviated && si.sides?.length === 1 ? ([si.sides[0] === 'R' ? 'L' : 'R'] as Side[]) : si.sides ?? undefined
  const mk = (sd: Side, kind: 'central' | 'periph'): Patch[] => kind === 'central'
    ? [{ ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'normal' }]
    : [{ ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'weak' }]
  const kinds: ('central' | 'periph')[] = generic ? ['central', 'periph'] : [central ? 'central' : 'periph']
  const labelOf = (kind: 'central' | 'periph') => kind === 'central' ? t('Tercio inferior débil; frente y cierre ocular normales', 'Lower face weak; forehead and eye closure normal') : t('Frente, cierre ocular y tercio inferior débiles', 'Forehead, eye closure and lower face weak')
  const opts = kinds.flatMap((kind) => (sides ? [sides] : [['R'], ['L']] as Side[][]).map((ss) => ({ label: t(`${labelOf(kind).es} (${sideTxt(ss).es})`, `${labelOf(kind).en} (${sideTxt(ss).en})`), patch: ss.flatMap((sd) => mk(sd, kind)) })))
  o.ask(s.raw, t('Parálisis facial: confirma qué componentes están afectados', 'Facial palsy: confirm which components are affected'), opts, 'Indica si se mueve la frente, si cierra el ojo y si se mueve la boca.')
  return true
}

const fields: Rule = (s, si, o) => {
  const hemi = /\bhemianop\w* homonim\w*|\bhomonymous hemianop\w*/.test(s.low)
  const quad = s.low.match(/\bcuadrantanop\w* (homonim\w* )?(superior|inferior)|\b(superior|inferior) (homonymous )?quadrantanop\w*/)
  const hh = s.fold.match(/\bHH(D|I)?\b/)
  if (/\b(campos visuales|campimetria|cv por confrontacion|visual fields|vfftc)\b/.test(s.low) && NORMALWORD.test(s.low) && !hemi && !quad) {
    o.add('/cranial_nerves/II/visual_fields/pattern', 'full', s.raw); return true
  }
  if ((hemi || quad) && negatedBefore(s.low, /\b(hemianop|cuadrantanop|quadrantanop|homonymous|superior|inferior)/)) { o.ask(s.raw, t('Defecto campimétrico negado: confirma los campos visuales', 'Field defect denied: confirm the visual fields'), [{ label: t('Campos normales', 'Full fields'), patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'full' }] }]); return true }
  if (hemi || quad) {
    const pattern = hemi ? 'homonymous_hemianopia' : /superior/.test(quad![0]) ? 'homonymous_superior_quadrantanopia' : 'homonymous_inferior_quadrantanopia'
    const hf = si.sides?.length === 1 ? si.sides[0] : undefined
    if (hf) { o.add('/cranial_nerves/II/visual_fields/pattern', pattern, s.raw); o.add('/cranial_nerves/II/visual_fields/hemifield', hf, s.raw) }
    else o.ask(s.raw, t('Defecto homónimo: ¿qué hemicampo?', 'Homonymous defect: which hemifield?'),
      (['R', 'L'] as const).map((h) => ({ label: h === 'R' ? t('Hemicampo derecho', 'Right hemifield') : t('Hemicampo izquierdo', 'Left hemifield'), patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: pattern }, { ptr: '/cranial_nerves/II/visual_fields/hemifield', v: h }] })))
    return true
  }
  if (hh) {
    const hf: Side | undefined = hh[1] === 'D' ? 'R' : hh[1] === 'I' ? 'L' : si.sides?.length === 1 ? si.sides[0] : undefined
    const visual = /\b(campo|visual|occipital|macular|ii)\b/.test(s.low)
    const opts: PendingOption[] = (hf ? [hf] : (['R', 'L'] as Side[])).map((h) => ({
      label: t(`Hemianopsia homónima, hemicampo ${h === 'R' ? 'derecho' : 'izquierdo'}`, `Homonymous hemianopia, ${h === 'R' ? 'right' : 'left'} hemifield`),
      patch: [{ ptr: '/cranial_nerves/II/visual_fields/pattern', v: 'homonymous_hemianopia' }, { ptr: '/cranial_nerves/II/visual_fields/hemifield', v: h }],
    }))
    // Level A: never resolved automatically; context only orders (hemianopia first if visual cues).
    o.ask(s.raw, t('«HH»: ¿hemianopsia homónima o hemihipoestesia? Si es hemihipoestesia, regístrala en Sensibilidad.', '“HH”: homonymous hemianopia or hemihypoaesthesia? If the latter, record it under Sensation.'), visual ? opts : opts, meanings('HH'))
    return true
  }
  return false
}

const RANGE_STRENGTH = /\b([0-5])\s*-\s*([0-5])\b(?!\s*\/)|\b[0-5]\/5\s*-\s*[0-5]\/5\b/
function mrcGrade(low: string): { v?: string; bad?: string } | undefined {
  const m = low.match(/\b([0-5])\s*([+-])?\s*\/\s*5\b/) ?? low.match(/\bm([0-5])([+-])?(?![a-z0-9])/) ??
    low.match(/\b(?:fuerza|fza|balance muscular|bm|fm|mrc|strength|power)\s*(?:de\s*|:\s*)?([0-5])\s*([+-])?(?!\s*\/\s*4)(?![0-9])/)
  if (!m) return undefined
  const v = m[1] + (m[2] ?? '')
  return (MRC as readonly string[]).includes(v) ? { v } : { bad: v }
}
const strength: Rule = (s, si, o) => {
  const low = s.low
  const topic = /\b(fuerza|fza|balance muscular|mrc|strength|power|bm|fm)\b|\b[0-5][+-]?\/5\b|\bm[0-5][+-]?\b/.test(low)
  const plegia = /\b(hemi|para|tetra|cuadri|mono)?(plejia|pleji\w*|plegia)\b/.test(low)
  const paresis = /\b(hemi|para|tetra|cuadri|mono)?(paresia|paresis)\b|\bhmp\b|\bfaciobraquiocrural\b/.test(low)
  if (!topic && !plegia && !paresis) return false
  if ((plegia || paresis) && negatedBefore(low, /\b\w*(plejia|plegia|paresia|paresis)\b/)) { o.ask(s.raw, t('Paresia negada: no se registra ningún grado automáticamente', 'Weakness denied: no grade is recorded automatically'), []); return true }
  if (RANGE_STRENGTH.test(low) && topic) { o.ask(s.raw, t('Fuerza expresada como rango: indica el grado en el formulario', 'Strength given as a range: record the grade in the form'), []); return true }
  const g = mrcGrade(low)
  const muscles = MUSCLE_LEX.filter(([re]) => re.test(low)).map(([, id]) => id)
  // biceps/triceps inside "triceps sural" is not the arm muscle
  const ms = [...new Set(muscles)].filter((id) => !(id === 'elbow_extension' && /triceps sural/.test(low)))
  if (si.ambiguousMII) { o.ask(s.raw, t('«MII»: ¿miembro inferior izquierdo o ambos miembros inferiores?', '“MII”: left lower limb or both lower limbs?'), [], meanings('MII')); return true }
  if (g?.bad) { o.ask(s.raw, t(`Grado de fuerza «${g.bad}» no válido: revísalo`, `Strength grade “${g.bad}” is not valid: please check`), []); return true }
  const limbIds = si.limb === 'upper' ? UPPER_DEFAULT : si.limb === 'lower' ? LOWER_DEFAULT : undefined
  if (plegia && !g) {
    if (limbIds && si.sides) {
      o.ask(s.raw, t('Plejía: ¿registrar fuerza 0/5 en los grupos visibles del miembro?', 'Plegia: record strength 0/5 for the visible muscle groups of the limb?'),
        [{ label: t(`Fuerza 0/5 en ${si.limb === 'upper' ? 'miembro superior' : 'miembro inferior'} (${sideTxt(si.sides).es})`, `Strength 0/5 in ${si.limb} limb (${sideTxt(si.sides).en})`), patch: si.sides.flatMap((sd) => limbIds.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '0' }))) }])
    } else o.ask(s.raw, t('Plejía: indica los grupos musculares en el formulario (fuerza 0/5)', 'Plegia: record the muscle groups in the form (strength 0/5)'), [], meanings('Paresia / plejía'))
    return true
  }
  if (!g) {
    if (paresis) {
      const side = si.sides ? ` (${sideTxt(si.sides).es})` : ''
      o.ask(s.raw, t(`Paresia${side}: indica los grupos y el grado de fuerza (0–5) en el formulario`, `Weakness${si.sides ? ` (${sideTxt(si.sides).en})` : ''}: record the groups and strength grade (0–5) in the form`), [], meanings('HMP') ?? meanings('Paresia / plejía'))
      return true
    }
    if (/\b(conservad|normal|5\/5)/.test(low) && (limbIds || /\bglobal|4 (extremidades|miembros)|cuatro miembros\b/.test(low))) {
      const ids = limbIds ?? [...UPPER_DEFAULT, ...LOWER_DEFAULT]
      const sides = si.sides ?? ['R', 'L']
      o.ask(s.raw, t('Fuerza normal: ¿registrar fuerza 5/5 en los grupos visibles?', 'Normal strength: record strength 5/5 for the visible groups?'),
        [{ label: t('Fuerza 5/5 en los grupos visibles', 'Strength 5/5 for the visible groups'), patch: sides.flatMap((sd) => ids.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '5' }))) }])
      return true
    }
    return false
  }
  const v = g.v!
  // «2/5 con inversión normal, eversión débil»: a muscle with its own word does not take the grade; a weak one without grade is left unread.
  const own = (id: string, word: RegExp) => MUSCLE_LEX.some(([re, m]) => m === id && new RegExp(`(?:${re.source})[^,;/0-9]{0,12}?${word.source}`).test(low))
  const normal = ms.filter((id) => own(id, /\b(?:normal|conservad[oa]s?)\b/)), vague = ms.filter((id) => !normal.includes(id) && own(id, /\b(?:debil(?:es)?|disminuid[oa]s?)\b/))
  if (normal.length + vague.length && ms.length) {
    const graded = ms.filter((id) => !normal.includes(id) && !vague.includes(id))
    if (normal.length) o.sided((sd) => normal.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '5' })), si, s.raw, t('Fuerza normal', 'Normal strength'))
    if (graded.length) o.sided((sd) => graded.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v })), si, s.raw, t(`Fuerza ${v}`, `Strength ${v}`))
    if (vague.length) o.ask(s.raw, t('Debilidad sin grado: indica la fuerza (0–5) en el formulario', 'Weakness without a grade: record the strength (0–5) in the form'), [])
    return true
  }
  if (ms.length) {
    o.sided((sd) => ms.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v })), si, s.raw, t(`Fuerza ${v}`, `Strength ${v}`))
    return true
  }
  if (limbIds) {
    const sides = si.sides ?? ['R', 'L']
    o.ask(s.raw, t(`Fuerza ${v} en el miembro: ¿en qué grupos? (no se reparte sola)`, `Strength ${v} in the limb: which groups? (never spread automatically)`),
      [{ label: t(`Fuerza ${v}/5 en los grupos visibles del ${si.limb === 'upper' ? 'miembro superior' : 'miembro inferior'} (${sideTxt(sides).es})`, `Strength ${v}/5 for the visible ${si.limb} limb groups (${sideTxt(sides).en})`), patch: sides.flatMap((sd) => limbIds.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v }))) }])
    return true
  }
  o.ask(s.raw, t(`Fuerza ${v}: falta el grupo muscular`, `Strength ${v}: muscle group missing`), [])
  return true
}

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
const reflexes: Rule = (s, si, o) => {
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

const plantar: Rule = (s, si, o) => {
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

const pyramidal: Rule = (s, si, o) => {
  let hit = false
  for (const [re, id] of [[/\bhoffman+\b/, 'hoffmann'], [/\bchaddock\b/, 'chaddock'], [/\boppenheim\b/, 'oppenheim'], [/\bgordon\b/, 'gordon'], [/\brossolimo\b/, 'rossolimo'], [/\bschaeffer\b/, 'schaeffer']] as [RegExp, string][]) {
    if (!re.test(s.low)) continue
    const v = NEG.test(s.low) ? 'absent' : 'present'
    o.sided((sd) => [{ ptr: `/reflexes/pyramidal_signs/${id}/${sd}`, v }], si, s.raw, t(id[0].toUpperCase() + id.slice(1), id[0].toUpperCase() + id.slice(1)))
    hit = true
  }
  return hit
}

const clonus: Rule = (s, si, o) => {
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

const romberg: Rule = (s, _si, o) => {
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

const coordination: Rule = (s, si, o) => {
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

const gait: Rule = (s, si, o) => {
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

const meningeal: Rule = (s, _si, o) => {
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

const speech: Rule = (s, _si, o) => {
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

/** Body areas in dictation (ALG-F-14). «Brazo» and «pierna» in clinical speech mean the whole limb unless the text also names its parts. */
const AREA_LEX: [RegExp, string][] = [
  [/\b(peri(bucal|oral)|alrededor de la boca|perioral|around the mouth)\b/, 'perioral'], [/\b(hemicara|cara|face)\b/, 'face'], [/\b(hombros?|shoulders?)\b/, 'shoulder'],
  [/\b(antebrazos?|forearms?)\b/, 'forearm'], [/\b(dedos? de las? manos?|dedos|fingers?)\b/, 'fingers'], [/\b(manos?|hands?)\b/, 'hand'], [/\b(torax|pecho|chest)\b/, 'chest'],
  [/\b(abdomen|barriga)\b/, 'abdomen'], [/\b(muslos?|thighs?)\b/, 'thigh'], [/\b(pies?|foot|feet)\b/, 'foot'], [/\b(perine|periné|perineum|genitales)\b/, 'perineum'],
]
export const areasIn = (low: string): string[] => {
  const s = low.replace(/\bdedos? (de los? pies?|gordo)\b/g, 'pie').replace(/\b(dorso|palma|planta) de(l| la) /g, '')
  const out = AREA_LEX.filter(([re]) => re.test(s)).map(([, a]) => a)
  const whole = (re: RegExp, parts: string[], all: string[]) => { if (re.test(s)) out.push(...(parts.some((p) => out.includes(p)) ? all.slice(0, 1) : all)) }
  whole(/\b(brazos?|arms?|miembros? superior(es)?|extremidad(es)? superior(es)?|mss|msd|msi)\b/, ['forearm', 'hand', 'fingers', 'shoulder'], ['arm', 'forearm', 'hand'])
  whole(/\b(piernas?|legs?|miembros? inferior(es)?|extremidad(es)? inferior(es)?|mmii|mid|mii)\b/, ['thigh', 'foot'], ['leg', 'thigh', 'foot'])
  return [...new Set(out)]
}
const DERM = /\b([CTLSD])\s?(\d{1,2})\b/g
const sensory: Rule = (s, si, o) => {
  const low = s.low
  if (negatedBefore(low, /\b(hemihipoestesi|hemianestesi|hipoestesi|anestesi|parestesi|hiperestesi|nivel sensitivo|alteracion(es)? (de la )?sensibilidad|deficit sensitivo)/)) {
    o.ask(s.raw, t('Alteración sensitiva negada: revisa el apartado de sensibilidad', 'Sensory change denied: check the sensation section'), [])
    return true
  }
  if (/\bhemihipoestesi\w*|\bhemianestesi\w*|\bhemihypo?esthesi\w*/.test(low)) {
    const value = /anestesi/.test(low) ? 'anesthesia' : 'hypo'
    const sides = si.sides?.length === 1 ? si.sides[0] : undefined
    const mods = MOD_LEX.filter(([re]) => re.test(low)).flatMap(([, m]) => m)
    const modOpts = mods.length ? [mods] : [['pain_temp', 'light_touch'], ['pain_temp', 'light_touch', 'vibration', 'proprioception']]
    const opts = (sides ? [sides] : (['R', 'L'] as Side[])).flatMap((sd) => modOpts.map((ms) => ({
      label: t(`Hemicorporal ${sd === 'R' ? 'derecha' : 'izquierda'} · ${ms.length === 4 ? 'todas las modalidades' : ms.length === 2 && ms.includes('light_touch') ? 'táctil y termoalgésica' : ms.join(', ')}`,
        `${sd === 'R' ? 'Right' : 'Left'} hemibody · ${ms.length === 4 ? 'all modalities' : ms.length === 2 && ms.includes('light_touch') ? 'touch and pain/temperature' : ms.join(', ')}`),
      patch: [{ ptr: '/sensory/patterns/hemibody/side', v: sd }, { ptr: '/sensory/patterns/hemibody/modalities', v: ms }, { ptr: '/sensory/patterns/hemibody/value', v: value }],
    })))
    o.ask(s.raw, t('Hemihipoestesia: confirma el lado y las modalidades', 'Hemisensory loss: confirm the side and modalities'), opts)
    return true
  }
  const sensWord = /\bsensibilidad\b|\bsensitiv\w*|\bsensation\b|\bsensory\b|\bhipoestesi\w*|\bhipoest\b|\bhipoalgesi\w*|\banestesi\w*|\banalgesi\w*|\bhiperestesi\w*|\bhypo?esthesi\w*|\bhypalgesi\w*|\bparestesi\w*|\bnivel sensitivo\b|\bsensory level\b/.test(low)
  if (!sensWord) return false
  const mods = [...new Set(MOD_LEX.filter(([re]) => re.test(low)).flatMap(([, m]) => m))]
  // Sensory level ("nivel sensitivo T10"): convention varies → ask modality; convention defaults to ASIA in the form.
  const lvl = low.match(/\b(nivel sensitivo|sensory level)\s*(?:en\s*|at\s*)?([ctlsd])\s?(\d{1,2})\b/)
  if (lvl) {
    const seg = `${lvl[2] === 'd' ? 'T' : lvl[2].toUpperCase()}${lvl[3]}`
    const sides: Side[] = si.sides ?? ['R', 'L']
    const modOpts = mods.length ? mods : ['pain_temp', 'light_touch', 'vibration', 'proprioception']
    o.ask(s.raw, t(`Nivel sensitivo ${seg}: ¿de qué modalidad? (revisa también la convención del nivel)`, `Sensory level ${seg}: which modality? (also check the level convention)`),
      modOpts.map((m) => ({ patch: sides.map((sd) => ({ ptr: `/sensory/level/${m}/${sd}`, v: seg })) })))
    return true
  }
  if (/\b(conservad\w*|normal(es)?|sin alteraciones|intact)\b/.test(low) && !/\b(hipo|anest|hiper|parest|alterad)/.test(low)) {
    const ms = mods.length ? mods : ['pain_temp', 'light_touch', 'vibration', 'proprioception']
    o.ask(s.raw, t('Sensibilidad conservada: ¿registrarla como normal en el resumen?', 'Sensation intact: record it as normal in the summary?'),
      [{ label: t(`Normal: ${ms.length === 4 ? 'las 4 modalidades' : ms.map((m) => m).join(', ')}`, `Normal: ${ms.length === 4 ? 'all 4 modalities' : ms.join(', ')}`), patch: ms.map((m) => ({ ptr: `/sensory/overall/${m}`, v: 'normal' })) }])
    return true
  }
  const value = /\b(anestesi\w*|analgesi\w*)\b/.test(low) ? 'anesthesia' : /\b(hiperestesi\w*|hiperalgesi\w*|hyperesthesi\w*)\b/.test(low) ? 'hyper' : /\b(hipo\w*|hypo\w*|disminuid\w*|reduced)\b/.test(low) ? 'hypo' : undefined
  const derms = [...s.fold.matchAll(DERM)].map((m) => `${m[1] === 'D' ? 'T' : m[1]}${m[2]}`).filter((d) => /^(C[2-8]|T([1-9]|1[0-2])|L[1-5]|S[1-5])$/.test(d))
  const areas = derms.length || /\bn\.|\bnervio\b|\bnerve\b|\bdermatom/.test(low) ? [] : areasIn(low)
  if (value && areas.length) {
    const modSets = mods.length ? [mods] : [['light_touch'], ['pain_temp'], ['pain_temp', 'light_touch']]
    const both = /\bambas?\b|\bambos\b|\bbilateral\w*|\bboth\b/.test(low)
    const sides: Side[] | undefined = si.sides ?? (both ? ['R', 'L'] : undefined)
    const patch = (ms: string[], ss: Side[]) => ss.flatMap((sd) => ms.flatMap((m) => areas.map((a) => ({ ptr: `/sensory/areas/${m}/${a}/${sd}`, v: value }))))
    if (mods.length && sides) { patch(mods, sides).forEach((x) => o.add(x.ptr, x.v, s.raw)); return true }
    const sideSets: Side[][] = sides ? [sides] : [['R'], ['L'], ['R', 'L']]
    o.ask(s.raw, t('Alteración sensitiva por zonas: confirma modalidad y lado', 'Sensory change by body area: confirm modality and side'),
      modSets.flatMap((ms) => sideSets.map((ss) => ({ patch: patch(ms, ss) }))))
    return true
  }
  if (!value || !derms.length) {
    o.ask(s.raw, t('Alteración sensitiva: indica modalidad, territorio y lado en el formulario', 'Sensory change: record modality, territory and side in the form'), [], meanings('Sens'))
    return true
  }
  const modSets = mods.length ? [mods] : [['pain_temp'], ['light_touch'], ['pain_temp', 'light_touch']]
  const sideSets: Side[][] = si.sides ? [si.sides] : [['R'], ['L'], ['R', 'L']]
  if (mods.length && si.sides) { si.sides.forEach((sd) => mods.forEach((m) => derms.forEach((d) => o.add(`/sensory/regions/${m}/${d}/${sd}`, value, s.raw)))); return true }
  o.ask(s.raw, t('Alteración sensitiva: confirma modalidad y lado', 'Sensory change: confirm modality and side'),
    modSets.flatMap((ms) => sideSets.map((ss) => ({ patch: ss.flatMap((sd) => ms.flatMap((m) => derms.map((d) => ({ ptr: `/sensory/regions/${m}/${d}/${sd}`, v: value })))) }))))
  return true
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
const ambiguous: Rule = (s, _si, o) => {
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

const RULES: Rule[] = [orientation, gcs, nihss, pupils, eom, cranialGlobal, facial, fields, plantar, pyramidal, clonus, reflexes, strength, romberg, coordination, gait, meningeal, speech, sensory]

// Topic words used to decide whether a comma-separated piece starts a new clause or continues the previous one.
const TOPIC = /\b(fuerza|fza|balance|mrc|strength|power|rots?|dtrs?|reflej\w*|reflex\w*|rcp|plantar\w*|babinsk\w*|hoffman+|chaddock|clon\w*|romberg|dedo|talon|dismetri\w*|marcha|gait|tandem|rigidez|kernig|brudzinsk\w*|disartri\w*|afasi\w*|sensibilidad|hipoestesi\w*|nivel|pupilas|picnr|perrla|moe|eomi|nista\w*|ptosis|pares|ppcc|pc|glasgow|gcs|nihss|o&a|a&o|coc|facial|pfc|pfp|campos|hemianop\w*|hh[di]?|lasegue|bragard|spurling|tinel|phalen|froment|lhermitte|hallpike|temblor|bradicinesia|corea|atetosis|distonia|mioclonias?|asterixis|cefalea|mmse|moca|rinne|weber|hipoacusi\w*|cofosis|audicion|tinnitus|acufeno\w*|diplopi\w*|ino|fo|av)\b|\b[0-5][+-]?\/5\b/

const touched = (o: Out) => [...o.findings.map((f) => f.ptr), ...o.pending.flatMap((q) => q.options.flatMap((x) => x.patch.map((p) => p.ptr)))]
const template = (ptr: string) => ptr.replace(/\/(L|R)(?=\/|$)/, '/{S}')
const merge = (into: Out, from: Out) => { into.findings.push(...from.findings); into.pending.push(...from.pending) }

/** Order: catalog-only fields → clinical shorthand rules → catalog fallback → ambiguous abbreviations. */
/** Safety net for every rule: a denied clause can never write an abnormal value on its own. */
function guardDenial(seg: Seg, out: Out) {
  if (!deniesClause(seg.low)) return
  const denied: Finding[] = []
  out.findings = out.findings.filter((f) => {
    const fl = lookupLeaf(f.ptr)?.ref.field
    const state = fl ? valueState(fl, f.v) : undefined
    if (state !== 'mild' && state !== 'severe') return true
    denied.push(f); return false
  })
  if (!denied.length) return
  const normals = denied.flatMap((f) => { const n = lookupLeaf(f.ptr)?.ref.field.normal; return n === undefined ? [] : [{ ptr: f.ptr, v: n }] })
  out.ask(seg.raw, t('Frase negada: confirma qué quieres registrar', 'Negated sentence: confirm what to record'), [
    ...(normals.length === denied.length ? [{ patch: normals }] : []),
    { patch: denied.map((f) => ({ ptr: f.ptr, v: f.v })) },
  ])
}

function parseClause(clause: Seg, o: Out): boolean {
  const own = new Out()
  const hit = parseWithAlert(clause, own)
  guardDenial(clause, own)
  merge(o, own)
  return hit
}
function parseWithAlert(seg: Seg, o: Out): boolean {
  const alert = ALERT.test(seg.low) && !/\bno (esta )?(alerta|consciente|vigil)/.test(seg.low)
  if (alert) o.add('/mental_status/consciousness', 'alert', seg.raw)
  return parseRest(seg, o) || alert
}
function parseRest(seg: Seg, o: Out): boolean {
  const special = new Out()
  if (specialRules(seg.raw, seg.low, special)) { merge(o, special); return true }
  const si = sideInfo(seg)
  const hand = new Out()
  let handHit = false
  for (const r of RULES) handHit = r(seg, si, hand) || handHit
  const cat = new Out()
  const guess = probe(seg.low)
  const catHit = !!guess && catalogRule(seg.raw, seg.low, cat)
  if (catHit) {
    const selectable = touched(hand)
    // The catalog wins when the shorthand rules found nothing selectable, or when the clause names (with two or more
    // words) a form field that they did not touch at all («reflejo corneal» is not a tendon reflex).
    if (!handHit || !selectable.length || (guess!.words >= 2 && !selectable.some((p) => template(p) === guess!.ptr))) { merge(o, cat); return true }
  }
  if (handHit) { merge(o, hand); return true }
  if (ambiguous(seg, si, o)) return true
  return false
}


// ---------- «incluye / respeta la cara» ----------
const FACE_INCLUDES = /\b(?:que )?(?:incluye|incluyendo|incluida|afecta|afectando|con afectacion de)(?: a)? la cara\b/
const FACE_SPARES = /\b(?:que )?(?:respeta|respetando|sin afectar|no afecta|sin afectacion de)(?: a)? la cara\b/
function faceModifier(text: string): { text: string; mode?: 'includes' | 'spares'; raw: string } {
  const low = stripAccents(text).toLowerCase()
  if (low.length !== text.length) return { text, raw: '' }
  const inc = low.match(FACE_INCLUDES), sp = inc ? null : low.match(FACE_SPARES)
  const m = inc ?? sp
  if (!m) return { text, raw: '' }
  const cut = text.slice(0, m.index) + ' ' + text.slice(m.index! + m[0].length)
  return { text: cut.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, ''), mode: inc ? 'includes' : 'spares', raw: text.slice(m.index!, m.index! + m[0].length) }
}
const HEMIBODY_SIDE = '/sensory/patterns/hemibody/side'
const MOTOR_SIDE = /^\/motor\/groups\/[^/]+\/(R|L)$/
/** Hemibody pattern: «incluye la cara» = includes_face true, «respeta la cara» = false. Hemiparesis: «incluye la cara» adds the central facial palsy (to confirm). */
function applyFace(o: Out, f0: number, p0: number, mode: 'includes' | 'spares', raw: string): boolean {
  let done = false
  const facePatches = (sd: Side): Patch[] => [{ ptr: `/cranial_nerves/VII/lower_face/${sd}`, v: 'weak' }, { ptr: `/cranial_nerves/VII/forehead/${sd}`, v: 'normal' }, { ptr: `/cranial_nerves/VII/eye_closure/${sd}`, v: 'normal' }]
  const extra = (ptrs: { ptr: string; v: Value }[]): Patch[] => {
    const hemi = ptrs.some((x) => x.ptr === HEMIBODY_SIDE)
    const motor = ptrs.map((x) => x.ptr.match(MOTOR_SIDE)?.[1] as Side | undefined).find(Boolean)
    if (hemi) return [{ ptr: '/sensory/patterns/hemibody/includes_face', v: mode === 'includes' }]
    if (motor && mode === 'includes') return facePatches(motor)
    return []
  }
  const fNew = o.findings.slice(f0)
  const fExtra = extra(fNew)
  if (fExtra.length) { fExtra.forEach((x) => o.findings.push({ ...x, raw })); done = true }
  for (const q of o.pending.slice(p0)) for (const opt of q.options) {
    const add = extra(opt.patch)
    if (add.length) { opt.patch.push(...add); done = true }
  }
  return done
}

/** Parses free text into proposed findings and questions. Pure and deterministic. */
const readingOf = (raw: string) => {
  const o = new Out()
  const fold = stripAccents(raw)
  const hit = parseClause({ raw, fold, low: fold.toLowerCase() }, o)
  return { hit, key: JSON.stringify([o.findings.map((f) => [f.ptr, f.v]), o.pending.map((q) => q.options.map((x) => x.patch))]), empty: !o.findings.length && !o.pending.length }
}

/** Words after the last thing the rules understood. Nothing said may vanish: such a tail is listed as unread. */
export function unreadTail(raw: string): string | null {
  const words = raw.split(/\s+/).filter(Boolean)
  if (words.length < 6) return null
  const whole = readingOf(raw)
  if (whole.empty) return null
  for (let n = 2; n <= words.length - 4; n++) {
    if (readingOf(words.slice(0, n).join(' ')).key !== whole.key) continue
    // Skip the words that still belong to the read part (sides, values, units) before judging the rest.
    let from = n
    while (from < words.length && TAIL_FILLER.test(stripAccents(words[from]).toLowerCase().replace(/[.,;:]/g, ''))) from++
    const tail = words.slice(from)
    return tail.length >= 4 && tail.filter((w) => w.length > 3).length >= 2 && readingOf(tail.join(' ')).empty ? tail.join(' ') : null
  }
  return null
}
/** One rule may win a clause that says two things («afasia de Broca y desviación de la mirada a la izquierda»): each part is read
 *  again on its own, and what belongs to a chapter of the exam that the clause left untouched is added. */
function recoverDropped(seg: Seg, o: Out, f0: number, p0: number) {
  if (deniesClause(seg.low)) return
  const chapter = (p: string) => p.split('/').slice(1, 3).join('/')
  const got = new Out(); got.findings = o.findings.slice(f0); got.pending = o.pending.slice(p0)
  const seen = new Set(touched(got).map(chapter))
  const parts = seg.raw.split(/,|\s+(?:y|e|con)\s+/i).map((x) => x.trim()).filter((x) => x && x !== seg.raw)
  for (const raw of parts) {
    const fold = stripAccents(raw), own = new Out()
    if (!parseClause({ raw, fold, low: fold.toLowerCase() }, own)) continue
    const fresh = (p: { ptr: string }) => !seen.has(chapter(p.ptr))
    const add = own.findings.filter(fresh)
    o.findings.push(...add)
    o.pending.push(...own.pending.filter((q) => q.options.length > 0 && q.options.every((x) => x.patch.every(fresh))))
  }
}
/** «pie caído derecho 2/5», «hemiparesia derecha 3/5»: the phrase gives the muscles and asks for the grade, the number gives the grade
 *  and asks for the muscles. In one sentence with exactly one of each, they answer each other. */
function gradeSaid(o: Out, p0: number) {
  const ps = o.pending.slice(p0)
  const muscles = ps.filter((q) => q.options.some((x) => x.patch.length) && q.options.every((x) => x.patch.every((f) => f.ptr.startsWith('/motor/groups/')) && new Set(x.patch.map((f) => f.v)).size <= 1))   // «weak, ungraded» has an empty patch
  const grades = ps.filter((q) => !q.options.length && /^Fuerza \d[+-]?: /.test(q.question.es))
  // Two grades in the number's own words («3/5 y 2/5») are two muscles: the question stays.
  if (muscles.length !== 1 || grades.length !== 1 || (grades[0].raw.match(/\d[+-]?\s*\/\s*5/g) ?? []).length !== 1) return
  const v = /^Fuerza (\d[+-]?)/.exec(grades[0].question.es)![1]
  const opt = muscles[0].options.find((x) => x.patch.length > 0 && x.patch.every((f) => f.v === v))
  if (!opt) return
  o.findings.push(...opt.patch.map((f) => ({ ...f, raw: muscles[0].raw })))
  o.pending = o.pending.filter((q) => q !== muscles[0] && q !== grades[0])
}
const TAIL_FILLER = /^(?:y|e|o|de|del|en|el|la|los|las|a|al|con|derech[oa]s?|izquierd[oa]s?|bilateral(?:es|mente)?|lado|ambos|ambas|normal(?:es)?|presentes?|ausentes?|positiv[oa]s?|negativ[oa]s?)$/

export function parseText(typed: string): ParseOutput {
  const text = typed.normalize('NFC')   // iOS and macOS may hand decomposed accents
  const o = new Out()
  const unparsed: string[] = []
  const unresolved: string[] = []
  const fixed = correctText(text)
  for (const sentence of segments(fixed.text)) {
    const f0 = o.findings.length, p0 = o.pending.length
    // Dictionary pass (colloquial phrases, eponyms, syndromes): what it reads is proposed, the rest goes to the rules.
    const ears = hearingPass(sentence.raw)
    o.findings.push(...ears.findings); o.pending.push(...ears.pending); unparsed.push(...ears.unread)
    if (!ears.rest.trim()) continue
    const lex = lexiconPass(ears.rest, (full, a, b) => readingOf(full).key !== readingOf(full.slice(0, a) + ' ' + full.slice(b)).key)
    o.findings.push(...lex.findings); o.pending.push(...lex.pending)
    // «incluye / respeta la cara» belongs to the hemibody or hemiparesis pattern of this sentence, not to the rules.
    const face = faceModifier(lex.rest)
    // Commas: a piece without its own topic continues the previous one ("bíceps, tríceps y deltoides derechos 4/5").
    const pieces: string[] = []
    for (const piece of face.text.split(/,(?!\s*\d\s*\/)/)) {
      const low = stripAccents(piece).toLowerCase()
      if (pieces.length && !TOPIC.test(low)) pieces[pieces.length - 1] += ',' + piece
      else pieces.push(piece.trim())
    }
    for (const raw of pieces.flatMap(splitDictation)) {
      const fold = stripAccents(raw)
      const seg: Seg = { raw: raw.trim(), fold, low: fold.toLowerCase() }
      if (!seg.raw) continue
      const f1 = o.findings.length, p1 = o.pending.length
      const hit = parseClause(seg, o) || termRule(seg, o)
      if (!hit && /[a-z]{3,}/i.test(seg.raw)) { unparsed.push(seg.raw); unresolved.push(seg.raw) }
      else {
        recoverDropped(seg, o, f1, p1)
        const tail = unreadTail(seg.raw)
        // A tail of a denied sentence is shown but not sent to the model: on its own it would lose the «no».
        if (tail) { unparsed.push(tail); if (!deniesClause(seg.low)) unresolved.push(tail) }
      }
    }
    gradeSaid(o, p0)
    if (face.mode && !applyFace(o, f0, p0, face.mode, face.raw)) { unparsed.push(face.raw); unresolved.push(face.raw) }
  }
  for (const q of o.pending) if (!q.options.length && !TERM_NOTES.has(q) && !unresolved.includes(q.raw)) unresolved.push(q.raw)
  // De-duplicate identical findings (same pointer, same value).
  const seen = new Set<string>()
  const findings = o.findings.filter((f) => { const k = `${f.ptr}=${JSON.stringify(f.v)}`; if (seen.has(k)) return false; seen.add(k); return true })
  // Same pointer with different values inside one text → ask instead of choosing.
  const byPtr = new Map<string, Finding[]>()
  findings.forEach((f) => byPtr.set(f.ptr, [...(byPtr.get(f.ptr) ?? []), f]))
  const out: Finding[] = []
  for (const [ptr, fs] of byPtr) {
    if (fs.length === 1) out.push(fs[0])
    else o.ask(fs.map((f) => f.raw).join(' / '), t('El texto da dos valores distintos: elige uno', 'The text gives two different values: choose one'), fs.map((f) => ({ patch: [{ ptr, v: f.v }] })))
  }
  return { findings: out, pending: o.pending, unparsed, corrections: fixed.corrections, unresolved }
}
