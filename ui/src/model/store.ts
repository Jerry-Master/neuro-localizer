import { FIELDS, isSided, leafPtr, lookupLeaf } from '../catalog/catalog'
import type { Value } from '../catalog/types'
import { t } from '../catalog/values'
import { deserialize } from './exam'
import { findingText } from './format'
import { last, parent } from './pointer'
import type { Entry, ExamState, Pending, Patch, Source } from './types'
import { emptyState } from './types'
import { defaultEntry, defaultPatches, initialState, isDefaultSection, reconcile, sectionOf, withReplace } from './defaults'
import { ungradedLabel } from './presets'

export type Action =
  /** `keep`: an edit inside the review card stays a proposal until «Confirmar» (UI-B-11). */
  | { type: 'set'; ptr: string; v: Value; src?: Source; keep?: boolean }
  | { type: 'clear'; ptr: string }
  | { type: 'confirm'; ptr: string }
  | { type: 'confirmAll' }
  | { type: 'discard'; ptr: string }
  | { type: 'restore'; ptr: string; entry: Entry }
  | { type: 'shortcut'; patches: Patch[] }
  /** One-word pattern / VII preset: proposed «Sin confirmar», same flow as dictation (conflicts become a question). */
  | { type: 'propose'; patches: Patch[]; raw?: string }
  | { type: 'import'; src: Source; text: string; findings: (Patch & { raw?: string })[]; pending: Omit<Pending, 'src' | 'id'>[]; unparsed: string[] }
  | { type: 'resolve'; id: string; option: number }
  | { type: 'dismiss'; id: string }
  | { type: 'load'; exam: unknown }
  | { type: 'reset' }
  /** Section starts again as explicit normal (default systems) — doctor's own values are kept. */
  | { type: 'sectionNormal'; section: string }
  /** Section not examined: nothing from it is sent. */
  | { type: 'sectionUnexplored'; section: string }

let seq = 0
const nextId = () => `p${++seq}`

/** Drops entries that are no longer meaningful: hidden by visibility rules or orphaned dependents. */
export function prune(entries: Record<string, Entry>): Record<string, Entry> {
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
  return reconcile(out)
}

/** `chosen`: the doctor picked these values in a question, so they replace what is there (never a new conflict). */
function applyPatches(state: ExamState, patches: Patch[], src: Source, ok: boolean, raw?: string, propose = false, chosen = false): ExamState {
  const entries = { ...state.entries }
  const pending = [...state.pending]
  for (const p of patches) {
    const cur = entries[p.ptr]
    const same = !!cur && String(cur.v) === String(p.v)
    // A proposal never downgrades what the doctor already set to the same value.
    if (propose && same && cur.ok && cur.src !== 'default') continue
    if (!chosen && cur && cur.ok && cur.src !== 'default' && !same && src !== 'form' && (src !== 'shortcut' || propose)) {
      // Conflict between input paths: both values offered, the doctor must choose (03 §2).
      pending.push({
        id: nextId(), src, raw: raw ?? '', question: t('Hay dos valores distintos: elige uno', 'Two different values: choose one'),
        options: [{ patch: [{ ptr: p.ptr, v: cur.v }] }, { patch: [p] }],
      })
      continue
    }
    const next = withReplace(cur, { v: p.v, src, ok, raw }, p.ptr)
    entries[p.ptr] = propose && same && cur?.src === 'default' ? { ...next, wasDefault: true } : next
  }
  return { ...state, entries: prune(entries), pending }
}


/** Grade fields held in a pending question must not travel as the default MRC 5: leave them unexplored until a grade is chosen. */
function omitDefaultGrades(state: ExamState): ExamState {
  const entries = { ...state.entries }
  let changed = false
  for (const p of state.pending) {
    const ungraded = p.options.find((o) => o.label?.es === ungradedLabel.es)
    if (!ungraded) continue
    const keep = new Set(ungraded.patch.map((x) => x.ptr))
    const ptrs = new Set(p.options.flatMap((o) => o.patch.map((x) => x.ptr)))
    for (const ptr of ptrs) {
      if (keep.has(ptr)) continue
      if (entries[ptr]?.src === 'default') { delete entries[ptr]; changed = true }
    }
  }
  return changed ? { ...state, entries: prune(reconcile(entries)) } : state
}

export function reducer(state: ExamState, a: Action): ExamState {
  switch (a.type) {
    case 'set': {
      const prev = state.entries[a.ptr]
      // Editing a proposed value keeps its origin but the doctor's edit counts as confirmation.
      const src = a.src ?? (prev && !prev.ok ? prev.src : 'form')
      if (a.keep && prev && !prev.ok) return { ...state, entries: { ...state.entries, [a.ptr]: { ...prev, v: a.v } } }
      return { ...state, entries: prune({ ...state.entries, [a.ptr]: withReplace(prev, { v: a.v, src, ok: true, raw: prev?.raw }, a.ptr) }) }
    }
    case 'clear': {
      const entries = { ...state.entries }; delete entries[a.ptr]
      return { ...state, entries: prune(entries) }
    }
    case 'discard': {
      // Discarding a proposal that had replaced a default normal brings the default back.
      const entries = { ...state.entries }; const prev = entries[a.ptr]; delete entries[a.ptr]
      if (prev?.replacedDefault !== undefined) entries[a.ptr] = defaultEntry(prev.replacedDefault)
      else if (prev?.wasDefault) entries[a.ptr] = defaultEntry(prev.v)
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
    case 'propose':
      return applyPatches(state, a.patches, 'shortcut', false, a.raw, true)
    case 'import': {
      let s: ExamState = { ...state, sources: [...state.sources, { src: a.src, text: a.text }], unparsed: [...state.unparsed, ...a.unparsed.map((text) => ({ src: a.src, text }))] }
      for (const fi of a.findings) s = applyPatches(s, [{ ptr: fi.ptr, v: fi.v }], a.src, false, fi.raw)
      s = { ...s, pending: [...s.pending, ...a.pending.map((p) => ({ ...p, id: nextId(), src: a.src }))] }
      return omitDefaultGrades(s)
    }
    case 'resolve': {
      const p = state.pending.find((x) => x.id === a.id); if (!p) return state
      const opt = p.options[a.option]
      const rest = { ...state, pending: state.pending.filter((x) => x.id !== a.id) }
      // Choosing an option is an explicit decision: the chosen values are confirmed.
      return applyPatches(rest, opt.patch, p.src === 'shortcut' ? 'form' : p.src, true, p.raw, false, true)
    }
    case 'dismiss':
      return { ...state, pending: state.pending.filter((x) => x.id !== a.id) }
    case 'load': {
      const { entries } = deserialize(a.exam)
      return { ...emptyState(), entries: prune(entries) }
    }
    case 'reset':
      return initialState()
    case 'sectionNormal': {
      if (!isDefaultSection(a.section)) return state
      const entries = { ...state.entries }
      for (const p of defaultPatches(a.section)) if (!entries[p.ptr]) entries[p.ptr] = defaultEntry(p.v)
      return { ...state, entries: prune(entries) }
    }
    case 'sectionUnexplored': {
      const entries = Object.fromEntries(Object.entries(state.entries).filter(([p]) => sectionOf(p) !== a.section))
      return { ...state, entries: prune(entries) }
    }
  }
}

/** Patches for "Normal en todo el sistema" over the visible default fields of a section. */
export function shortcutPatches(sectionId: string, includeMore: Set<string>, mrcOnly = false): Patch[] {
  return FIELDS.filter(({ section, group, field }) =>
    section.id === sectionId && (!group.more || includeMore.has(group.id)) && group.kind !== 'regions'
    && field.normal !== undefined && !field.child && field.control !== 'hidden' && (!mrcOnly || field.control === 'mrc'))
    .flatMap(({ field }) => (isSided(field) ? [leafPtr(field, 'R'), leafPtr(field, 'L')] : [field.ptr]).map((ptr) => ({ ptr, v: field.normal as Value })))
}

export const describePatch = (p: Patch, l: 'es' | 'en') => findingText(p.ptr, p.v, l)
export { last }
