// "Normal by default": the systems the doctor usually examines start as explicit normal values.
// Honest by construction: what the form shows is exactly what is sent (an entry = a value sent to the
// engine; no entry = not examined, omitted). One tap per section turns it into "No explorado".
import { FIELDS, isSided, leafPtr, leavesOf, lookupLeaf, MODALITIES, SECTIONS } from '../catalog/catalog'
import type { Field, Locale, Section, Txt, Value } from '../catalog/types'
import { isSign } from '../catalog/notes'
import { signAbnormal } from '../../../algo/src/index.ts'
import { ux, type UxKey } from '../i18n/ux'
import { fieldName, valueState, valueText } from './format'
import type { Entry, ExamState, Patch } from './types'
import { emptyState } from './types'

/** Sections that start as "Normal" (VP brief). Gait left the list: every gait field is in NOT_BY_DEFAULT. */
export const DEFAULT_SECTIONS = ['cranial', 'motor', 'sensory', 'reflexes', 'coordination'] as const
export const isDefaultSection = (id: string) => (DEFAULT_SECTIONS as readonly string[]).includes(id)

/** Not normal by default (MedBot/VP): not part of a routine bedside exam, so they start as «No explorado».
 *  Catalog pointer templates; a trailing '/' excludes every field under that prefix. */
export const NOT_BY_DEFAULT: readonly string[] = [
  '/cranial_nerves/II/fundus/{S}',            // fondo de ojo
  '/cranial_nerves/II/visual_fields/',        // campos visuales (patrón, hemicampo, ojo)
  '/reflexes/plantar/',                       // cutáneo-plantar / Babinski
  '/reflexes/clonus/',                        // clonus
  '/sensory/overall/proprioception',          // propiocepción
  '/sensory/overall/vibration',               // vibración
  '/sensory/level/',                          // nivel sensitivo (and its convention)
  '/sensory/level_convention',
  '/sensory/patterns/saddle/',                // silla de montar
  '/sphincters/',                             // esfínteres
  '/gait/',                                   // marcha (patrón, tándem, talones, puntillas, lateropulsión) y Romberg
  '/reflexes/superficial/',                   // abdominales y demás superficiales
  '/reflexes/frontal_release/',               // liberación frontal
]
export const notByDefault = (ptr: string) => NOT_BY_DEFAULT.some((x) => (x.endsWith('/') ? ptr.startsWith(x) : ptr === x))

/** Normal values of the fields visible by default in a section (no "Más", no dependent or conditional fields). */
export function defaultPatches(sectionId: string): Patch[] {
  return FIELDS.filter(({ section, group, field }) =>
    section.id === sectionId && !group.more && group.kind !== 'regions' && !field.more && !notByDefault(field.ptr)
    && field.normal !== undefined && field.control !== 'hidden' && !field.requires && !field.visibleIf)
    .flatMap(({ field }) => (isSided(field) ? [leafPtr(field, 'R'), leafPtr(field, 'L')] : [field.ptr]).map((ptr) => ({ ptr, v: field.normal as Value })))
}

export const defaultEntry = (v: Value): Entry => ({ v, src: 'default', ok: true })

export function defaultEntries(): Record<string, Entry> {
  const out: Record<string, Entry> = {}
  for (const id of DEFAULT_SECTIONS) for (const p of defaultPatches(id)) out[p.ptr] = defaultEntry(p.v)
  return out
}

/** New examination: default systems as explicit normal; the rest not examined. */
export const initialState = (): ExamState => ({ ...emptyState(), entries: reconcile(defaultEntries()) })

export const sectionOf = (ptr: string) => lookupLeaf(ptr)?.ref.section.id

const isAbnormalValue = (fl: Field, v: Value) => { const s = valueState(fl, v); return s === 'mild' || s === 'severe' }

/** A sensory level / region / pattern makes the default "normal" summary of that modality inconsistent:
 *  the default overall value follows the recorded findings. Values the doctor set are never touched. */
export function reconcile(entries: Record<string, Entry>): Record<string, Entry> {
  let out = entries
  for (const m of MODALITIES) {
    const op = `/sensory/overall/${m}`
    const cur = out[op]
    if (!cur || cur.src !== 'default') continue
    const altered = Object.entries(out).some(([p, e]) => {
      if (p.startsWith(`/sensory/level/${m}/`)) return true
      if (p.startsWith(`/sensory/regions/${m}/`)) { const fl = lookupLeaf(p)?.ref.field; return !!fl && isAbnormalValue(fl, e.v) }
      return /^\/sensory\/patterns\/[^/]+\/modalities$/.test(p) && Array.isArray(e.v) && e.v.includes(m)
    })
    const want = altered ? 'abnormal' : 'normal'
    if (cur.v !== want) {
      const { replacedDefault: _drop, ...base } = cur
      out = { ...out, [op]: altered ? { ...base, v: want, replacedDefault: 'normal' } : { ...base, v: want } }
    }
  }
  return out
}

/** Abnormal value that replaces a default normal: remember what it replaced; a normal value forgets it. */
export function withReplace(prev: Entry | undefined, next: Entry, ptr: string): Entry {
  const fl = lookupLeaf(ptr)?.ref.field
  const abnormal = !!fl && isAbnormalValue(fl, next.v)
  const was = prev?.src === 'default' ? prev.v : prev?.replacedDefault
  const { replacedDefault: _drop, ...base } = next
  return abnormal && was !== undefined ? { ...base, replacedDefault: was } : base
}

export interface AbnormalItem { ptr: string; fl: Field; side?: 'L' | 'R'; v: Value; src: Entry['src'] }

/** Abnormal findings (confirmed or proposed) of a section, catalog order. */
export function abnormalItems(entries: Record<string, Entry>, sectionId?: string): AbnormalItem[] {
  const out: AbnormalItem[] = []
  for (const [ptr, e] of Object.entries(entries)) {
    const hit = lookupLeaf(ptr); if (!hit) continue
    if (sectionId && hit.ref.section.id !== sectionId) continue
    if (isAbnormalValue(hit.ref.field, e.v)) out.push({ ptr, fl: hit.ref.field, side: hit.side, v: e.v, src: e.src })
  }
  const order = new Map(FIELDS.map((f, i) => [f.field, i]))
  return out.sort((a, b) => (order.get(a.fl)! - order.get(b.fl)!) || (a.side === 'R' ? -1 : 1))
}

/** Context for the engine: a named field whose value opens notices at most (headache, mood, a normal score) and does not localize. */
const isContext = (ptr: string, v: Value) => isSign(ptr) && !signAbnormal(ptr, v)
/** Abnormal findings the doctor (or voice) marked; derived default summaries and context do not count: they localize nothing. */
export const abnormalCount = (entries: Record<string, Entry>) => abnormalItems(entries).filter((x) => x.src !== 'default' && !isContext(x.ptr, x.v)).length
/** Context the doctor recorded, as phrases for the result. Plain negatives are left out; a score is always worth repeating. */
export const contextPhrases = (entries: Record<string, Entry>, l: Locale): string[] => {
  const mine = Object.entries(entries).filter(([p, e]) => isContext(p, e.v)).map(([p, e]) => ({ p, e, fl: lookupLeaf(p)?.ref.field }))
  const said = Object.fromEntries(mine.filter(({ e, fl }) => fl && fl.control !== 'number' && valueState(fl, e.v) !== 'normal').map(({ p, e }) => [p, e]))
  return [...SECTIONS.flatMap((s) => abnormalPhrases(said, s.id, l)), ...mine.filter(({ fl }) => fl?.control === 'number').map(({ e, fl }) => `${fl!.label[l].replace(/ \(.*/, '')} ${e.v}`)]
}

// ---------- one-line clinical summary ----------
const FEM = new Set(['muñeca', 'cadera', 'rodilla', 'plantar', 'escapular', 'pronación', 'supinación', 'cubital', 'pierna', 'mano', 'cara', 'pupila', 'lengua', 'mandíbula', 'comisura', 'frente', 'visión', 'marcha', 'fuerza', 'sensibilidad'])
function sideWord(label: string, side: 'L' | 'R' | 'both', l: Locale) {
  if (side === 'both') return ux('side.word.both', l)
  const last = label.replace(/\(.*?\)/g, '').trim().split(/\s+/).pop()!.toLowerCase()
  const g = last.endsWith('s') ? 'mp' : FEM.has(last) ? 'f' : 'm'
  return ux(`side.word.${side}.${g}` as UxKey, l)
}
const lowerFirst = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s)

export function findingPhrase(fl: Field, v: Value, side: 'L' | 'R' | 'both' | undefined, l: Locale): string {
  if (fl.control === 'mrc') return ux('mrc.phrase', l, { v: String(v), muscle: lowerFirst(fl.label[l]), side: side ? sideWord(fl.label.es, side, l) : '' }).trim()
  const suffix = side ? ux(`side.suffix.${side}` as UxKey, l) : ''
  return ux('finding.phrase', l, { label: fieldName(fl, l), value: lowerFirst(valueText(fl, v, l)), side: suffix })
}

/** Phrases of a section's abnormal findings; equal values on both sides collapse into one. */
export function abnormalPhrases(entries: Record<string, Entry>, sectionId: string, l: Locale): string[] {
  const items = abnormalItems(entries, sectionId)
  const hasSpecificSensory = items.some((x) => !x.ptr.startsWith('/sensory/overall/'))
  const out: string[] = []
  const done = new Set<string>()
  for (const it of items) {
    if (done.has(it.ptr)) continue
    if (hasSpecificSensory && it.ptr.startsWith('/sensory/overall/')) continue
    let side: 'L' | 'R' | 'both' | undefined = it.side
    if (it.side) {
      const other = leafPtr(it.fl, it.side === 'R' ? 'L' : 'R')
      if (entries[other] && String(entries[other].v) === String(it.v)) { side = 'both'; done.add(other) }
    }
    done.add(it.ptr)
    out.push(findingPhrase(it.fl, it.v, side, l))
  }
  return out
}

export type SectionStatus = 'unexplored' | 'normal' | 'abnormal'
export interface SectionSummary { status: SectionStatus; text: string; phrases: string[]; confirmed: number; byDefault: number }

/** Normal values of a section: set or confirmed by the doctor vs untouched defaults. */
export function normalCounts(sectionId: string, entries: Record<string, Entry>) {
  // Same unit as the section tile (one field, not each side/leaf): doctor-confirmed vs untouched defaults.
  let confirmed = 0, byDefault = 0
  const sec = SECTIONS.find((s) => s.id === sectionId)
  if (!sec) return { confirmed, byDefault }
  for (const g of sec.groups) for (const fl of g.fields) {
    if (fl.control === 'hidden') continue
    const present = leavesOf(fl).filter((p) => entries[p])
    if (!present.length) continue
    if (present.some((p) => valueState(fl, entries[p].v) !== 'normal')) continue
    if (present.every((p) => entries[p].src === 'default')) byDefault++; else confirmed++
  }
  return { confirmed, byDefault }
}
/** «N normales confirmados · M normales sin confirmar» (zero parts omitted). */
export function normalText(c: { confirmed: number; byDefault: number }, l: Locale): string {
  const parts: string[] = []
  if (c.confirmed) parts.push(ux(c.confirmed === 1 ? 'sum.confirmed.one' : 'sum.confirmed.other', l, { count: c.confirmed }))
  if (c.byDefault) parts.push(ux(c.byDefault === 1 ? 'sum.byDefault.one' : 'sum.byDefault.other', l, { count: c.byDefault }))
  return parts.join(' · ') || ux('sec.normal', l)
}
/** Default sections the doctor has not touched at all (only untouched defaults inside). */
export function untouchedSections(entries: Record<string, Entry>): Section[] {
  return SECTIONS.filter((sec) => {
    const es = Object.entries(entries).filter(([p]) => sectionOf(p) === sec.id)
    return es.length > 0 && es.every(([, e]) => e.src === 'default')
  })
}

export function sectionSummary(sec: Section, entries: Record<string, Entry>, l: Locale): SectionSummary {
  const any = Object.keys(entries).some((p) => sectionOf(p) === sec.id)
  if (!any) return { status: 'unexplored', text: ux('sec.unexplored', l), phrases: [], confirmed: 0, byDefault: 0 }
  const c = normalCounts(sec.id, entries)
  const phrases = abnormalPhrases(entries, sec.id, l)
  if (!phrases.length) return { status: 'normal', text: normalText(c, l), phrases, ...c }
  const more = phrases.length - 1
  const text = more > 0 ? `${phrases[0]} ${ux(more === 1 ? 'sec.more.one' : 'sec.more.other', l, { count: more })}` : phrases[0]
  return { status: 'abnormal', text, phrases, ...c }
}

/** One clinical line for a section: «2 alterados · 10 normales confirmados · 4 normales sin confirmar» (zero parts omitted). */
export function countText(sum: SectionSummary, l: Locale): string {
  const parts: string[] = []
  const n = sum.phrases.length
  if (n) parts.push(ux(n === 1 ? 'sum.abnormal.one' : 'sum.abnormal.other', l, { count: n }))
  if (sum.confirmed) parts.push(ux(sum.confirmed === 1 ? 'sum.confirmed.one' : 'sum.confirmed.other', l, { count: sum.confirmed }))
  if (sum.byDefault) parts.push(ux(sum.byDefault === 1 ? 'sum.byDefault.one' : 'sum.byDefault.other', l, { count: sum.byDefault }))
  return parts.join(' · ')
}

export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id)

// ---------- «Pendiente de explorar» (0 abnormal findings, VP) ----------
export interface PendingItem { section: string; label: Txt; ptr?: string }

/** What is still «No explorado» right now: whole sections with nothing sent, and inside the other sections the
 *  routine fields (not under «Más», not conditional) with no value sent (fondo de ojo, plantar…). Never anything
 *  that shows as normal by default. */
export function pendingItems(entries: Record<string, Entry>): PendingItem[] {
  const out: PendingItem[] = []
  for (const sec of SECTIONS) {
    const has = Object.keys(entries).some((p) => sectionOf(p) === sec.id)
    if (sec.groups.every((g) => g.id.startsWith('notes.'))) continue   // optional manoeuvres
    if (!has) { out.push({ section: sec.id, label: sec.title }); continue }
    for (const g of sec.groups) {
      if (g.more || g.kind === 'regions' || g.id.startsWith('notes.')) continue
      for (const fl of g.fields) {
        if (fl.more || fl.requires || fl.visibleIf || fl.control === 'hidden') continue
        const leaves = isSided(fl) ? [leafPtr(fl, 'R'), leafPtr(fl, 'L')] : [fl.ptr]
        if (leaves.some((p) => entries[p])) continue
        out.push({ section: sec.id, label: fl.label, ptr: fl.ptr })
      }
    }
  }
  return out
}

/** Sections with at least one value normal by default: never suggested as «to examine». */
export const hasDefaults = (sectionId: string, entries: Record<string, Entry>) =>
  Object.entries(entries).some(([p, e]) => e.src === 'default' && sectionOf(p) === sectionId)
