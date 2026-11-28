import { FIELDS, isSided, leafPtr, lookupLeaf } from '../catalog/catalog'
import type { Value } from '../catalog/types'
import { t } from '../catalog/values'
import { deserialize } from './exam'
import { findingText } from './format'
import { last, parent } from './pointer'
import type { Entry, ExamState, Pending, Patch, Source } from './types'
import { emptyState } from './types'

export type Action =
  | { type: 'set'; ptr: string; v: Value; src?: Source }
  | { type: 'clear'; ptr: string }
  | { type: 'confirm'; ptr: string }
  | { type: 'confirmAll' }
  | { type: 'discard'; ptr: string }
  | { type: 'restore'; ptr: string; entry: Entry }
  | { type: 'shortcut'; patches: Patch[] }
  | { type: 'import'; src: Source; text: string; findings: (Patch & { raw?: string })[]; pending: Omit<Pending, 'src' | 'id'>[]; unparsed: string[] }
  | { type: 'resolve'; id: string; option: number }
  | { type: 'dismiss'; id: string }
  | { type: 'load'; exam: unknown }
  | { type: 'reset' }

let seq = 0
const nextId = () => `p${++seq}`

/** Drops entries that are no longer meaningful: hidden by visibility rules or orphaned dependents. */
function prune(entries: Record<string, Entry>): Record<string, Entry> {
  const out = { ...entries }
  const get = (p: string) => out[p]?.v
  let changed = true
  while (changed) {
    changed = false
    for (const ptr of Object.keys(out)) {
      const hit = lookupLeaf(ptr); if (!hit) continue
      const fl = hit.ref.field
      const hidden = fl.visibleIf && !fl.visibleIf(get)
      const orphan = fl.requires && !out[`${parent(ptr)}/${fl.requires}`]
      if (hidden || orphan) { delete out[ptr]; changed = true }
    }
  }
  return out
}

function applyPatches(state: ExamState, patches: Patch[], src: Source, ok: boolean, raw?: string): ExamState {
  const entries = { ...state.entries }
  const pending = [...state.pending]
  for (const p of patches) {
    const cur = entries[p.ptr]
    if (cur && cur.ok && String(cur.v) !== String(p.v) && src !== 'form' && src !== 'shortcut') {
      // Conflict between input paths: both values offered, the doctor must choose (03 §2).
      pending.push({
        id: nextId(), src, raw: raw ?? '', question: t('Hay dos valores distintos: elige uno', 'Two different values: choose one'),
        options: [{ patch: [{ ptr: p.ptr, v: cur.v }] }, { patch: [p] }],
      })
      continue
    }
    entries[p.ptr] = { v: p.v, src, ok, raw }
  }
  return { ...state, entries: prune(entries), pending }
}

export function reducer(state: ExamState, a: Action): ExamState {
  switch (a.type) {
    case 'set': {
      const prev = state.entries[a.ptr]
      // Editing a proposed value keeps its origin but the doctor's edit counts as confirmation.
      const src = a.src ?? (prev && !prev.ok ? prev.src : 'form')
      return { ...state, entries: prune({ ...state.entries, [a.ptr]: { v: a.v, src, ok: true, raw: prev?.raw } }) }
    }
    case 'clear':
    case 'discard': {
      const entries = { ...state.entries }; delete entries[a.ptr]
      return { ...state, entries: prune(entries) }
    }
    case 'restore':
      return { ...state, entries: prune({ ...state.entries, [a.ptr]: a.entry }) }
    case 'confirm': {
      const e = state.entries[a.ptr]; if (!e) return state
      return { ...state, entries: { ...state.entries, [a.ptr]: { ...e, ok: true } } }
    }
    case 'confirmAll': {
      const entries: Record<string, Entry> = {}
      for (const [k, e] of Object.entries(state.entries)) entries[k] = { ...e, ok: true }
      return { ...state, entries }
    }
    case 'shortcut': {
      const fresh = a.patches.filter((p) => !state.entries[p.ptr])
      return applyPatches(state, fresh, 'shortcut', false)
    }
    case 'import': {
      let s: ExamState = { ...state, sources: [...state.sources, { src: a.src, text: a.text }], unparsed: [...state.unparsed, ...a.unparsed.map((text) => ({ src: a.src, text }))] }
      for (const fi of a.findings) s = applyPatches(s, [{ ptr: fi.ptr, v: fi.v }], a.src, false, fi.raw)
      s = { ...s, pending: [...s.pending, ...a.pending.map((p) => ({ ...p, id: nextId(), src: a.src }))] }
      return s
    }
    case 'resolve': {
      const p = state.pending.find((x) => x.id === a.id); if (!p) return state
      const opt = p.options[a.option]
      const rest = { ...state, pending: state.pending.filter((x) => x.id !== a.id) }
      // Choosing an option is an explicit decision: the chosen values are confirmed.
      return applyPatches(rest, opt.patch, p.src === 'shortcut' ? 'form' : p.src, true, p.raw)
    }
    case 'dismiss':
      return { ...state, pending: state.pending.filter((x) => x.id !== a.id) }
    case 'load': {
      const { entries } = deserialize(a.exam)
      return { ...emptyState(), entries: prune(entries) }
    }
    case 'reset':
      return emptyState()
  }
}

/** Patches for "Normal en todo el sistema" over the visible default fields of a section. */
export function shortcutPatches(sectionId: string, includeMore: Set<string>, mrcOnly = false): Patch[] {
  return FIELDS.filter(({ section, group, field }) =>
    section.id === sectionId && (!group.more || includeMore.has(group.id)) && group.kind !== 'regions'
    && field.normal !== undefined && field.control !== 'hidden' && (!mrcOnly || field.control === 'mrc'))
    .flatMap(({ field }) => (isSided(field) ? [leafPtr(field, 'R'), leafPtr(field, 'L')] : [field.ptr]).map((ptr) => ({ ptr, v: field.normal as Value })))
}

export const describePatch = (p: Patch, l: 'es' | 'en') => findingText(p.ptr, p.v, l)
export { last }
