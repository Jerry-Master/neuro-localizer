// Search over every form item (and its group, section and one-word patterns). Labels come from the catalog;
// synonyms from the parser's dictionaries (parse/catalogRules.ts NAMES) and the MedBot abbreviation list
// (docs/abbreviations-draft.json). Pure and deterministic: same normalization as dictation (accents, case, dots).
import dict from '../../../docs/abbreviations-draft.json'
import { FIELDS, isSided, SECTIONS, SYNDROMES } from '../catalog/catalog'
import type { Field, Group, Locale, Preset, Section, Txt } from '../catalog/types'
import { lado } from '../i18n/side'
import { BUILDERS, type Builder } from '../catalog/builders'
import { NAMES } from '../parse/catalogRules'
import { stripAccents } from '../parse/normalize'

export const norm = (s: string) => stripAccents(s).toLowerCase()
  .replace(/\b(?:[a-z]\.){2,}/g, (m) => m.replace(/\./g, ''))   // M.M.S.S. → mmss
  .replace(/[·()«»“”"',;:.\-–/]/g, ' ').replace(/\s+/g, ' ').trim()

/** Side named in the query («codo derecho»): the row (or pattern) opens on that side. */
export type HitSide = 'R' | 'L' | 'both'
export type Hit =
  | { kind: 'item'; field: Field; section: Section; group: Group; label: Txt; rank: number; order: number; side?: HitSide }
  | { kind: 'group'; section: Section; group: Group; label: Txt; rank: number; order: number }
  | { kind: 'section'; section: Section; label: Txt; rank: number; order: number }
  | { kind: 'builder'; builder: Builder; label: Txt; rank: number; order: number; side?: HitSide }
  | { kind: 'syndrome'; preset: Preset; label: Txt; rank: number; order: number; side?: HitSide }

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
interface Doc { hit: DistOmit<Hit, 'rank'>; labels: string[]; exact: string[]; syn: string[]; weak: string[] }

/** Abbreviation entries → pointer prefix (only real paths, never «NO mapear» notes). */
function abbrPrefix(target: string): string | null {
  const m = /^([a-z_]+(?:\.[a-z_A-Z0-9]+)*)/.exec(target.trim())
  if (!m || /^no\b/i.test(target)) return null
  const segs = m[1].split('.')
  return segs.length >= 2 ? '/' + segs.join('/') : null
}
const ABBR = (dict as { entries: { abbr: string; variants?: string[]; target: string }[] }).entries
  .map((e) => ({ prefix: abbrPrefix(e.target), terms: [...e.abbr.split(/\s*\/\s*/), ...(e.variants ?? [])] }))
  .filter((e): e is { prefix: string; terms: string[] } => !!e.prefix)

const tpl = (ptr: string) => ptr.replace('/{S}', '')
const matchesPrefix = (ptr: string, prefix: string) => tpl(ptr) === prefix || tpl(ptr).startsWith(prefix + '/') || ptr.startsWith(prefix + '/')

let DOCS: Doc[] | null = null
function docs(): Doc[] {
  if (DOCS) return DOCS
  const out: Doc[] = []
  let order = 0
  // Words that need concreting (where, side, grade) open a sheet that asks; «hemiparesia» is one of them, so its fixed pattern stays for dictation.
  BUILDERS.forEach((b) => out.push({ hit: { kind: 'builder', builder: b, label: b.label, order: order++ }, labels: [], exact: [b.label.es, b.label.en, ...(b.zones || b.grade ? b.terms : [])], syn: b.zones || b.grade ? [] : b.terms, weak: [] }))
  SYNDROMES.filter((p) => !p.hidden && p.id !== 'hemiparesis').forEach((p) => out.push({ hit: { kind: 'syndrome', preset: p, label: p.group === 'cn.VII' ? { es: `Parálisis facial ${p.label.es.toLowerCase()}`, en: `${p.label.en} facial palsy` } : p.label, order: order++ },
    labels: [], exact: [p.label.es, p.label.en, ...(p.group === 'cn.VII' ? [`paralisis facial ${p.label.es}`] : [])], syn: p.terms ?? [], weak: [p.help?.es ?? ''] }))
  for (const section of SECTIONS) {
    out.push({ hit: { kind: 'section', section, label: section.title, order: order++ }, labels: [section.title.es, section.title.en], exact: [], syn: section.terms ?? [], weak: [] })
    for (const group of section.groups) {
      if (group.title) out.push({ hit: { kind: 'group', section, group, label: group.title, order: order++ }, labels: [group.title.es, group.title.en], exact: [], syn: [], weak: [] })
    }
  }
  for (const { field, section, group } of FIELDS) {
    if (field.control === 'hidden' || group.kind === 'regions') continue
    const abbr = ABBR.filter((a) => matchesPrefix(field.ptr, a.prefix)).flatMap((a) => a.terms)
    const opts = Object.values(field.optLabels ?? {}).map((x) => x.es)
    out.push({ hit: { kind: 'item', field, section, group, label: field.label, order: order++ },
      labels: [field.label.es, field.label.en], exact: abbr, syn: [...(NAMES[field.ptr] ?? []), ...(field.terms ?? [])], weak: [...opts, group.title?.es ?? '', section.title.es] })
  }
  DOCS = out.map((d) => ({ ...d, labels: d.labels.map(norm), exact: d.exact.map(norm), syn: d.syn.map(norm), weak: d.weak.map(norm).filter(Boolean) }))
  return DOCS
}

/** 0 exact label/abbreviation · 0.5 exact synonym · 1 label prefix · 2 group/section title · 3 words found anywhere.
 *  An exact synonym beats a label prefix: «espasticidad» is the tone row's synonym and only the prefix of the
 *  «Espasticidad y otros» (Ashworth) group (UI-B-04). */
function rankOf(d: Doc, q: string): number | null {
  const words = q.split(' ')
  const has = (s: string) => words.every((w) => s.split(' ').some((t) => t.startsWith(w)))
  if (d.labels.includes(q) || d.exact.includes(q)) return 0
  if (d.syn.includes(q)) return 0.5
  if (d.labels.some((l) => l.startsWith(q)) || d.exact.some((l) => l.startsWith(q) && q.length >= 3)) return 1
  if (d.hit.kind === 'group' || d.hit.kind === 'section') return [...d.labels, ...d.syn].some(has) ? 2 : null
  if ([...d.labels, ...d.syn].some(has)) return 3
  if (q.length >= 3 && [...d.weak, ...d.exact].some(has)) return 4
  return null
}

// Side words (normalized). Single letters (D, I) are left out: too ambiguous inside a query.
const SIDE_WORDS: Record<string, HitSide> = Object.fromEntries([
  ...['derecho', 'derecha', 'derechos', 'derechas', 'dcho', 'dcha', 'right'].map((w) => [w, 'R']),
  ...['izquierdo', 'izquierda', 'izquierdos', 'izquierdas', 'izq', 'izdo', 'izda', 'left'].map((w) => [w, 'L']),
  ...['bilateral', 'bilaterales', 'ambos', 'ambas', 'both'].map((w) => [w, 'both']),
])
const SIDE_KEYS = Object.keys(SIDE_WORDS)
/** Side of a word, also while it is being typed: «dere», «izqu», «bilat» (≥ 3 letters, after the first word). */
const sideOfWord = (w: string, i: number): HitSide | undefined =>
  SIDE_WORDS[w] ?? (i > 0 && w.length >= 3 ? SIDE_WORDS[SIDE_KEYS.find((k) => k.startsWith(w)) ?? ''] : undefined)
/** «codo derecho» → { q: 'codo', side: 'R' }; «codo dere» too. The last side word wins. */
export function splitSide(q: string): { q: string; side?: HitSide } {
  let side: HitSide | undefined
  const rest = q.split(' ').filter((w, i) => { const s = sideOfWord(w, i); if (s) side = s; return !s })
  return { q: rest.join(' '), side }
}

/** Ranked results (ties keep catalog order; patterns first among equals). A side in the query (UI-B-07) is matched
 *  apart: the rest is ranked as usual and sided items and patterns carry the side. */
export function search(query: string, limit = 12): Hit[] {
  const full = norm(query)
  const { q, side } = splitSide(full)
  if (q.length < 2) return []
  const hits: Hit[] = []
  for (const d of docs()) {
    // A label that itself contains the side word («… derecha») still matches the whole query first.
    const ranks = (side ? [rankOf(d, full), rankOf(d, q)] : [rankOf(d, q)]).filter((r): r is number => r !== null)
    if (!ranks.length) continue
    const rank = Math.min(...ranks)
    const h = { ...d.hit, rank } as Hit
    if (side && h.kind === 'item' && isSided(h.field)) h.side = side
    if (side && h.kind === 'builder' && !h.builder.side) h.side = side
    if (side && h.kind === 'syndrome' && h.preset.sides && (side !== 'both' || h.preset.sides === 'lrb')) h.side = side
    hits.push(h)
  }
  return hits.sort((a, b) => a.rank - b.rank || a.order - b.order).slice(0, limit)
}

/** Label of a hit; a pattern carries the side asked for («Hemiparesia · lado izquierdo»). */
export const hitLabel = (h: Hit, l: Locale) => ((h.kind === 'syndrome' || h.kind === 'builder') && h.side ? `${h.label[l]} · ${lado(h.side === 'both' ? 'bilateral' : h.side, l)}` : h.label[l])
/** Where the hit lives, for the result line («Pares craneales · VII · Paresia facial»), and the side asked for. */
export function hitPath(h: Hit, l: Locale): string {
  if (h.kind === 'item') return [h.section.title[l], h.group.title?.[l], h.side && lado(h.side === 'both' ? 'bilateral' : h.side, l)].filter(Boolean).join(' · ')
  if (h.kind === 'group') return h.section.title[l]
  return ''
}
