// Save / open the examination as a file (UI-F-21). The doctor keeps it; the app stores no patient data in the browser. The file holds what the form
// holds (also proposals and noted fields), so opening it gives the same screen back.
import { lookupLeaf } from '../catalog/catalog'
import type { Value } from '../catalog/types'
import { isMoment } from '../../../algo/src/index.ts'
import { reconcile } from './defaults'
import { prune } from './store'
import { dateProblem, isBefore, seriesOf, type OnsetKind, type SeriesState } from './series'
import type { Entry, ExamState, Source } from './types'
import { emptyState } from './types'

const FORMAT = 'neurospot.exam-file/1'
const SOURCES: Source[] = ['form', 'voice', 'ocr', 'shortcut', 'default']
const KINDS: OnsetKind[] = ['approx', 'sudden', 'trauma']
type FileEntry = Pick<Entry, 'v' | 'src' | 'ok' | 'replacedDefault' | 'wasDefault'>

export function toFile(s: SeriesState): string {
  return JSON.stringify({
    format: FORMAT, ...(s.onset ? { onset: s.onset } : {}), active: s.exams.findIndex((d) => d.id === s.active),
    exams: s.exams.map((d) => ({ at: d.at, entries: Object.fromEntries(Object.entries(d.state.entries).map(([p, e]) => [p, { v: e.v, src: e.src, ok: e.ok, replacedDefault: e.replacedDefault, wasDefault: e.wasDefault }])) })),
  }, null, 1)
}
export const fileName = (s: SeriesState) => `neurospot-${s.exams[s.exams.length - 1].at.slice(0, 10)}.json`

const validValue = (ptr: string, v: unknown): v is Value => {
  const fl = lookupLeaf(ptr)?.ref.field; if (!fl) return false
  if (fl.control === 'bool' || fl.control === 'hidden') return typeof v === 'boolean'
  if (fl.control === 'number') return typeof v === 'number' && Number.isFinite(v) && v >= (fl.min ?? -Infinity) && v <= (fl.max ?? Infinity)
  if (fl.control === 'measure') return typeof v === 'number' || (typeof v === 'string' && v.length < 20)
  if (fl.control === 'multi') return Array.isArray(v) && v.every((x) => fl.options!.includes(x))
  return typeof v === 'string' && !!fl.options?.includes(v)
}

/** Files saved before 0.19.0 kept these fields under /notes. */
const renamed = (p: string, e: Partial<FileEntry>): [string, Partial<FileEntry>] => {
  if (p.startsWith('/notes/sensory/topognosis/')) return [p.replace('/notes/sensory/', '/sensory/cortical/'), e && { ...e, v: e.v === 'normal' ? 'intact' : e.v }]
  return [p.replace(/^\/notes\//, '/signs/'), e]
}

export interface Opened { series: SeriesState; /** fields of the file this version does not know: said, not hidden */ skipped: number }
/** Reads a saved file. Throws when it is not one; every value is checked against the form, because a file can come from anywhere. */
export function fromFile(text: string): Opened {
  const j = JSON.parse(text)
  if (j?.format !== FORMAT || !Array.isArray(j.exams) || !j.exams.length || j.exams.length > 200) throw new Error('not a neurospot file')
  let skipped = 0
  const exams = j.exams.map((x: any) => {
    if (!isMoment(x?.at) || typeof x.entries !== 'object' || !x.entries || Array.isArray(x.entries)) throw new Error('bad exam')
    const entries: Record<string, Entry> = {}
    for (const [saved, was] of Object.entries<Partial<FileEntry>>(x.entries)) {
      const [p, e] = renamed(saved, was)
      if (!e || !validValue(p, e.v) || !SOURCES.includes(e.src as Source)) { skipped++; continue }
      entries[p] = { v: e.v, src: e.src as Source, ok: e.ok !== false }
      const normal = lookupLeaf(p)?.ref.field.normal
      if (normal !== undefined && e.replacedDefault === normal) entries[p].replacedDefault = normal
      if (e.wasDefault === true && e.v === normal) entries[p].wasDefault = true
    }
    const state: ExamState = { ...emptyState(), entries: prune(reconcile(entries)) }
    return { at: x.at, state }
  })
  const onset = j.onset === undefined ? undefined : { at: j.onset?.at, kind: j.onset?.kind }
  if (onset && (!isMoment(onset.at) || !KINDS.includes(onset.kind))) throw new Error('bad onset')
  const series = seriesOf(exams, onset, Number.isInteger(j.active) ? j.active : undefined)
  if (series.exams.some((d) => dateProblem(series, d.at, d.id)) || (onset && isBefore(series.exams[0].at, onset.at))) throw new Error('bad dates')
  return { series, skipped }
}
