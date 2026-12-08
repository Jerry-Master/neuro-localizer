// Search over every form item (and its group, section and one-word patterns). Labels come from the catalog;
// synonyms from the parser's dictionaries (parse/catalogRules.ts NAMES) and the MedBot abbreviation list
// (docs/abbreviations-draft.json). Pure and deterministic: same normalization as dictation (accents, case, dots).
import dict from '../../../docs/abbreviations-draft.json'
import { FIELDS, SECTIONS, SYNDROMES } from '../catalog/catalog'
import type { Field, Group, Locale, Preset, Section, Txt } from '../catalog/types'
import { NAMES } from '../parse/catalogRules'
import { stripAccents } from '../parse/normalize'

export const norm = (s: string) => stripAccents(s).toLowerCase()
  .replace(/\b(?:[a-z]\.){2,}/g, (m) => m.replace(/\./g, ''))   // M.M.S.S. → mmss
  .replace(/[·()«»“”"',;:.\-–/]/g, ' ').replace(/\s+/g, ' ').trim()

export type Hit =
  | { kind: 'item'; field: Field; section: Section; group: Group; label: Txt; rank: number; order: number }
  | { kind: 'group'; section: Section; group: Group; label: Txt; rank: number; order: number }
  | { kind: 'section'; section: Section; label: Txt; rank: number; order: number }
  | { kind: 'syndrome'; preset: Preset; label: Txt; rank: number; order: number }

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
  SYNDROMES.filter((p) => !p.hidden).forEach((p) => out.push({ hit: { kind: 'syndrome', preset: p, label: p.group === 'cn.VII' ? { es: `Parálisis facial ${p.label.es.toLowerCase()}`, en: `${p.label.en} facial palsy` } : p.label, order: order++ },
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
      labels: [field.label.es, field.label.en], exact: abbr, syn: NAMES[field.ptr] ?? [], weak: [...opts, group.title?.es ?? '', section.title.es] })
  }
  DOCS = out.map((d) => ({ ...d, labels: d.labels.map(norm), exact: d.exact.map(norm), syn: d.syn.map(norm), weak: d.weak.map(norm).filter(Boolean) }))
  return DOCS
}

/** 0 exact label/abbreviation · 1 synonym or label prefix · 2 group/section title · 3 words found anywhere. */
function rankOf(d: Doc, q: string): number | null {
  const words = q.split(' ')
  const has = (s: string) => words.every((w) => s.split(' ').some((t) => t.startsWith(w)))
  if (d.labels.includes(q) || d.exact.includes(q)) return 0
  if (d.syn.includes(q) || d.labels.some((l) => l.startsWith(q)) || d.exact.some((l) => l.startsWith(q) && q.length >= 3)) return 1
  if (d.hit.kind === 'group' || d.hit.kind === 'section') return [...d.labels, ...d.syn].some(has) ? 2 : null
  if ([...d.labels, ...d.syn].some(has)) return 3
  if (q.length >= 3 && [...d.weak, ...d.exact].some(has)) return 4
  return null
}

/** Ranked results (ties keep catalog order; patterns first among equals). */
export function search(query: string, limit = 12): Hit[] {
  const q = norm(query)
  if (q.length < 2) return []
  const hits: Hit[] = []
  for (const d of docs()) {
    const rank = rankOf(d, q)
    if (rank !== null) hits.push({ ...d.hit, rank } as Hit)
  }
  return hits.sort((a, b) => a.rank - b.rank || a.order - b.order).slice(0, limit)
}

export const hitLabel = (h: Hit, l: Locale) => h.label[l]
/** Where the hit lives, for the result line («Pares craneales · VII · Paresia facial»). */
export function hitPath(h: Hit, l: Locale): string {
  if (h.kind === 'item') return [h.section.title[l], h.group.title?.[l]].filter(Boolean).join(' · ')
  if (h.kind === 'group') return h.section.title[l]
  return ''
}
