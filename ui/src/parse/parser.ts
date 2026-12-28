// Deterministic extraction of exam findings from free text (dictation or typed notes).
// Dictionary + rules only (docs/abbreviations-draft.json v0.2, docs/medical-review.md §A–§C). No LLM, no guessing:
//  - everything extracted is proposed as "sin confirmar";
//  - level-A ambiguities are never auto-resolved; level-B context rules only ORDER the options (never preselect);
//  - missing side / grade / scope → a question for the doctor.
import { lookupLeaf } from '../catalog/catalog'
import type { Txt, Value } from '../catalog/types'
import { t } from '../catalog/values'
import { valueState } from '../model/format'
import type { Patch, PendingOption } from '../model/types'
import { segments, stripAccents, type Seg } from './normalize'
import { ALERT, catalogRule, probe, specialRules } from './catalogRules'
import { correctText } from './correct'
import { deniesClause } from './negation'
import { splitDictation } from './split'
import { lexiconPass } from './lexicon'
import { hearingPass } from './hearing'
import lexiconData from './lexicon-data.json'
import { NEG, SIDE_OPTS, sideTxt, sideInfo, Out, type Rule, type Side, type Finding, type ParseOutput, type Question } from './rules/shared'
import { orientation, gcs, nihss, speech } from './rules/mental'
import { pupils, eom, cranialGlobal, facial, fields } from './rules/cranial'
import { strength } from './rules/motor'
import { plantar, pyramidal, clonus, reflexes } from './rules/reflexes'
import { romberg, coordination, gait } from './rules/coordination'
import { sensory } from './rules/sensory'
import { meningeal, ambiguous } from './rules/other'

export type { Side, SideInfo, Finding, Question, ParseOutput } from './rules/shared'
export { areasIn } from './rules/sensory'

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

// ---------- rules (rules/<section>.ts) ----------
// The order matters: every rule reads every clause and later ones may refine what earlier ones wrote.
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
